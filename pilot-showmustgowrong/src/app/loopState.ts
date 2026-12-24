import {
  AD_BREAK_REAL_SECONDS,
  AUTO_SLOWMO_REAL_SECONDS,
  CHAIN_SPEED,
  INTERVENTION_REAL_SECONDS,
  INTERVENTION_SPEED,
  MAX_FRAME_REAL_SECONDS,
} from '@/content/balance'
import { Clock } from '@/sim/clock'
import type { AdEffect } from '@/sim/director'
import type { AutoSlowmo, BroadcastInput, MyChainView, Phase } from '@/sim/engineTypes'

/** 개입으로 세는 입력. 스위처와 클로즈업 대상 바꾸기(track)는 공짜다(spec 3.1). */
function isDirective(input: BroadcastInput): boolean {
  return input.type === 'direct' || input.type === 'directStaff'
}

/** 루프가 view에서 읽는 필드. */
export interface LoopViewFields {
  phase: Phase
  autoSlowmo: AutoSlowmo | null
  myChain: { state: MyChainView['state']; links: readonly unknown[] } | null
}

/** 루프가 돌리는 방송. 실제로는 Broadcast이고, 테스트에서는 가짜로 바꾼다. */
export interface LoopBroadcast<V extends LoopViewFields> {
  readonly phase: Phase
  step(inputs?: readonly BroadcastInput[]): void
  resumeFromAd(): void
  view(): V
  /** 큐에 쌓인 입력 중 그사이 이탈한 출연자를 가리키는 것을 뺀다(엔진의 검증과 같은 기준). */
  dropInvalidQueuedInputs(inputs: readonly BroadcastInput[]): BroadcastInput[]
}

export type Slowmo = 'none' | 'chain' | 'auto' | 'intervention'

const SPEEDS: Record<Slowmo, number> = {
  none: 1,
  chain: CHAIN_SPEED,
  auto: INTERVENTION_SPEED,
  intervention: INTERVENTION_SPEED,
}

export interface LoopSnapshot {
  /** 'intervention'은 플레이어가 연 개입, 'chain'은 번지고 있는 내 연쇄 때문에 느려진 것이다. */
  slowmo: Slowmo
  interventionOpen: boolean
  interventionSecondsLeft: number
  /** 실제로 방송에 넘긴 지시 수. 시간이 다 되거나 취소한 개입, 버린 지시는 세지 않는다. */
  interventionsIssued: number
  adPanelOpen: boolean
  adBreak: boolean
  adBreakSecondsLeft: number
  ended: boolean
}

/**
 * 생방송 화면의 실시간 루프(React와 무관). 매 프레임 실제 경과 시간을 받아
 * 속도 상태(평상시, 내 연쇄, 자동 슬로모션, 개입, 광고 패널, 광고 중)에 맞게 Clock을 돌리고
 * 나온 스텝 수만큼 broadcast.step을 부른다. 보낸 입력은 다음 스텝에 한 번만 들어간다.
 */
export class BroadcastLoop<V extends LoopViewFields> {
  private readonly broadcast: LoopBroadcast<V>
  private readonly clock = new Clock()
  private queuedInputs: BroadcastInput[] = []
  private interventionOpen = false
  private interventionSecondsLeft = 0
  private interventionsIssued = 0
  private autoSlowmoSecondsLeft = 0
  /** 이미 반응한 자동 슬로모션 계기의 step(Ruling 19). */
  private lastAutoSlowmoStep: number | null = null
  private adPanelOpen = false
  /** 확정한 광고 입력이 아직 스텝에 들어가지 않았다. */
  private adPending = false
  private adBreak = false
  private adBreakSecondsLeft = 0
  private ended = false
  private currentView: V

  /** 방송이 한 스텝 돌 때마다 부른다(대본 진행기) */
  private readonly onStep: (() => void) | undefined

  constructor(broadcast: LoopBroadcast<V>, onStep?: () => void) {
    this.broadcast = broadcast
    this.onStep = onStep
    this.currentView = broadcast.view()
    this.syncWithView()
  }

  get view(): V {
    return this.currentView
  }

  /** 입력을 다음 스텝에 보낸다. 지시(출연자, 스태프)는 열려 있던 개입을 닫고 개입으로 센다. */
  send(input: BroadcastInput): void {
    if (this.ended) return
    this.queuedInputs.push(input)
    // 지시는 개입을 닫는다. 개입 횟수는 실제로 방송에 넘길 때 센다(Ruling 35로 버리면 세지 않음).
    if (isDirective(input)) this.interventionOpen = false
  }

  /** 이미 열려 있으면 아무 일도 하지 않는다. */
  openIntervention(): void {
    if (this.ended || this.adBreak || this.adPending || this.adPanelOpen || this.interventionOpen) {
      return
    }
    this.interventionOpen = true
    this.interventionSecondsLeft = INTERVENTION_REAL_SECONDS
  }

  /** 열려 있는 개입에서 다른 사람을 골랐다. 그 사람에게 새로 개입한 것으로 보고 시간을 처음부터 센다. */
  restartIntervention(): void {
    if (this.interventionOpen) this.interventionSecondsLeft = INTERVENTION_REAL_SECONDS
  }

  closeIntervention(): void {
    this.interventionOpen = false
  }

  /**
   * 광고 효과를 고르는 패널. 정상 속도로 돌고 시간 제한이 없다. 개입 중에는 열 수 없다(광고 버튼을
   * 흐리게 막는다, B2 spec 7절).
   */
  openAdPanel(): void {
    if (this.ended || this.adBreak || this.adPending || this.adPanelOpen || this.interventionOpen) {
      return
    }
    this.adPanelOpen = true
  }

  cancelAdPanel(): void {
    this.adPanelOpen = false
  }

  /** 고른 효과로 'ad' 입력을 보낸다(Ruling 4). 그 스텝에 효과가 적용되고 광고가 시작된다. */
  confirmAd(effects: AdEffect[]): void {
    if (this.ended || this.adBreak || this.adPending) return
    this.cancelAdPanel()
    this.adPending = true
    this.queuedInputs.push({ type: 'ad', effects: [...effects] })
  }

  /** 한 프레임. realSeconds는 직전 프레임부터 흐른 실제 시간(초). */
  frame(realSeconds: number): V {
    if (this.ended) return this.currentView
    const seconds = Math.min(Math.max(0, realSeconds), MAX_FRAME_REAL_SECONDS)

    if (this.adBreak) {
      this.adBreakSecondsLeft = Math.max(0, this.adBreakSecondsLeft - seconds)
      if (this.adBreakSecondsLeft === 0) {
        this.adBreak = false
        this.broadcast.resumeFromAd()
      }
      return this.refresh()
    }

    this.clock.speed = SPEEDS[this.slowmo()]
    const steps = this.clock.advance(seconds)
    for (let index = 0; index < steps && this.broadcast.phase === 'live'; index++) {
      // Ruling 35: 그사이 이탈한 출연자에게 간 지시·track은 넘기기 전에 버린다.
      const inputs = this.broadcast.dropInvalidQueuedInputs(this.queuedInputs)
      this.queuedInputs = []
      this.broadcast.step(inputs)
      this.onStep?.()
      this.interventionsIssued += inputs.filter(isDirective).length
    }
    this.tickTimers(seconds)
    return this.refresh()
  }

  snapshot(): LoopSnapshot {
    return {
      slowmo: this.slowmo(),
      interventionOpen: this.interventionOpen,
      interventionSecondsLeft: this.interventionOpen ? this.interventionSecondsLeft : 0,
      interventionsIssued: this.interventionsIssued,
      adPanelOpen: this.adPanelOpen,
      adBreak: this.adBreak,
      adBreakSecondsLeft: this.adBreakSecondsLeft,
      ended: this.ended,
    }
  }

  private slowmo(): Slowmo {
    if (this.interventionOpen) return 'intervention'
    if (this.autoSlowmoSecondsLeft > 0) return 'auto'
    if (this.isMyChainSpreading()) return 'chain'
    return 'none'
  }

  private isMyChainSpreading(): boolean {
    const { myChain } = this.currentView
    return myChain !== null && myChain.state === 'running' && myChain.links.length > 1
  }

  private tickTimers(seconds: number): void {
    this.autoSlowmoSecondsLeft = Math.max(0, this.autoSlowmoSecondsLeft - seconds)
    if (!this.interventionOpen) return
    this.interventionSecondsLeft = Math.max(0, this.interventionSecondsLeft - seconds)
    // 지시 없이 시간이 다 되면 그냥 닫는다(개입으로 세지 않는다).
    if (this.interventionSecondsLeft === 0) this.interventionOpen = false
  }

  private refresh(): V {
    this.currentView = this.broadcast.view()
    this.syncWithView()
    return this.currentView
  }

  /** view의 phase와 자동 슬로모션 계기를 루프 상태에 반영한다. */
  private syncWithView(): void {
    const { phase, autoSlowmo } = this.currentView
    if (phase === 'ended') {
      this.ended = true
      this.closePanels()
      this.autoSlowmoSecondsLeft = 0
      return
    }
    if (phase === 'adBreak' && !this.adBreak) {
      this.adBreak = true
      this.adPending = false
      this.adBreakSecondsLeft = AD_BREAK_REAL_SECONDS
      this.closePanels()
    }
    if (autoSlowmo !== null && autoSlowmo.step !== this.lastAutoSlowmoStep) {
      this.lastAutoSlowmoStep = autoSlowmo.step
      this.autoSlowmoSecondsLeft = AUTO_SLOWMO_REAL_SECONDS
    }
  }

  private closePanels(): void {
    this.interventionOpen = false
    this.cancelAdPanel()
  }
}
