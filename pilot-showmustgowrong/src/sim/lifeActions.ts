import type { ActionDef, EmotionId, HabitDef, MoveDef } from '@/content/types'
import type { Cast, CastMember } from './cast'
import { entityName } from './describe'
import type { LogKind } from './engineTypes'
import type { BurstOutput, HabitTargetResolved, LifeOutput, StudioLife } from './life'
import { burstLine, eventNoun, fizzleLine, habitLine, SIGNAL_LEAD_IN, stageLine } from './narration'
import type { EmitInput, EventLog, PhenomenonEvent } from './phenomena'
import { NO_TARGET, type Emitter, type StageLocator, type Target } from './targeting'
import type { Vec3 } from './vec'

/** 로그 한 줄을 남길 때 넘기는 값 */
export interface LineInput {
  text: string
  kind: LogKind
  depth: number
  eventId: number | null
  /** 줄 하나가 사건을 여러 개 가질 때 마지막 사건의 id. 기본 eventId */
  lastEventId?: number | null
  position: Vec3
  emotion?: EmotionId | null
  /** stage 줄의 진입 단계. 기본 null */
  stage?: 1 | 2 | null
  /** 이어받은 사고 줄의 앞머리. text가 이것으로 시작한다. 기본 null */
  leadIn?: string | null
  /** 사건 없는 줄이 속한 내 연쇄. 사건이 있으면 사건을 따른다 */
  chainId?: number
  /** 줄의 주인공 출연자 id. 출연자가 아니면 null(LogLine.actorId) */
  actorId: string | null
}

/** silent면 행동 줄과 현상 줄을 남기지 않는다(버릇·터짐이 자기 줄을 따로 남긴다, L3) */
export interface ActionOptions {
  silent?: boolean
  /** 감정 터짐의 행동이면 true. 이 행동이 낸 사건과 충돌을 터짐의 것으로 표시한다 */
  fromBurst?: boolean
  /** 이 행동이 속한 내 연쇄. 없으면 원인의 연쇄를 따른다 */
  chainId?: number
  /** 주면 이 행동이 남기는 첫 사고 줄 앞에 붙인다 */
  linePrefix?: string
}

/** 행동을 실행한 결과: 내뿜은 현상과 이동 대상(이동이 없거나 home이면 대상 없음) */
export interface ActionResult {
  events: PhenomenonEvent[]
  moveTarget: Target
}

/** LifeActions가 엔진에서 빌려 쓰는 것. 물리·점수·난수는 엔진이 맡고 여기서는 부르기만 한다 */
// 실제로 부르는 메서드만 받는다. 테스트가 확률(터짐 판정) 없이 출력을 직접 넣어 줄 규칙을 확인할 수 있다.
export interface LifeActionDeps {
  cast: Pick<Cast, 'get' | 'position'>
  locator: Pick<StageLocator, 'targetById' | 'resolveTarget'>
  log: Pick<EventLog, 'linkedCauseDepth'>
  life: Pick<StudioLife, 'recentHabit'>
  /** 출연자·스태프·장비·카메라의 로그 이름 */
  names: Record<string, string>
  currentStep: () => number
  emit: (partial: Omit<EmitInput, 'step'>) => PhenomenonEvent
  addLine: (line: LineInput) => void
  move: (
    member: CastMember,
    emitter: Emitter,
    move: MoveDef,
    cause: PhenomenonEvent | null,
  ) => Target
  setMotionCause: (member: CastMember, cause: PhenomenonEvent | null) => void
  executeAction: (
    member: CastMember,
    action: ActionDef,
    cause: PhenomenonEvent | null,
    options: ActionOptions,
  ) => ActionResult
}

/** 지시로 한 행동의 원인과 그 지시가 속한 내 연쇄 */
export interface DirectedOptions {
  cause: PhenomenonEvent | null
  chainId?: number
}

type HabitOutput = Extract<LifeOutput, { type: 'habit' }>

/** 터뜨리기 지시를 받았지만 쌓인 감정이 없을 때의 행동 */
const FIZZLE_ACTION: ActionDef = {
  pose: 'idle',
  emits: [{ kind: 'noise', intensity: 1, target: 'none' }],
}

/**
 * StudioLife의 출력(단계 진입, 버릇, 터짐)을 무대에서 실행하고 로그 줄을 남긴다.
 * 판정은 StudioLife, 문장은 narration이 맡고 여기서는 실행과 줄만 다룬다.
 */
export class LifeActions {
  private readonly deps: LifeActionDeps

  constructor(deps: LifeActionDeps) {
    this.deps = deps
  }

  execute(output: LifeOutput): void {
    const member = this.deps.cast.get(output.actorId)
    // StudioLife는 활동 출연자에게만 출력하지만, 같은 틱 안의 변화에도 어긋나지 않게 확인한다.
    if (member === undefined || member.walkedOut) return
    switch (output.type) {
      case 'stage':
        this.deps.addLine({
          text: stageLine(
            member.def.shortName,
            this.recentHabit(member),
            output.emotion,
            output.stage,
          ),
          kind: 'stage',
          depth: 1,
          eventId: null,
          actorId: member.def.id,
          position: this.deps.cast.position(member),
          emotion: output.emotion.id,
          stage: output.stage,
        })
        return
      case 'habit':
        this.performHabit(member, output)
        return
      case 'burst':
        this.performBurst(member, output)
        return
    }
  }

  /** 지시로 터뜨린다. 이어받을 사고가 있으면 그것이, 없으면 감정을 쌓은 사건이 원인이다. */
  release(output: BurstOutput, options: DirectedOptions): void {
    const member = this.deps.cast.get(output.actorId)
    if (member === undefined || member.walkedOut) return
    // "PD의 신호에 PD의 '…'에"처럼 겹치지 않게 지시 이유는 문장에서 뺀다.
    const top = output.top.filter(({ source }) => source.type !== 'directive')
    this.performBurst(member, { ...output, top, cause: options.cause ?? output.cause, chainId: options.chainId }, SIGNAL_LEAD_IN)
  }

  /** 쌓인 감정이 없는 터뜨리기: 작은 소음을 내며 머뭇거린다. */
  fizzle(actorId: string, { cause, chainId }: DirectedOptions): void {
    const member = this.deps.cast.get(actorId)
    if (member === undefined || member.walkedOut) return
    const [noise] = this.deps.executeAction(member, FIZZLE_ACTION, cause, { silent: true, chainId }).events
    this.addHesitationLine(member, noise.depth, noise.id, chainId)
  }

  /** 아무것도 움직이지 못한 부추기기·달래기: 머뭇거리는 줄만 남긴다. */
  hesitate(actorId: string, { cause, chainId }: DirectedOptions): void {
    const member = this.deps.cast.get(actorId)
    if (member === undefined || member.walkedOut) return
    this.addHesitationLine(member, this.deps.log.linkedCauseDepth(cause?.id ?? null) + 1, null, chainId)
  }

  private addHesitationLine(
    member: CastMember,
    depth: number,
    eventId: number | null,
    chainId: number | undefined,
  ): void {
    this.deps.addLine({
      text: `${SIGNAL_LEAD_IN}${fizzleLine(member.def.shortName)}`,
      leadIn: SIGNAL_LEAD_IN,
      kind: 'incident',
      depth,
      eventId,
      chainId,
      actorId: member.def.id,
      position: this.deps.cast.position(member),
    })
  }

  /** 버릇: 포즈, 이동, 기척(강도 0)을 하고 버릇 줄 하나만 남긴다. 줄은 기척의 id를 가진다(L3). */
  private performHabit(member: CastMember, output: HabitOutput): void {
    const { cast } = this.deps
    const { habit, cause } = output
    member.pose = habit.pose
    member.poseStep = this.deps.currentStep()
    const emitter: Emitter = { id: member.def.id, position: cast.position(member) }
    if (habit.move !== undefined) this.deps.move(member, emitter, habit.move, cause)
    const target = this.habitTarget(output.target, emitter, cause)
    const stir =
      habit.stir === undefined
        ? null
        : this.deps.emit({
            kind: habit.stir.kind,
            intensity: 0,
            sourceId: member.def.id,
            targetId: target.id,
            ...emitter.position,
            causeId: cause?.id ?? null,
            label: habit.noun,
          })
    // 버릇으로 움직이다 부딪히면 그 충돌은 버릇에서 이어진다.
    if (habit.move !== undefined) this.deps.setMotionCause(member, stir ?? cause)
    this.deps.addLine({
      text: habitLine(
        member.def.shortName,
        habit,
        this.performerName(target.id, member.def.id),
        this.receivedFrom(cause),
      ),
      kind: 'habit',
      // 기척이 없으면 기척을 냈을 때와 같은 깊이(원인 깊이, 광고 전 원인이면 0)
      depth: stir?.depth ?? this.deps.log.linkedCauseDepth(cause?.id ?? null),
      eventId: stir?.id ?? null,
      actorId: member.def.id,
      position: emitter.position,
    })
  }

  /** 터짐: 행동을 묵음으로 실행하고 터짐 줄 하나만 남긴다. 줄은 첫 사건의 id를 가진다(L3). */
  private performBurst(member: CastMember, output: BurstOutput, leadIn = ''): void {
    const { burst, cause, emotion } = output
    const position = this.deps.cast.position(member)
    // 사건이 없을 때의 깊이는 행동 전(광고 경계 포함)에 정한다.
    const causeDepth = this.deps.log.linkedCauseDepth(cause?.id ?? null)
    const { events, moveTarget } = this.deps.executeAction(member, burst.action, cause, {
      silent: true,
      fromBurst: true,
      chainId: output.chainId,
    })
    const [first] = events
    const targetName =
      this.performerName(first?.targetId ?? null, member.def.id) ??
      this.performerName(moveTarget.id, member.def.id)
    const line = burstLine(
      member.def.shortName,
      this.recentHabit(member),
      emotion,
      burst,
      targetName,
      output.intense,
      output.top,
      (id) => entityName(id, this.deps.names),
    )
    this.deps.addLine({
      text: `${leadIn}${line}`,
      leadIn: leadIn === '' ? null : leadIn,
      kind: 'incident',
      depth: first?.depth ?? causeDepth + 1,
      eventId: first?.id ?? null,
      lastEventId: events.at(-1)?.id ?? null,
      chainId: output.chainId,
      actorId: member.def.id,
      position,
      emotion: emotion.id,
    })
  }

  private recentHabit(member: CastMember): HabitDef | null {
    return this.deps.life.recentHabit(member.def.id, this.deps.currentStep())
  }

  /** StudioLife가 푼 대상을 무대 위 대상으로. 이탈했거나 무대에 없는 출연자는 대상 없음이다. */
  private habitTarget(
    target: HabitTargetResolved,
    emitter: Emitter,
    cause: PhenomenonEvent | null,
  ): Target {
    const { locator } = this.deps
    if (target === null) return NO_TARGET
    if (target.kind === 'actor') return locator.targetById(target.id)
    return locator.resolveTarget(target.selector, emitter, cause)
  }

  /** 줄에 쓸 대상 출연자 이름. 출연자가 아니거나, 자기 자신이거나, 이탈했으면 null이다. */
  private performerName(id: string | null, selfId: string): string | null {
    if (id === null || id === selfId) return null
    const member = this.deps.cast.get(id)
    if (member === undefined || member.walkedOut) return null
    return member.def.shortName
  }

  /** 응답 버릇이 받은 현상(누구의 무엇). 원인이 없거나 출연자가 낸 것이 아니면 null이다. */
  private receivedFrom(cause: PhenomenonEvent | null): { sourceName: string; noun: string } | null {
    if (cause === null) return null
    const source = this.deps.cast.get(cause.sourceId)
    if (source === undefined) return null
    return { sourceName: source.def.shortName, noun: eventNoun(cause) }
  }
}
