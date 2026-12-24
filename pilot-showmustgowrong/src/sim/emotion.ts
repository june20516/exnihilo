import {
  DEFAULT_THRESHOLDS,
  EMOTION_HOLD_SHOW_SECONDS,
  EVENT_REASON_SHOW_SECONDS,
  INTENSITY_EMOTION_FACTOR,
  RELIEF_AMOUNT,
  RELIEF_SHOW_SECONDS,
  REPEAT_MULTIPLIERS,
  SITUATION_CAP,
  SITUATION_FADE_PER_SHOW_MINUTE,
  SMALL_BURST_KEEP,
} from '@/content/balance'
import type {
  EmotionDef,
  EmotionGain,
  EmotionId,
  EmotionThresholds,
  MindDef,
  MoodShift,
  ReasonLabel,
  SensitivityDef,
  Situation,
  ShowDef,
} from '@/content/types'
import type { PhenomenonEvent } from './phenomena'
import { showSecondsToSteps, stepsToShowSeconds } from './showClock'

export type ReasonSource =
  | { type: 'event'; event: PhenomenonEvent }
  | { type: 'situation'; key: string; label: ReasonLabel }
  | { type: 'directive'; label: string }
  | { type: 'relief' }

/** amount: 지금 이 이유가 감정에 기여하는 양(양수 또는 음수) */
export interface Reason {
  emotion: EmotionId
  source: ReasonSource
  amount: number
}

export interface StageChange {
  emotion: EmotionId
  from: Stage
  to: Stage
}

export interface ActiveSituations {
  /** 화면(방송)에 잡히고 있는가. offScreen은 이것의 반대다 */
  onAir: boolean
  /** 송출 중인 추적 카메라가 따라붙어 있는가 */
  closeUp: boolean
  silence: boolean
  nearTags: readonly string[]
  showTraits: readonly string[]
}

export type Stage = 0 | 1 | 2

/** 시간이 지나며 줄어드는 이유(사건, 지시, 후련함)의 수명 정보 */
interface Decay {
  initial: number
  /** 이 스텝까지는 줄지 않고, 그 뒤 showSeconds에 걸쳐 0이 된다 */
  holdUntilStep: number
  showSeconds: number
}

/** decay가 없으면 상황 이유(누적기)다 */
interface StoredReason extends Reason {
  decay: Decay | null
}

const SECONDS_PER_MINUTE = 60
/** 부동소수 오차로 남는 아주 작은 상황 누적량은 0으로 본다 */
const SITUATION_EPSILON = 1e-9

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function situationKey(situation: Situation): string {
  switch (situation.kind) {
    case 'offScreen':
    case 'onScreen':
    case 'closeUp':
    case 'silence':
      return situation.kind
    case 'nearTag':
      return `nearTag:${situation.tag}:${situation.present}`
    case 'showTrait':
      return `showTrait:${situation.trait}`
  }
}

function isSituationActive(
  situation: Situation,
  active: ActiveSituations,
): boolean {
  switch (situation.kind) {
    case 'offScreen':
      return !active.onAir
    case 'onScreen':
      return active.onAir
    case 'closeUp':
      return active.closeUp
    case 'silence':
      return active.silence
    case 'nearTag':
      return active.nearTags.includes(situation.tag) === situation.present
    case 'showTrait':
      return active.showTraits.includes(situation.trait)
  }
}

/** 새로 쌓이는 양에 곱할 코너 배율. 줄어드는 양이나 다른 감정이면 1이다 */
function gainFactor(gain: EmotionGain | null, emotion: EmotionId, amount: number): number {
  return gain !== null && gain.emotion === emotion && amount > 0 ? gain.factor : 1
}

type SituationSensitivity = Extract<SensitivityDef, { on: 'situation' }>

/** 출연자 한 명의 감정 상태. 난수를 쓰지 않으며 시간은 스텝으로 받는다. */
export class Mind {
  readonly emotions: readonly EmotionDef[]
  private readonly def: MindDef
  private readonly show: ShowDef
  private reasons: StoredReason[] = []
  private stages = new Map<EmotionId, Stage>()
  private stage2Steps = new Map<EmotionId, number>()
  private lastStep: number

  constructor(def: MindDef, show: ShowDef, step: number) {
    this.def = def
    this.show = show
    this.emotions = def.emotions
    this.lastStep = step
  }

  /** 사건을 느낀다. gain은 지금 코너의 감정 배율이다 */
  perceive(event: PhenomenonEvent, targetsSelf: boolean, step: number, gain: EmotionGain | null = null): void {
    for (const sensitivity of this.def.sensitivities) {
      if (sensitivity.on !== 'event' || sensitivity.kind !== event.kind) continue
      if (sensitivity.scope === 'targetsSelf' && !targetsSelf) continue
      const sameReasons = this.reasons.filter(
        (reason) =>
          reason.emotion === sensitivity.emotion &&
          reason.source.type === 'event' &&
          reason.source.event.sourceId === event.sourceId &&
          reason.source.event.kind === event.kind &&
          // 같은 사건이 여러 민감도에 맞아도 서로를 반복으로 세지 않는다
          reason.source.event.id !== event.id &&
          this.isAlive(reason, step),
      )
      const amount =
        sensitivity.amount *
        INTENSITY_EMOTION_FACTOR[event.intensity] *
        this.repeatMultiplier(sameReasons.length) *
        gainFactor(gain, sensitivity.emotion, sensitivity.amount)
      this.addDecaying(
        sensitivity.emotion,
        { type: 'event', event },
        amount,
        EVENT_REASON_SHOW_SECONDS,
        step,
      )
      // 버릇의 기척(강도 0)은 감정을 조금 올릴 뿐 유지시키지 않는다.
      if (event.intensity >= 1 && amount > 0) this.holdEmotion(sensitivity.emotion, step)
    }
  }

  /**
   * 지시로 감정을 올리거나(부추기기) 내린다(달래기). 같은 지시를 반복해도 양은 줄지 않는다.
   * 감정이 움직였는지 돌려준다. 쌓인 것이 없으면 달래도 움직이지 않는다.
   */
  addDirective(shift: MoodShift, label: string, step: number): boolean {
    if (shift.amount < 0) return this.lower(shift.emotion, -shift.amount)
    this.addDecaying(
      shift.emotion,
      { type: 'directive', label },
      shift.amount,
      EVENT_REASON_SHOW_SECONDS,
      step,
    )
    this.holdEmotion(shift.emotion, step)
    return true
  }

  /** 마지막 advance부터 step까지 이유를 갱신하고 단계를 다시 정한다. 바뀐 단계만 돌려준다. gain은 지금 코너의 감정 배율이다 */
  advance(situations: ActiveSituations, step: number, gain: EmotionGain | null = null): StageChange[] {
    const showMinutes = Math.max(
      0,
      stepsToShowSeconds(step - this.lastStep, this.show) / SECONDS_PER_MINUTE,
    )
    this.lastStep = Math.max(this.lastStep, step)
    this.updateDecaying(step)
    this.updateSituations(situations, showMinutes, gain)
    return this.updateStages(step)
  }

  value(emotion: EmotionId): number {
    return clamp(this.rawValue(emotion), 0, 100)
  }

  stage(emotion: EmotionId): Stage {
    return this.stages.get(emotion) ?? 0
  }

  stage2Since(emotion: EmotionId): number | null {
    return this.stage2Steps.get(emotion) ?? null
  }

  /** 그 감정에서 amount가 양수인 이유를 큰 순서로(같으면 먼저 생긴 순서) n개 */
  topReasons(emotion: EmotionId, n: number): Reason[] {
    return this.reasons
      .filter((reason) => reason.emotion === emotion && reason.amount > 0)
      .map((reason, order) => ({ reason, order }))
      .sort((a, b) => b.reason.amount - a.reason.amount || a.order - b.order)
      .slice(0, n)
      .map(({ reason }) => ({
        emotion: reason.emotion,
        source: reason.source,
        amount: reason.amount,
      }))
  }

  /** 그 감정을 가장 크게 올리고 있는 사건. 사건 이유가 없으면 null */
  topEvent(emotion: EmotionId): PhenomenonEvent | null {
    for (const { source } of this.topReasons(emotion, this.reasons.length)) {
      if (source.type === 'event') return source.event
    }
    return null
  }

  /** 그 감정의 단계 문턱(개인 설정이 없으면 기본값) */
  thresholds(emotion: EmotionId): EmotionThresholds {
    return this.def.thresholds?.[emotion] ?? DEFAULT_THRESHOLDS
  }

  relieveSmall(emotion: EmotionId): void {
    this.scalePositive(emotion, SMALL_BURST_KEEP)
  }

  catharsis(emotion: EmotionId, step: number): void {
    this.reasons = this.reasons.filter(
      (reason) => reason.emotion !== emotion || reason.amount <= 0,
    )
    this.addDecaying(
      emotion,
      { type: 'relief' },
      RELIEF_AMOUNT,
      RELIEF_SHOW_SECONDS,
      step,
    )
  }

  reset(step: number): void {
    this.reasons = []
    this.stages.clear()
    this.stage2Steps.clear()
    this.lastStep = step
  }

  /** 0~100으로 자르기 전의 값 */
  private rawValue(emotion: EmotionId): number {
    let total = this.def.baseline?.[emotion] ?? 0
    for (const reason of this.reasons) {
      if (reason.emotion === emotion) total += reason.amount
    }
    return total
  }

  /**
   * 쌓인 이유를 고르게 덜어 보이는 값을 amount만큼 내린다. 음수 이유를 붙이면 그것이 먼저 풀려
   * 유지 중이던 감정이 되돌아오므로 쌓인 것 자체를 줄인다. 평소 값보다 아래로는 내려가지 않는다.
   * 덜어낼 것이 있었는지 돌려준다.
   */
  private lower(emotion: EmotionId, amount: number): boolean {
    const piled = this.reasons
      .filter((reason) => reason.emotion === emotion && reason.amount > 0)
      .reduce((sum, reason) => sum + reason.amount, 0)
    if (piled === 0) return false
    const excess = this.rawValue(emotion) - (this.value(emotion) - amount)
    this.scalePositive(emotion, Math.max(0, 1 - excess / piled))
    return true
  }

  private scalePositive(emotion: EmotionId, ratio: number): void {
    for (const reason of this.reasons) {
      if (reason.emotion !== emotion || reason.amount <= 0) continue
      reason.amount *= ratio
      if (reason.decay) reason.decay.initial *= ratio
    }
  }

  private repeatMultiplier(aliveCount: number): number {
    const index = Math.min(aliveCount, REPEAT_MULTIPLIERS.length - 1)
    return REPEAT_MULTIPLIERS[index]
  }

  private addDecaying(
    emotion: EmotionId,
    source: ReasonSource,
    amount: number,
    showSeconds: number,
    step: number,
  ): void {
    this.reasons.push({
      emotion,
      source,
      amount,
      decay: { initial: amount, holdUntilStep: step, showSeconds },
    })
  }

  /** 그 감정을 올린 사건·지시 이유를 모두 지금 남은 양에서 다시 유지한다(spec 1절) */
  private holdEmotion(emotion: EmotionId, step: number): void {
    const holdUntilStep = step + showSecondsToSteps(EMOTION_HOLD_SHOW_SECONDS, this.show)
    for (const reason of this.reasons) {
      if (reason.emotion !== emotion || !reason.decay || reason.amount <= 0) continue
      reason.amount = this.decayedAmount(reason.decay, step)
      reason.decay.initial = reason.amount
      reason.decay.holdUntilStep = holdUntilStep
    }
  }

  /** 아직 0으로 줄지 않은 사건·지시·후련함 이유인가 */
  private isAlive(reason: StoredReason, step: number): boolean {
    if (!reason.decay) return false
    return this.elapsedShowSeconds(reason.decay, step) < reason.decay.showSeconds
  }

  /** 유지가 끝난 뒤 지난 극 중 초 */
  private elapsedShowSeconds(decay: Decay, step: number): number {
    return stepsToShowSeconds(Math.max(0, step - decay.holdUntilStep), this.show)
  }

  private decayedAmount(decay: Decay, step: number): number {
    const elapsed = this.elapsedShowSeconds(decay, step)
    return decay.initial * Math.max(0, 1 - elapsed / decay.showSeconds)
  }

  private updateDecaying(step: number): void {
    this.reasons = this.reasons.filter(
      (reason) => !reason.decay || this.isAlive(reason, step),
    )
    for (const reason of this.reasons) {
      if (reason.decay) reason.amount = this.decayedAmount(reason.decay, step)
    }
  }

  private updateSituations(
    situations: ActiveSituations,
    showMinutes: number,
    gain: EmotionGain | null,
  ): void {
    const handled = new Set<string>()
    for (const sensitivity of this.def.sensitivities) {
      if (sensitivity.on !== 'situation') continue
      const key = situationKey(sensitivity.situation)
      const id = `${sensitivity.emotion}/${key}`
      if (handled.has(id)) continue
      handled.add(id)
      this.updateSituation(sensitivity, key, situations, showMinutes, gain)
    }
  }

  private updateSituation(
    sensitivity: SituationSensitivity,
    key: string,
    situations: ActiveSituations,
    showMinutes: number,
    gain: EmotionGain | null,
  ): void {
    const existing = this.reasons.find(
      (reason) =>
        !reason.decay &&
        reason.emotion === sensitivity.emotion &&
        reason.source.type === 'situation' &&
        reason.source.key === key,
    )
    if (isSituationActive(sensitivity.situation, situations)) {
      const { emotion, perShowMinute } = sensitivity
      const rise = perShowMinute * showMinutes * gainFactor(gain, emotion, perShowMinute)
      if (existing) {
        existing.amount = Math.min(SITUATION_CAP, existing.amount + rise)
      } else if (rise > 0) {
        this.reasons.push({
          emotion,
          source: { type: 'situation', key, label: sensitivity.label },
          amount: Math.min(SITUATION_CAP, rise),
          decay: null,
        })
      }
      return
    }
    if (!existing) return
    const fade = sensitivity.fadePerShowMinute ?? SITUATION_FADE_PER_SHOW_MINUTE
    existing.amount -= fade * showMinutes
    if (existing.amount <= SITUATION_EPSILON) {
      this.reasons = this.reasons.filter((reason) => reason !== existing)
    }
  }

  private updateStages(step: number): StageChange[] {
    const changes: StageChange[] = []
    for (const emotion of this.emotions) {
      const from = this.stage(emotion.id)
      const to = this.nextStage(emotion.id, from)
      if (to === from) continue
      this.stages.set(emotion.id, to)
      if (to === 2) this.stage2Steps.set(emotion.id, step)
      else this.stage2Steps.delete(emotion.id)
      changes.push({ emotion: emotion.id, from, to })
    }
    return changes
  }

  private nextStage(emotion: EmotionId, current: Stage): Stage {
    const thresholds = this.thresholds(emotion)
    const value = this.value(emotion)
    if (current === 2) {
      if (value < thresholds.fall[0]) return 0
      return value < thresholds.fall[1] ? 1 : 2
    }
    if (value >= thresholds.rise[1]) return 2
    if (current === 1) return value < thresholds.fall[0] ? 0 : 1
    return value >= thresholds.rise[0] ? 1 : 0
  }
}
