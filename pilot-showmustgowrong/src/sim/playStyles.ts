/**
 * 사람의 플레이를 흉내 낸 방식 6가지(emotion-control spec 6절). 균형을 기록으로 견주는 데만 쓰고 통과 기준은 없다.
 * 개입은 사람이 카드를 읽고 고르는 속도에 맞춰 DIRECT_INTERVAL_STEPS마다 한 번만 한다.
 */
import { STEP_SECONDS } from '@/content/balance'
import type { Lineup } from '@/content/lineup'
import type { DirectiveDef, EmotionId } from '@/content/types'
import { createRng, nextInt } from '@/kit/rng'
import type { ActorView, BroadcastInput, BroadcastView } from './engineTypes'
import { withTakenSeats } from './takenSeats'

const DIRECT_INTERVAL_STEPS = Math.round(8 / STEP_SECONDS)
const CLOSE_UP = 'close'
const WIDE = 'wide'
const AUDIENCE = 'audienceCam'

type Decide = (view: BroadcastView) => BroadcastInput[]

export interface PlayStyle {
  id: string
  label: string
  /** 방송 한 판을 시작한다. 돌려준 함수를 스텝마다 부른다. */
  start(lineup: Lineup, seed: number): Decide
}

interface Choice {
  actor: ActorView
  directive: DirectiveDef
}

export function stageOf(actor: ActorView, emotion: EmotionId): number {
  return actor.emotions.find(({ id }) => id === emotion)?.stage ?? 0
}

/** 지금 이탈시키지 않고 내릴 수 있는 지시 */
function safeChoices(view: BroadcastView, lineup: Lineup): Choice[] {
  return allChoices(view, lineup).filter(({ actor }) => actor.directivesLeft > 0)
}

function allChoices(view: BroadcastView, lineup: Lineup): Choice[] {
  const cast = new Map([...lineup.performers, ...lineup.bench].map((performer) => [performer.id, performer]))
  const defs = withTakenSeats(cast, view.actors)
  return view.actors
    .filter((actor) => !actor.walkedOut && !actor.departed)
    .flatMap((actor) => (defs.get(actor.id)?.directives ?? []).map((directive) => ({ actor, directive })))
}

function press({ actor, directive }: Choice): BroadcastInput {
  return { type: 'direct', actorId: actor.id, directiveId: directive.id }
}

/** 이미 그 화면이면 아무것도 누르지 않는다 */
function show(view: BroadcastView, cameraId: string): BroadcastInput[] {
  return view.onAirCameraId === cameraId ? [] : [{ type: 'switch', cameraId }]
}

function closeUpOn(view: BroadcastView, actorId: string): BroadcastInput[] {
  const track: BroadcastInput[] =
    view.cameraTargets[CLOSE_UP] === actorId ? [] : [{ type: 'track', cameraId: CLOSE_UP, actorId }]
  return [...track, ...show(view, CLOSE_UP)]
}

const isDirectTurn = (view: BroadcastView) => view.step > 0 && view.step % DIRECT_INTERVAL_STEPS === 0

/** 그 감정을 터뜨릴 수 있는 사람 중 가장 많이 쌓인 사람 */
function fullestReleaser(view: BroadcastView, lineup: Lineup, emotions: readonly EmotionId[]): Choice | undefined {
  const valueOf = ({ actor, directive }: Choice) =>
    actor.emotions.find(({ id }) => id === directive.effect.emotion)?.value ?? 0
  return safeChoices(view, lineup)
    .filter(({ directive }) => directive.effect.kind === 'release' && emotions.includes(directive.effect.emotion))
    .sort((a, b) => valueOf(b) - valueOf(a))[0]
}

/**
 * 그 감정들을 부추기며, 터뜨릴 사람이 releaseStage까지 쌓이면 터뜨린다.
 * 카메라는 터뜨릴 사람에게 붙인다(클로즈업이 감정을 쌓는다).
 */
function pileAndRelease(emotions: readonly EmotionId[], releaseStage: 1 | 2): PlayStyle['start'] {
  return (lineup) => (view) => {
    const releaser = fullestReleaser(view, lineup, emotions)
    const camera = releaser === undefined ? show(view, WIDE) : closeUpOn(view, releaser.actor.id)
    if (!isDirectTurn(view)) return camera
    if (releaser !== undefined && stageOf(releaser.actor, releaser.directive.effect.emotion) >= releaseStage) {
      return [...camera, press(releaser)]
    }
    const goad = safeChoices(view, lineup).find(
      ({ actor, directive }) =>
        directive.effect.kind === 'goad' &&
        emotions.includes(directive.effect.emotion) &&
        actor.id !== releaser?.actor.id,
    )
    return goad === undefined ? camera : [...camera, press(goad)]
  }
}

/** 지시와 카메라를 뜻 없이 고른다. 이탈하는 지시도 가리지 않는다(모호한 의도). */
const pressAnything: PlayStyle['start'] = (lineup, seed) => {
  let rng = createRng(seed)
  const pick = <T>(items: readonly T[]): T => {
    const [index, next] = nextInt(rng, 0, items.length - 1)
    rng = next
    return items[index]
  }
  return (view) => {
    if (!isDirectTurn(view)) return []
    const choices = allChoices(view, lineup)
    const camera = show(view, pick([WIDE, CLOSE_UP, AUDIENCE]))
    return choices.length === 0 ? camera : [...camera, press(pick(choices))]
  }
}

/** 쌓이지 않은 사람만 골라 터뜨린다(실수) */
const releaseTooEarly: PlayStyle['start'] = (lineup) => (view) => {
  const early = safeChoices(view, lineup).find(
    ({ actor, directive }) => directive.effect.kind === 'release' && stageOf(actor, directive.effect.emotion) === 0,
  )
  if (!isDirectTurn(view) || early === undefined) return show(view, WIDE)
  return [...show(view, WIDE), press(early)]
}

export const PLAY_STYLES: readonly PlayStyle[] = [
  { id: 'rage', label: '분노로 몰기', start: pileAndRelease(['irritation'], 1) },
  { id: 'laugh', label: '웃음으로 몰기', start: pileAndRelease(['excitement'], 1) },
  { id: 'hoard', label: '쌓았다 한 번에 터뜨리기', start: pileAndRelease(['irritation', 'excitement'], 2) },
  { id: 'audience', label: '관객석 위주', start: () => (view) => show(view, AUDIENCE) },
  { id: 'random', label: '아무거나 누르기', start: pressAnything },
  { id: 'premature', label: '쌓기 전에 터뜨리기', start: releaseTooEarly },
]
