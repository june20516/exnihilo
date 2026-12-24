import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import type { PerformerDef } from '@/content/types'
import type { Reason } from '@/sim/emotion'
import type { ActorView, StaffView } from '@/sim/engineTypes'
import type { EmotionView } from '@/sim/life'
import { interventionTargets } from './interventionTargets'

const PERFORMERS = new Map<string, PerformerDef>(
  [...LINEUP.performers, ...LINEUP.bench].map((performer) => [performer.id, performer]),
)

const nameOf = (id: string): string => PERFORMERS.get(id)?.shortName ?? id

function actor(id: string, overrides: Partial<ActorView> = {}): ActorView {
  return {
    id,
    name: id,
    x: 0,
    y: 0,
    z: 0,
    up: { x: 0, y: 1, z: 0 },
    pose: 'idle',
    onAir: false,
    seat: null,
    walkedOut: false,
    departed: false,
    directivesLeft: 3,
    mood: null,
    emotions: [],
    misfireChance: 0,
    takeover: null,
    habit: null,
    ...overrides,
  }
}

function staffView(overrides: Partial<StaffView> = {}): StaffView {
  return {
    id: 'cameraOperator',
    name: '겁쟁이 카메라 감독',
    cameraId: 'close',
    mode: 'normal',
    recoveryProgress: 1,
    misfireChance: 0,
    x: 0,
    y: 0,
    z: 0,
    ...overrides,
  }
}

describe('interventionTargets', () => {
  it('무대의 출연자와 스태프를 지시와 함께 돌려준다', () => {
    const options = interventionTargets(
      { actors: [actor('rex')], staff: [staffView()] },
      PERFORMERS,
      LINEUP.staff,
      TALK_SHOW.cameras,
      nameOf,
    )
    expect(options.map((option) => option.target)).toEqual([
      { kind: 'performer', id: 'rex' },
      { kind: 'staff', id: 'cameraOperator' },
    ])
    expect(options[0].directives[0].input).toEqual({
      type: 'direct',
      actorId: 'rex',
      directiveId: 'stepUp',
    })
    expect(options[0].toleranceLeft).toBe(3)
    expect(options[1].directives[0].input.type).toBe('directStaff')
    expect(options[1].toleranceLeft).toBeNull()
  })

  it('출연자 카드 정보는 콘텐츠와 view에서 채운다', () => {
    const [rex] = interventionTargets(
      { actors: [actor('rex', { misfireChance: 0.3, directivesLeft: 4 })], staff: [] },
      PERFORMERS,
      [],
      TALK_SHOW.cameras,
      nameOf,
    )
    const def = PERFORMERS.get('rex')
    expect(rex.role).toBe(def?.role)
    expect(rex.tendency).toBe(def?.tendency)
    expect(rex.presence).toBe(def?.presence)
    expect(rex.weight).toBe(def?.weight)
    expect(rex.toleranceLeft).toBe(4)
    expect(rex.misfireChance).toBe(0.3)
    expect(rex.directives.map((directive) => directive.expect)).toEqual(
      def?.directives.map((directive) => directive.expect),
    )
  })

  it('스태프 카드는 콘텐츠의 역할·성향·예상 결과, 담당 카메라, view의 엇나감 확률을 쓴다', () => {
    const [operator] = interventionTargets(
      { actors: [], staff: [staffView({ misfireChance: 0.15 })] },
      PERFORMERS,
      LINEUP.staff,
      TALK_SHOW.cameras,
      nameOf,
    )
    const def = LINEUP.staff[0]
    expect(operator.role).toBe(def.role)
    expect(operator.tendency).toBe(def.tendency)
    expect(operator.directives.map((directive) => directive.expect)).toEqual(
      def.directives.map((directive) => directive.expect),
    )
    expect(operator.cameraLabel).toBe('카메라 2 클로즈업')
    expect(operator.misfireChance).toBe(0.15)
    expect(operator.directives.every((directive) => directive.cost === '스태프 피로 +1')).toBe(true)
    expect(operator.directives.every((directive) => directive.forecast === null)).toBe(true)
  })

  it('출연자 카드에는 담당 카메라가 없다', () => {
    const [rex] = interventionTargets(
      { actors: [actor('rex')], staff: [] },
      PERFORMERS,
      [],
      TALK_SHOW.cameras,
      nameOf,
    )
    expect(rex.cameraLabel).toBeNull()
  })

  it('이탈했거나 출구로 걸어가는 출연자는 목록에 없다', () => {
    const options = interventionTargets(
      {
        actors: [
          actor('rex', { walkedOut: true }),
          actor('priya', { walkedOut: true, departed: true }),
          actor('mo'),
        ],
        staff: [],
      },
      PERFORMERS,
      [],
      TALK_SHOW.cameras,
      nameOf,
    )
    expect(options.map((option) => option.target.id)).toEqual(['mo'])
  })

  describe('지금 누르면 어떻게 될지', () => {
    const emotion = (id: string, name: string, stage: EmotionView['stage'], reasons: Reason[] = []): EmotionView => ({
      id,
      name,
      value: [20, 60, 90][stage],
      stage,
      rise: [50, 80],
      reasons,
    })
    const targetsOf = (actors: ActorView[]) =>
      interventionTargets({ actors, staff: [] }, PERFORMERS, [], TALK_SHOW.cameras, nameOf)
    const directiveOf = (actors: ActorView[], actorId: string, directiveId: string) => {
      const found = targetsOf(actors)
        .find((option) => option.target.id === actorId)
        ?.directives.find((directive) => directive.id === directiveId)
      if (found === undefined) throw new Error(`지시가 없습니다: ${actorId} ${directiveId}`)
      return found
    }

    it.each([
      [0, '싱겁게 끝남'],
      [1, '작은 터짐'],
      [2, '큰 터짐'],
    ] as const)('터뜨리기는 %d단계에서 "%s"이다', (stage, text) => {
      const okafor = actor('okafor', { emotions: [emotion('irritation', '짜증', stage)] })
      expect(directiveOf([okafor], 'okafor', 'rebut').forecast?.text).toBe(text)
    })

    it('마음이 없는 출연자의 터뜨리기는 싱겁게 끝난다', () => {
      expect(directiveOf([actor('okafor')], 'okafor', 'rebut').forecast?.text).toBe('싱겁게 끝남')
    })

    it('부추기기는 받을 사람과 감정을, 달래기는 자기 감정을 보인다', () => {
      const rex = actor('rex', { emotions: [emotion('attention', '주목 욕구', 0)] })
      const okafor = actor('okafor', { x: 3, emotions: [emotion('irritation', '짜증', 0)] })
      const actors = [rex, okafor]
      expect(directiveOf(actors, 'rex', 'pressGuest').forecast).toEqual({ text: '오카포 짜증 ▲', color: '#EF4444' })
      expect(directiveOf(actors, 'okafor', 'calmDown').forecast).toEqual({ text: '짜증 ▼', color: '#22C55E' })
    })

    it('부추길 상대는 태그가 맞는 가장 가까운 출연자다', () => {
      const mo = PERFORMERS.get('mo')
      if (mo === undefined) throw new Error('모가 없습니다')
      const performers = new Map(PERFORMERS).set('mo', { ...mo, tags: ['guest'] })
      const irritated = [emotion('irritation', '짜증', 0)]
      const actors = [
        actor('rex'),
        actor('priya', { x: 1, emotions: irritated }),
        actor('okafor', { x: 6, emotions: irritated }),
        actor('mo', { x: 2, emotions: irritated }),
      ]
      const [rex] = interventionTargets({ actors, staff: [] }, performers, [], TALK_SHOW.cameras, nameOf)
      const press = rex.directives.find((directive) => directive.id === 'pressGuest')
      expect(press?.forecast?.text).toBe('모 짜증 ▲')
    })

    it('부추길 상대가 없거나 이탈했거나 그 감정이 없으면 받아 줄 사람이 없다', () => {
      const text = (others: ActorView[]) => directiveOf([actor('rex'), ...others], 'rex', 'pressGuest').forecast?.text
      const irritated = [emotion('irritation', '짜증', 0)]
      expect(text([])).toBe('받아 줄 사람이 없음')
      expect(text([actor('okafor', { walkedOut: true, emotions: irritated })])).toBe('받아 줄 사람이 없음')
      expect(text([actor('okafor')])).toBe('받아 줄 사람이 없음')
    })

    it('대표 감정 줄에 가장 큰 이유를 붙이고, 이유가 없으면 감정만 보인다', () => {
      const mood = { emotion: 'irritation', name: '짜증', stage: 2, stageName: '폭발 직전', value: 90 } as const
      const reasons: Reason[] = [
        { emotion: 'irritation', amount: 10, source: { type: 'directive', label: '몰아붙이세요' } },
        {
          emotion: 'irritation',
          amount: 40,
          source: { type: 'situation', key: 'closeUp', label: { noun: '카메라', clause: '카메라가 계속 따라붙은' } },
        },
      ]
      const moodText = (emotions: EmotionView[]) => targetsOf([actor('okafor', { mood, emotions })])[0].moodText
      expect(moodText([emotion('irritation', '짜증', 2, reasons)])).toBe('짜증 · 폭발 직전 — 카메라 때문')
      expect(moodText([emotion('irritation', '짜증', 2)])).toBe('짜증 · 폭발 직전')
    })

    it('내성이 0이면 달래기만 이탈하지 않고, 비용은 누적 피로뿐이다', () => {
      const spent = actor('okafor', { directivesLeft: 0 })
      expect(directiveOf([spent], 'okafor', 'calmDown')).toMatchObject({ walksOut: false, cost: '누적 피로 +1' })
      expect(directiveOf([spent], 'okafor', 'rebut')).toMatchObject({ walksOut: true, cost: '내성 1 소모 · 누적 피로 +1' })
      const fresh = actor('okafor', { directivesLeft: 1 })
      expect(directiveOf([fresh], 'okafor', 'rebut').walksOut).toBe(false)
    })
  })

  it('색은 출연자만 갖고 스태프는 null이다', () => {
    const [rex, operator] = interventionTargets(
      { actors: [actor('rex')], staff: [staffView()] },
      PERFORMERS,
      LINEUP.staff,
      TALK_SHOW.cameras,
      nameOf,
    )
    expect(rex.color).toBe('#EF4444')
    expect(operator.color).toBeNull()
    expect(operator.emotions).toEqual([])
  })

  it('takeover가 있으면 takeoverText = "이 지시는 {text}에 이어집니다 · {올림 초}초", 없으면 null', () => {
    const [plain, taken] = interventionTargets(
      {
        actors: [
          actor('rex'),
          actor('priya', { takeover: { eventId: 1, text: '렉스의 도발', remainingBodySeconds: 2.2 } }),
        ],
        staff: [],
      },
      PERFORMERS,
      [],
      TALK_SHOW.cameras,
      nameOf,
    )
    expect(plain.takeoverText).toBeNull()
    expect(taken.takeoverText).toBe('이 지시는 렉스의 도발에 이어집니다 · 3초')
  })
})
