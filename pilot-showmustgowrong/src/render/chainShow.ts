import type { MyChainView } from '@/sim/engineTypes'

/**
 * spreading: 번지는 중, total: 합계를 보임, flying: 합계가 시청자 수로 날아감, landed: 시청자 수에 꽂힘,
 * offAir·fizzled: 실패 글자를 보임, done: 보일 것이 없음
 */
export type ChainShowPhase =
  | 'spreading'
  | 'total'
  | 'flying'
  | 'landed'
  | 'offAir'
  | 'fizzled'
  | 'done'

export type ShownLink = MyChainView['links'][number] & {
  /** 화면에 나타난 뒤 지난 실제 초 */
  age: number
}

/** 지금 화면에 그릴 내 연쇄(my-chain spec 3절). 시간은 모두 실제 초다 */
export interface ChainShow {
  chainId: number
  phase: ChainShowPhase
  phaseAge: number
  cueActorId: string
  cueAge: number
  links: ShownLink[]
  viewers: number
  shift: MyChainView['shift']
}

export interface ChainShowTiming {
  hopSeconds: number
  resultSeconds: number
  flightSeconds: number
}

/** 시청자 수가 튀어 오르는 시간 */
export const LANDED_SECONDS = 0.6
/** 밀린 번짐이 이보다 많으면 그만큼 빨리 넘긴다 */
const COMFORTABLE_BACKLOG = 2
/** 아무리 밀려도 간격은 이 비율보다 짧아지지 않는다. 더 빠르면 읽을 수 없다 */
const MIN_PACE_RATIO = 0.5

/** 엔진의 연쇄를 사람이 알아볼 속도로 재생한다. 반응은 1/60초마다 번져 그대로 그리면 한꺼번에 뜬다. */
export class ChainShowPlayer {
  private readonly timing: ChainShowTiming
  /** 연쇄 id → 재생 위치. 다른 연쇄를 보이다 돌아와도 보던 데서 잇는다 */
  private readonly playbacks = new Map<number, ChainPlayback>()

  constructor(timing: ChainShowTiming) {
    this.timing = timing
  }

  advance(chain: MyChainView | null, seconds: number): ChainShow | null {
    if (chain === null) return null
    for (const playback of this.playbacks.values()) playback.elapse(seconds)
    const playback = this.playbacks.get(chain.id) ?? new ChainPlayback(this.timing)
    this.playbacks.set(chain.id, playback)
    playback.follow(chain)
    return playback.snapshot(chain)
  }
}

/** 연쇄 하나의 재생 위치 */
class ChainPlayback {
  private readonly timing: ChainShowTiming
  private cueCount = 0
  private cueAge = 0
  private phase: ChainShowPhase = 'spreading'
  private phaseAge = 0
  /** 보인 번짐마다 나타난 뒤 지난 시간. 첫 사람은 처음부터 보인다 */
  private linkAges: number[] = [0]

  constructor(timing: ChainShowTiming) {
    this.timing = timing
  }

  elapse(seconds: number): void {
    this.cueAge += seconds
    this.phaseAge += seconds
    this.linkAges = this.linkAges.map((age) => age + seconds)
  }

  follow(chain: MyChainView): void {
    if (chain.cue.count === this.cueCount) {
      this.play(chain)
      return
    }
    this.cueCount = chain.cue.count
    this.cueAge = 0
    this.enter('spreading')
  }

  private play(chain: MyChainView): void {
    const backlog = chain.links.length - this.linkAges.length
    const pace = this.timing.hopSeconds * Math.max(MIN_PACE_RATIO, 1 / Math.max(1, backlog - COMFORTABLE_BACKLOG))
    // 신호를 막 띄웠으면 그것도 한 박자 보인 뒤에 넘어간다
    const beat = Math.min(this.cueAge, this.linkAges[this.linkAges.length - 1])
    if (backlog > 0) {
      if (beat < pace) return
      this.linkAges.push(0)
      if (this.phase !== 'spreading') this.enter('spreading')
      return
    }
    if (this.phase === 'spreading') {
      if (chain.state !== 'running' && beat >= pace) this.enter(resultPhase(chain.state))
      return
    }
    if (this.phaseAge >= this.phaseSeconds()) this.enter(this.nextPhase())
  }

  private phaseSeconds(): number {
    if (this.phase === 'done') return Infinity
    if (this.phase === 'flying') return this.timing.flightSeconds
    if (this.phase === 'landed') return LANDED_SECONDS
    return this.timing.resultSeconds
  }

  private nextPhase(): ChainShowPhase {
    if (this.phase === 'total') return 'flying'
    if (this.phase === 'flying') return 'landed'
    return 'done'
  }

  private enter(phase: ChainShowPhase): void {
    this.phase = phase
    this.phaseAge = 0
  }

  snapshot(chain: MyChainView): ChainShow {
    return {
      chainId: chain.id,
      phase: this.phase,
      phaseAge: this.phaseAge,
      cueActorId: chain.cue.actorId,
      cueAge: this.cueAge,
      links: this.linkAges.map((age, index) => ({ ...chain.links[index], age })),
      viewers: chain.viewers,
      shift: chain.shift,
    }
  }
}

function resultPhase(state: Exclude<MyChainView['state'], 'running'>): ChainShowPhase {
  if (state === 'scored') return 'total'
  return state === 'quiet' ? 'done' : state
}
