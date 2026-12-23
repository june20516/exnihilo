import type { CameraDef, DirectiveDef, EmotionId, PerformerDef, StaffDef, Weight } from '@/content/types'
import { emotionStyle } from '@/render/emotionBadge'
import { usesTolerance } from '@/sim/director'
import type { ActorView, BroadcastInput, BroadcastView } from '@/sim/engineTypes'
import { releaseSize, type EmotionView, type ReleaseSize } from '@/sim/life'
import { distance3 } from '@/sim/vec'
import { moodLabel, topReasons } from './emotionDisplay'
import { cameraName } from './labels'

/** 달래기 예고 색(초록) */
const SOOTHING_COLOR = '#22C55E'
/** 아무 감정도 움직이지 않는 예고 색(회색) */
const MUTED_FORECAST_COLOR = '#94A3B8'

/** 지금 누르면 어떻게 될지("오카포 짜증 ▲", "큰 터짐") */
export interface Forecast {
  text: string
  color: string
}

export type InterventionTarget = { kind: 'performer'; id: string } | { kind: 'staff'; id: string }

export interface DirectiveOption {
  id: string
  label: string
  /** 이 지시의 예상 결과 한 줄 */
  expect: string
  /** 지금 누르면 어떻게 될지. 스태프 지시는 감정을 움직이지 않아 null */
  forecast: Forecast | null
  /** 이 지시를 내리면 이탈하는가 */
  walksOut: boolean
  /** 지시 한 번의 소모 비용 */
  cost: string
  input: BroadcastInput
}

/** 판단 카드(spec 8.2 3단계)에 필요한 대상 정보 */
export interface TargetOption {
  target: InterventionTarget
  name: string
  shortName: string
  /** 출연자 색(#RRGGBB). 스태프는 null */
  color: string | null
  /** 연쇄 역할(출연자) 또는 맡은 일(스태프) 한 단어 */
  role: string
  /** 스태프가 맡은 카메라("카메라 2 클로즈업"). 출연자는 null */
  cameraLabel: string | null
  /** 무엇을 받으면 무엇을 일으키는지 한 줄 */
  tendency: string
  /** 출연자만. 스태프는 null */
  presence: number | null
  /** 남은 내성(ActorView.directivesLeft). 스태프는 null */
  toleranceLeft: number | null
  /** 출연자만. 스태프는 null */
  weight: Weight | null
  /** 대표 감정, 단계, 가장 큰 이유("짜증 · 폭발 직전 — 렉스의 화 때문"). 스태프, 이탈, 마음이 없으면 null */
  moodText: string | null
  /** 감정 막대에 그릴 감정들. 스태프, 이탈, 마음이 없으면 빈 배열 */
  emotions: EmotionView[]
  /** 이어받기가 있으면 "이 지시는 {원인}에 이어집니다 · n초". 없으면 null */
  takeoverText: string | null
  /** 지금 지시하면 엇나갈 확률(0~1). 대상 단위라 지시마다 다르지 않다. */
  misfireChance: number
  directives: DirectiveOption[]
}

const NO_RECEIVER: Forecast = { text: '받아 줄 사람이 없음', color: MUTED_FORECAST_COLOR }

const RELEASE_TEXTS: Record<ReleaseSize, string> = {
  fizzle: '싱겁게 끝남',
  small: '작은 터짐',
  big: '큰 터짐',
}

function findEmotion(actor: ActorView, emotionId: EmotionId): EmotionView | undefined {
  return actor.emotions.find((emotion) => emotion.id === emotionId)
}

/** 부추기기를 받을 출연자: 엔진과 같이 태그가 맞는 가장 가까운 활동 출연자 */
function goadReceiver(
  actor: ActorView,
  tag: string,
  actors: readonly ActorView[],
  performers: ReadonlyMap<string, PerformerDef>,
): ActorView | undefined {
  const candidates = actors.filter(
    (other) =>
      other.id !== actor.id &&
      !other.walkedOut &&
      !other.departed &&
      performers.get(other.id)?.tags.includes(tag) === true,
  )
  const [nearest] = candidates.sort((a, b) => distance3(a, actor) - distance3(b, actor))
  return nearest
}

/** 엇나가지 않았을 때의 결과. 엇나갈 가능성은 카드의 확률이 따로 알린다. */
function forecastOf(
  directive: DirectiveDef,
  actor: ActorView,
  actors: readonly ActorView[],
  performers: ReadonlyMap<string, PerformerDef>,
): Forecast {
  const { effect } = directive
  const { color } = emotionStyle(effect.emotion)
  switch (effect.kind) {
    case 'goad': {
      const receiver = goadReceiver(actor, effect.target.tag, actors, performers)
      const def = receiver === undefined ? undefined : performers.get(receiver.id)
      const emotion = receiver === undefined ? undefined : findEmotion(receiver, effect.emotion)
      if (def === undefined || emotion === undefined) return NO_RECEIVER
      return { text: `${def.shortName} ${emotion.name} ▲`, color }
    }
    case 'release': {
      const size = releaseSize(findEmotion(actor, effect.emotion)?.stage ?? 0, 0)
      return { text: RELEASE_TEXTS[size], color: size === 'fizzle' ? MUTED_FORECAST_COLOR : color }
    }
    case 'soothe': {
      const emotion = findEmotion(actor, effect.emotion)
      if (emotion === undefined) return NO_RECEIVER
      return { text: `${emotion.name} ▼`, color: SOOTHING_COLOR }
    }
  }
}

/** 대표 감정과 가장 큰 이유: "짜증 · 폭발 직전 — 렉스의 화 때문" */
function moodText(actor: ActorView, nameOf: (id: string) => string): string | null {
  const label = moodLabel(actor.mood)
  if (label === null || actor.mood === null) return null
  const emotion = findEmotion(actor, actor.mood.emotion)
  const [reason] = emotion === undefined ? [] : topReasons(emotion, nameOf, 1)
  return reason === undefined ? label : `${label} — ${reason.text} 때문`
}

function takeoverText(actor: ActorView): string | null {
  if (actor.takeover === null) return null
  return `이 지시는 ${actor.takeover.text}에 이어집니다 · ${Math.ceil(actor.takeover.remainingBodySeconds)}초`
}

const TOLERANCE_COST = '내성 1 소모 · 누적 피로 +1'
const FATIGUE_COST = '누적 피로 +1'
const STAFF_COST = '스태프 피로 +1'

/**
 * 개입 대상 목록과 카드 정보. 이탈했거나 출구로 걸어가는 출연자는 지시하면 엔진이 throw하므로
 * 빼고(Ruling 16a, 30), 스태프는 setup의 정의와 view의 상태를 합쳐 뒤에 붙인다.
 * 카드 문구(역할, 성향, 예상 결과)는 모두 콘텐츠 데이터에서 읽는다.
 */
export function interventionTargets(
  view: Pick<BroadcastView, 'actors' | 'staff'>,
  performers: ReadonlyMap<string, PerformerDef>,
  staff: readonly StaffDef[],
  cameras: readonly CameraDef[],
  nameOf: (id: string) => string,
): TargetOption[] {
  const options: TargetOption[] = []
  for (const actor of view.actors) {
    if (actor.walkedOut || actor.departed) continue
    const def = performers.get(actor.id)
    if (def === undefined) continue
    options.push({
      target: { kind: 'performer', id: actor.id },
      name: actor.name,
      shortName: def.shortName,
      color: def.color,
      role: def.role,
      cameraLabel: null,
      tendency: def.tendency,
      presence: def.presence,
      toleranceLeft: actor.directivesLeft,
      weight: def.weight,
      moodText: moodText(actor, nameOf),
      emotions: actor.emotions,
      takeoverText: takeoverText(actor),
      misfireChance: actor.misfireChance,
      directives: def.directives.map((directive) => ({
        id: directive.id,
        label: directive.label,
        expect: directive.expect,
        forecast: forecastOf(directive, actor, view.actors, performers),
        walksOut: actor.directivesLeft === 0 && usesTolerance(directive),
        cost: usesTolerance(directive) ? TOLERANCE_COST : FATIGUE_COST,
        input: { type: 'direct', actorId: actor.id, directiveId: directive.id },
      })),
    })
  }
  for (const member of staff) {
    const state = view.staff.find((candidate) => candidate.id === member.id)
    const camera = cameras.find((candidate) => candidate.id === member.cameraId)
    options.push({
      target: { kind: 'staff', id: member.id },
      name: member.name,
      shortName: member.shortName,
      color: null,
      role: member.role,
      cameraLabel: camera === undefined ? null : cameraName(cameras, camera),
      tendency: member.tendency,
      presence: null,
      toleranceLeft: null,
      weight: null,
      moodText: null,
      emotions: [],
      takeoverText: null,
      misfireChance: state?.misfireChance ?? 0,
      directives: member.directives.map((directive) => ({
        id: directive.id,
        label: directive.label,
        expect: directive.expect,
        forecast: null,
        walksOut: false,
        cost: STAFF_COST,
        input: { type: 'directStaff', staffId: member.id, directiveId: directive.id },
      })),
    })
  }
  return options
}
