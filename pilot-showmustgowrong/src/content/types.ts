import type { FloorPoint, Vec3 } from '@/sim/vec'

export type PhenomenonKind =
  | 'gaze'
  | 'noise'
  | 'impact'
  | 'laughter'
  | 'anger'
  | 'darkness'
  | 'exposure'
  | 'silence'

export type Intensity = 1 | 2 | 3

/** 강도 0인 기척이 될 수 있는 현상 종류 */
export type StirKind = 'noise' | 'laughter' | 'anger' | 'exposure'

/** 0은 기척(출연자 버릇이 내는 아주 작은 낌새)이다. */
export type EventIntensity = 0 | Intensity

/** 정의 순서가 동시 초과 때의 우선순위다. */
export const GAUGE_KINDS = ['sexual', 'violence', 'drugs', 'language'] as const
export type GaugeKind = (typeof GAUGE_KINDS)[number]

export type Pose = 'idle' | 'laugh' | 'angry' | 'panic' | 'flying' | 'fallen'

export type TargetSelector =
  | 'cause'
  | 'self'
  | 'none'
  | 'onAirCamera'
  /** 송출 카메라가 지금 보는 방향의 화면 안쪽 바닥 지점(카메라 앞으로) */
  | 'onAirFrame'
  | 'nearestPerformer'
  | { tag: string }

export type Trigger =
  | {
      kind: Exclude<PhenomenonKind, 'gaze'>
      min: Intensity
      scope: 'perceived' | 'targetsSelf'
    }
  | { kind: 'gaze'; when: 'enter' }
  | { kind: 'gaze'; when: 'absentFor'; seconds: number }

export interface EmitDef {
  kind: Exclude<PhenomenonKind, 'gaze' | 'silence'>
  intensity: Intensity | 'causePlusOne'
  target: TargetSelector
}

/**
 * dash·leap·flee는 한 번 미는 충격이고, walk는 목표에 도착할 때까지(최대 WALK_MAX_SECONDS) 매 스텝 걷는다.
 */
export interface MoveDef {
  type: 'dash' | 'leap' | 'flee' | 'home' | 'walk'
  toward: TargetSelector
  speed: number
}

export interface ActionDef {
  pose: Pose
  move?: MoveDef
  emits: EmitDef[]
  /** 행동할 때 사고 로그에 남기는 한 줄(현상이 없는 행동도 무엇을 했는지 보이게 한다) */
  line?: string
}

export interface ReactionDef {
  trigger: Trigger
  chance?: number
  action: ActionDef
}

/**
 * 지시가 감정에 하는 일(emotion-control spec 2절).
 * goad: 상대의 감정을 부추긴다. release: 자기 감정을 쌓인 만큼 터뜨린다. soothe: 자기 감정을 달랜다.
 * 터뜨리기의 행동은 그 출연자의 터짐 정의(MindDef.bursts)를 쓰므로 따로 두지 않는다.
 */
export type DirectiveEffect =
  | { kind: 'goad'; target: { tag: string }; emotion: EmotionId; action: ActionDef }
  | { kind: 'release'; emotion: EmotionId }
  | { kind: 'soothe'; emotion: EmotionId; action: ActionDef }

export interface DirectiveDef {
  id: string
  label: string
  /** 이 지시를 하면 어떻게 되는지 한 줄(판단 카드에 보인다) */
  expect: string
  effect: DirectiveEffect
}

export type Weight = 'light' | 'normal' | 'heavy'
export type Tolerance = 'low' | 'normal' | 'high' | 'max'

/** 방송의 자리. 순서대로 home spot에 선다. 자리 이름이 곧 상대를 찾는 태그다 */
export const SEATS = ['host', 'panel', 'guest', 'challenger'] as const
export type Seat = (typeof SEATS)[number]

/** 자리와 상관없이 덩치 큰 운동선수에게 붙는 개인 태그 */
export const ATHLETE_TAG = 'athlete'
/** 사람에게 붙는 태그 전체. 이번 방송에 그 사람이 없어도 아는 태그다 */
export const PERSONAL_TAGS = [ATHLETE_TAG] as const

/** 대본마다 상황이 다른 코너의 상황. 즉석 개그는 병원과 엘리베이터, 관객 사연은 화분과 재미없는 상사다 */
export type ScriptTopic = 'hospital' | 'elevator' | 'plant' | 'badJokes'

/** 말투. 존댓말, 편한 반말, 짧게 외치는 말, 옛날 말투(하오체) */
export type SpeechStyle = 'polite' | 'casual' | 'shout' | 'grand'

/** 한 코너에서 이 사람이 하는 말 */
export interface CornerLines {
  /** MC일 때 코너를 여는 말 */
  open: string
  /** 어느 자리, 어느 대본에서든 할 수 있는 말 */
  say: string[]
  /** 그 상황의 대본에서만 할 수 있는 말 */
  about?: Partial<Record<ScriptTopic, string[]>>
}

/** 사람이 갖는 대사. 어느 자리에 앉아도 자기 말투로 말한다. 토큰을 쓰지 않는다 */
export interface PersonLines {
  /** 누가 앉든 같은 줄을 어떤 말투로 읽는가 */
  speech: SpeechStyle
  /** 코너 id별 대사 */
  corners: Record<string, CornerLines>
  /** MC일 때 사고 종류별 수습 멘트 */
  recover: Record<Exclude<PhenomenonKind, 'gaze' | 'silence'>, string[]>
  /** MC일 때 자신이 낸 사고의 수습 멘트 */
  recoverSelf: string[]
  /** MC일 때 큰 사고를 수습한 뒤 대본으로 돌아가는 멘트 */
  resume: string[]
  /** MC일 때 정적이 길면 시간을 끄는 멘트 */
  stall: string[]
}

/** 자리의 기본 행동 대신 이 사람이 코너를 여는 방식 */
export interface SeatOpener {
  /** 큐시트 카드의 "시작할 때" 한 줄. 자리 토큰을 쓴다 */
  summary: string
  action: ActionDef
}

/** 자리가 정해진 방송용 출연자 */
export interface PerformerDef extends PersonDef {
  /** 맡은 자리의 이름(예: "MC") */
  role: string
}

/** 섭외할 수 있는 사람. 자리에 앉히면(takeSeat) 자리 이름, 태그, 지시가 붙는다 */
export interface PersonDef {
  id: string
  name: string
  shortName: string
  /** 화면에서 이 출연자를 가리키는 색(#RRGGBB). 출연자끼리 겹치지 않는다 */
  color: string
  /** 어떤 사람인지 한 줄(섭외 카드). 섭외할 수 있는 사람은 모두 갖는다 */
  bio?: string
  /** 무엇을 받으면 무엇을 일으키는지 한 줄 */
  tendency: string
  presence: 1 | 2 | 3
  tolerance: Tolerance
  weight: Weight
  tags: string[]
  reactions: ReactionDef[]
  directives: DirectiveDef[]
  misfire: 'overdo' | 'awkward' | 'never'
  onAirGaugePerSecond?: Partial<Record<GaugeKind, number>>
  hitViolenceMultiplier?: number
  /** 없으면 감정·버릇·터짐이 없는 출연자다 */
  mind?: MindDef
  /** 없으면 말이 없는 출연자다 */
  lines?: PersonLines
  /** 자리별로 코너를 여는 자기만의 행동 */
  openers?: Partial<Record<Seat, SeatOpener>>
}

export interface StaffDirectiveDef {
  id: string
  label: string
  /** 이 지시를 하면 어떻게 되는지 한 줄(판단 카드에 보인다) */
  expect: string
  aim: 'default' | 'audience' | 'nearestPerformer'
}

export interface StaffDef {
  id: string
  name: string
  shortName: string
  /** 역할 한 단어(예: "카메라 감독") */
  role: string
  /** 무엇을 받으면 무엇을 일으키는지 한 줄 */
  tendency: string
  cameraId: string
  reactions: ReactionDef[]
  directives: StaffDirectiveDef[]
  /** 반응한 상태의 유지·복귀 시간(spec 5.6). 없으면 balance의 STAFF_RECOVERY. */
  recovery?: StaffRecovery
}

export interface StaffRecovery {
  holdSeconds: number
  returnSeconds: number
}

/** 조명 position은 중심, 세트 벽 position.y는 바닥면이다(Ruling 12). */
export interface EquipmentDef {
  id: string
  name: string
  kind: 'hangingLight' | 'setWall'
  position: Vec3
  breakAt: Intensity
  onBreak: EmitDef[]
  /** 조명이 부서지면 어두워지는 바닥 원 */
  darknessZone?: { x: number; z: number; radius: number }
}

/** 카메라 화면에 까는 배경 그림 종류. stage: 무대 정면, audience: 관객석 정면 */
export const BACKDROP_KINDS = ['stage', 'audience'] as const
export type BackdropKind = (typeof BACKDROP_KINDS)[number]

export interface CameraDef {
  id: string
  label: string
  position: Vec3
  /** 기본 방향 yaw(도). +x가 0도, +z가 90도. */
  defaultAngle: number
  fovDegrees: number
  range: number
  shotIntensity: Intensity
  /** 대상 출연자를 따라 고개를 돌리는 카메라(클로즈업) */
  tracking?: boolean
  /** 카메라 화면 배경 그림. 화면 표시에만 쓰고 엔진은 읽지 않는다 */
  backdrop: BackdropKind
}

/** 코너를 여는 쪽과 시작 행동. 태그의 출연자가 무대에 없으면 시작 행동 없이 진행한다 */
export type CornerStart =
  | { by: 'performer'; tag: string; action: ActionDef }
  | { by: 'audience'; emits: EmitDef[] }

/** 코너가 진행되는 동안 그 감정이 새로 쌓이는 양에 곱하는 배율 */
export interface EmotionGain {
  emotion: EmotionId
  factor: number
}

/** 존댓말이 아닌 말투로 쓴 같은 줄 */
export type StyledTexts = Record<Exclude<SpeechStyle, 'polite'>, string>

/** 누가 앉든 같은 줄. text의 {guest} 같은 토큰은 그 자리 출연자의 shortName으로 채운다 */
export interface SharedLine {
  by: Seat
  /** 존댓말 */
  text: string
  /** 다른 말투. 사연처럼 누가 읽어도 같은 글이면 없다 */
  styles?: StyledTexts
}

/** 그 자리에 앉은 사람이 자기 대사로 채우는 칸. open은 코너를 여는 말, say는 아직 안 한 말 하나다 */
export interface OwnLine {
  by: Seat
  own: 'open' | 'say'
  /** 이 대본의 상황. 다른 상황의 말은 고르지 않는다 */
  about?: ScriptTopic
}

export type ScriptLine = SharedLine | OwnLine

export interface CornerDef {
  id: string
  label: string
  /** 큐시트 카드의 "시작할 때" 한 줄. 자리 토큰({host:이} 등)을 쓴다 */
  startSummary: string
  /** 큐시트 카드의 "코너 내내" 한 줄. 효과가 없으면 null */
  effectSummary: string | null
  start: CornerStart
  emotionGain: EmotionGain | null
  /** 코너 대본. 방송마다 시드로 하나를 고른다 */
  scripts: ScriptLine[][]
}

export type StandingOrderCondition =
  | { kind: 'fall' }
  | { kind: 'event'; event: 'noise' | 'anger' | 'laughter'; min: Intensity; by: 'anyone' | 'performer' }
  | { kind: 'silence'; min: Intensity }

/** 조건부 지시 카드. 조건이 처음 맞으면 카메라를 한 번 바꾼다 */
export interface StandingOrderDef {
  id: string
  /** 카드 문장 */
  label: string
  when: StandingOrderCondition
  cameraId: string
  /** true면 조건을 일으킨 출연자를 그 카메라의 대상으로 잡는다 */
  follow: boolean
  /** 발동 로그. follow면 {target} 계열 토큰을 쓴다 */
  line: string
}

/** 자동 PD가 쓰는 컷 규칙. 카메라 id는 ShowDef.cameras 안에 있어야 한다. */
export interface AutoCutDef {
  /** 평소 컷 순서(카메라 id). 추적 카메라 차례마다 대상을 다음 출연자로 넘긴다 */
  rotation: string[]
  /** 출연자 사고 때 쓰는 추적 카메라 id */
  incidentCamera: string
  /** 장비·관객 사고 때 쓰는 카메라 id */
  fallbackCamera: string
}

export interface ShowDef {
  id: string
  name: string
  rating: 'TV-PG' | 'TV-14' | 'TV-MA'
  /** 극 중 방송 길이(분). 실제 방송 길이(BROADCAST_REAL_SECONDS)와의 비가 쇼 배율이다. */
  showMinutes: number
  /** 극 중 방송 시작 시각 */
  startTime: { hour: number; minute: number }
  /** 쇼 속성 태그(쇼 속성에 따라 버릇·터짐 문장이 갈린다) */
  traits: string[]
  corners: [CornerDef, CornerDef, CornerDef]
  /** 진행자가 이탈했을 때의 안내 */
  hostGone: string
  cameras: CameraDef[]
  homeSpots: FloorPoint[]
  benchSpot: FloorPoint
  /** 이탈한 출연자가 걸어가는 바닥 위치 */
  exit: FloorPoint
  audienceZone: { minX: number; maxX: number; minZ: number; maxZ: number }
  /** 자동 PD 컷 규칙 */
  autoCut: AutoCutDef
}

/** 큐시트로 코너를 고르기 전의 쇼. stageShow가 코너 3개를 확정해 ShowDef로 만든다 */
export interface ShowTemplate extends Omit<ShowDef, 'corners'> {
  /** 첫 칸에 고정하는 코너 */
  opening: CornerDef
  /** 나머지 칸에 넣을 수 있는 코너 후보 */
  cornerPool: CornerDef[]
}

export const COMMON_EMOTIONS = ['irritation', 'excitement', 'anxiety', 'boredom'] as const
export type CommonEmotionId = (typeof COMMON_EMOTIONS)[number]
/** 공용 감정 id 또는 출연자 개인 감정 id */
export type EmotionId = string

export interface EmotionDef {
  id: EmotionId
  name: string
  stageNames: [string, string]
  /** 단계 진입 줄의 술어. 주어 다음에 붙는다. ['슬슬 짜증이 난다', '폭발 직전이다'] */
  stageLines: [string, string]
  /** 터짐 줄의 쌓임 문형. {reasons:을}·{reasons:에}·{reasons} 중 하나를 쓴다. 예: '{reasons:을} 참던' */
  accumulate: string
}

export interface EmotionThresholds {
  rise: [number, number]
  fall: [number, number]
  intense: number
}

export type Situation =
  | { kind: 'offScreen' }
  | { kind: 'onScreen' }
  /** 송출 중인 추적 카메라가 그 출연자를 따라가며 화면에 잡고 있다 */
  | { kind: 'closeUp' }
  | { kind: 'silence' }
  | { kind: 'nearTag'; tag: string; present: boolean }
  | { kind: 'showTrait'; trait: string }

/** 상황 이유를 로그에 적는 말. noun: 쌓임 줄의 명사('무시'), clause: 그 상황이 가장 클 때 주어 앞 관형절('한참 화면에 안 잡힌') */
export interface ReasonLabel {
  noun: string
  clause: string
}

export type SensitivityDef =
  | {
      emotion: EmotionId
      on: 'event'
      kind: Exclude<PhenomenonKind, 'gaze' | 'silence'>
      scope: 'perceived' | 'targetsSelf'
      amount: number
    }
  | {
      emotion: EmotionId
      on: 'situation'
      situation: Situation
      perShowMinute: number
      fadePerShowMinute?: number
      label: ReasonLabel
    }

/** 터짐 행동. line·targetLine은 주어 뒤 술어, targetLine은 {target}·{target:을}·{target:와}·{target:에게} 토큰을 쓴다 */
export interface BurstAction {
  action: ActionDef
  line: string
  targetLine?: string
  intenseLine?: string
}

export interface BurstDef {
  small: BurstAction
  big: BurstAction
}

export type HabitTarget = 'none' | 'nearestPerformer' | 'cause' | 'topContributor' | { tag: string }

export type HabitCondition =
  | { kind: 'onScreen' }
  | { kind: 'offScreen' }
  | { kind: 'nearTag'; tag: string; present: boolean }
  | { kind: 'showTrait'; trait: string }
  | { kind: 'stage'; emotion: EmotionId; atLeast: 1 | 2 }

export interface HabitDef {
  id: string
  /** 주어 뒤 술어: '코를 판다' */
  line: string
  /** '{target:을} 보며 킥킥댄다' */
  targetLine?: string
  /** '코를 파던' */
  recall: string
  /** '코 파기' — 기척의 label, 쌓임·원인 받기 줄의 명사 */
  noun: string
  /** 버릇이 일어날 때 출연자 머리 위에 잠시 뜨는 이모지(그래핌 1개) */
  emote: string
  pose: Pose
  move?: MoveDef
  stir?: { kind: StirKind; target: HabitTarget }
  weight: number
  /** 가중치 × (1 + factor × 값/100) */
  boost?: { emotion: EmotionId; factor: number }
  /** 모두 만족해야 뽑힌다 */
  when?: HabitCondition[]
  /** 있으면 응답 버릇: 버릇 시계로는 뽑히지 않고, 나를 향한 이 종류 현상(기척 포함)을 받으면 chance로 응수한다 */
  respondsTo?: { kinds: StirKind[]; chance: number }
}

export interface MoodShift {
  emotion: EmotionId
  amount: number
}

export interface MindDef {
  /** 공용 4개 + 개인 0~2개. 공용은 emotions.ts의 COMMON_EMOTION_DEFS를 펼쳐 넣는다 */
  emotions: EmotionDef[]
  baseline?: Partial<Record<EmotionId, number>>
  thresholds?: Partial<Record<EmotionId, EmotionThresholds>>
  sensitivities: SensitivityDef[]
  bursts: Record<EmotionId, BurstDef>
  habits: HabitDef[]
}
