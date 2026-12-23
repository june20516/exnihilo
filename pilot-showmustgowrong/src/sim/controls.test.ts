/** 조작의 고장 검사(emotion-control spec 6절). 균형이 아니라 "눌러도 아무 일이 없거나 방송이 망가지는 것"만 막는다. */
import { afterEach, describe, expect, it } from 'vitest'
import { STEP_SECONDS } from '@/content/balance'
import { JUNE_LINEUP, LINEUP, type Lineup } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import type { DirectiveDef, EmotionId, PerformerDef } from '@/content/types'
import { createRng, nextInt } from '@/kit/rng'
import { fixtureColor } from '@/test-support/fixtureColor'
import { Broadcast, replay, type BroadcastInput, type BroadcastSetup } from './engine'

const STEPS_PER_SECOND = Math.round(1 / STEP_SECONDS)
const setupOf = (lineup: Lineup): BroadcastSetup => ({ show: TALK_SHOW, ...lineup, seed: 1 })

const opened: Broadcast[] = []
afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})

async function open(setup: BroadcastSetup): Promise<Broadcast> {
  const broadcast = await Broadcast.create(setup)
  opened.push(broadcast)
  return broadcast
}

function run(broadcast: Broadcast, seconds: number): void {
  const end = broadcast.currentStep + Math.round(seconds * STEPS_PER_SECOND)
  while (broadcast.currentStep < end && broadcast.phase === 'live') broadcast.step([])
}

interface Control {
  name: string
  lineup: Lineup
  input: BroadcastInput
}

function performerControls(lineup: Lineup, performers: readonly PerformerDef[]): Control[] {
  return performers.flatMap((performer) =>
    performer.directives.map((directive) => ({
      name: `${performer.shortName} "${directive.label}"`,
      lineup,
      input: { type: 'direct', actorId: performer.id, directiveId: directive.id },
    })),
  )
}

const JUNE_ONLY = JUNE_LINEUP.performers.filter((performer) => performer.id === 'june')
const PERFORMER_CONTROLS = [
  ...performerControls(LINEUP, LINEUP.performers),
  ...performerControls(JUNE_LINEUP, JUNE_ONLY),
]
const STAFF_CONTROLS: Control[] = LINEUP.staff.flatMap((member) =>
  member.directives.map((directive) => ({
    name: `${member.shortName} "${directive.label}"`,
    lineup: LINEUP,
    input: { type: 'directStaff', staffId: member.id, directiveId: directive.id },
  })),
)

/** 모든 출연자의 모든 감정이 value에서 시작하는 라인업 */
function withEmotionsAt(lineup: Lineup, value: number): Lineup {
  const performers = lineup.performers.map((performer) => {
    const { mind } = performer
    if (mind === undefined) return performer
    const baseline = Object.fromEntries(mind.emotions.map(({ id }) => [id, value]))
    return { ...performer, mind: { ...mind, baseline } }
  })
  return { ...lineup, performers }
}

/** 화면에서 알아챌 수 있는 것: 출연자의 감정 값과 로그 줄 */
function visibleState(broadcast: Broadcast) {
  return {
    emotions: broadcast.view().actors.map((actor) => actor.emotions.map(({ value }) => value)),
    lines: broadcast.logLines().map(({ text, repeat }) => ({ text, repeat })),
  }
}

describe('누르면 반드시 무언가 바뀐다', () => {
  const cases = PERFORMER_CONTROLS.flatMap((control) =>
    ([20, 60, 90] as const).map((value, stage) => ({ ...control, value, stage })),
  )

  it.each(cases)('$name (단계 $stage): 누르면 감정이나 로그가 달라진다', async ({ lineup, input, value, stage }) => {
    const setup = setupOf(withEmotionsAt(lineup, value))
    const [pressed, untouched] = [await open(setup), await open(setup)]
    // 첫 감정 틱에서 단계가 정해진 뒤에 누른다
    run(pressed, 1)
    run(untouched, 1)
    const stages = pressed.view().actors.flatMap((actor) => actor.emotions.map((emotion) => emotion.stage))
    expect(stages).toContain(stage)
    pressed.step([input])
    untouched.step([])
    expect(visibleState(pressed)).not.toEqual(visibleState(untouched))
  })
})

it('부추길 상대가 무대에 없어도 로그 줄이 남는다', async () => {
  // MC가 없는 무대의 모: "MC한테 가 보세요"는 갈 곳도 부추길 사람도 없다
  const performers = LINEUP.performers.filter((performer) => !performer.tags.includes('host'))
  const bench = LINEUP.performers.filter((performer) => performer.tags.includes('host'))
  const quietShow = {
    ...TALK_SHOW,
    corners: TALK_SHOW.corners.map((corner) => ({ ...corner, start: { by: 'audience' as const, emits: [] } })),
  }
  const [first, second, third] = quietShow.corners
  const broadcast = await open({
    ...setupOf({ ...LINEUP, performers, bench }),
    show: { ...quietShow, corners: [first, second, third] },
  })
  run(broadcast, 1)
  broadcast.step([{ type: 'direct', actorId: 'mo', directiveId: 'approachHost' }])
  expect(broadcast.logLines().map(({ text }) => text)).toContain('PD의 신호에 모가 머뭇거리다 만다')
})

describe('지시 한 번으로 방송이 중단되지 않는다', () => {
  /** 지시가 부른 연쇄가 다 드러나는 시간 */
  const AFTERMATH_SECONDS = 20

  it.each([...PERFORMER_CONTROLS, ...STAFF_CONTROLS])('$name', async ({ lineup, input }) => {
    const broadcast = await open(setupOf(lineup))
    run(broadcast, 1)
    broadcast.step([input])
    run(broadcast, AFTERMATH_SECONDS)
    expect(broadcast.view().haltedBy).toBeNull()
    expect(broadcast.phase).toBe('live')
  })
})

describe('2단계로 쌓인 감정을 수습할 수 있다', () => {
  const PATIENT_TAG = 'patient'

  /** 환자(holder)의 감정을 지시로 부추기기만 하는 출연자 */
  function poker(emotion: EmotionId): PerformerDef {
    return {
      id: 'poker',
      name: '부추기는 사람',
      shortName: '부추기는 사람',
      color: fixtureColor('poker'),
      role: '시험',
      tendency: '부추긴다',
      presence: 1,
      tolerance: 'max',
      weight: 'normal',
      tags: [],
      reactions: [],
      misfire: 'never',
      directives: [
        {
          id: 'poke',
          label: '부추기세요',
          expect: '부추긴다',
          effect: { kind: 'goad', target: { tag: PATIENT_TAG }, emotion, action: { pose: 'idle', emits: [] } },
        },
      ],
    }
  }

  /** holder의 감정을 2단계까지 쌓은 방송 */
  async function piledUp(holder: PerformerDef, emotion: EmotionId): Promise<Broadcast> {
    const patient = { ...holder, tags: [...holder.tags, PATIENT_TAG] }
    const host = LINEUP.performers.find((performer) => performer.tags.includes('host'))
    if (host === undefined) throw new Error('MC가 없습니다')
    const performers = holder.id === host.id ? [patient, poker(emotion)] : [host, patient, poker(emotion)]
    // 무대에 없는 출연자는 대기석에 둔다(반응과 지시가 가리키는 태그가 모두 있어야 한다)
    const bench = [...LINEUP.performers, ...LINEUP.bench].filter(({ id }) => performers.every((other) => other.id !== id))
    const broadcast = await open(setupOf({ performers, bench, staff: [], equipment: [] }))
    broadcast.step(Array.from({ length: 7 }, () => ({ type: 'direct', actorId: 'poker', directiveId: 'poke' })))
    run(broadcast, 0.5)
    expect(stageOf(broadcast, holder.id, emotion)).toBe(2)
    return broadcast
  }

  function stageOf(broadcast: Broadcast, actorId: string, emotion: EmotionId): number | undefined {
    const actor = broadcast.view().actors.find(({ id }) => id === actorId)
    return actor?.emotions.find(({ id }) => id === emotion)?.stage
  }

  const performers = [...LINEUP.performers, ...JUNE_ONLY]
  const soothing = performers.flatMap((performer) =>
    performer.directives.flatMap((directive: DirectiveDef) =>
      directive.effect.kind === 'soothe'
        ? [{ name: performer.shortName, performer, directiveId: directive.id, emotion: directive.effect.emotion }]
        : [],
    ),
  )

  it.each(soothing)('$name: 달래기 2회면 1단계 아래로 내려간다', async ({ performer, directiveId, emotion }) => {
    // 엇나감은 따로 정한 실수이므로 뺀다
    const broadcast = await piledUp({ ...performer, misfire: 'never' }, emotion)
    const soothe: BroadcastInput = { type: 'direct', actorId: performer.id, directiveId }
    broadcast.step([soothe, soothe])
    run(broadcast, 0.5)
    expect(stageOf(broadcast, performer.id, emotion)).toBe(0)
  })

  const everyEmotion = performers.flatMap((performer) =>
    (performer.mind?.emotions ?? []).map(({ id, name }) => ({ name: `${performer.shortName} ${name}`, performer, emotion: id })),
  )

  it.each(everyEmotion)('$name: 재정비 광고면 1단계 아래로 내려간다', async ({ performer, emotion }) => {
    const broadcast = await piledUp(performer, emotion)
    broadcast.step([{ type: 'ad', effects: ['reset', 'relief'] }])
    broadcast.resumeFromAd()
    run(broadcast, 0.5)
    expect(stageOf(broadcast, performer.id, emotion)).toBe(0)
  })
})

it('아무 지시나 섞어 누른 방송도 같은 시드와 입력이면 같은 결과다', async () => {
  const broadcast = await open(setupOf(LINEUP))
  const controls = [...performerControls(LINEUP, LINEUP.performers), ...STAFF_CONTROLS]
  let rng = createRng(7)
  while (broadcast.phase === 'live') {
    const [index, next] = nextInt(rng, 0, controls.length - 1)
    rng = next
    // 이탈한 출연자를 가리키는 지시는 화면에서 누를 수 없다
    broadcast.step(broadcast.dropInvalidQueuedInputs([controls[index].input]))
    run(broadcast, 5)
  }
  const replayed = await replay(setupOf(LINEUP), broadcast.inputLog(), broadcast.currentStep)
  expect(replayed).toEqual(broadcast.view())
})
