import { describe, expect, it } from 'vitest'
import { STEP_SECONDS } from '@/content/balance'
import { TALK_SHOW } from '@/content/talkShow'
import type { CornerDef, EventIntensity, PerformerDef, PhenomenonKind, ScriptLine, ShowDef } from '@/content/types'
import type { StepReport } from '@/sim/engineTypes'
import type { PhenomenonEvent } from '@/sim/phenomena'
import { fixtureColor } from '@/test-support/fixtureColor'
import { FIXTURE_HOST_LINES } from '@/test-support/fixtureHostLines'
import { ScriptRunner } from './scriptRunner'

const steps = (seconds: number) => Math.round(seconds / STEP_SECONDS)

const performer = (id: string, shortName: string, tag: string): PerformerDef => ({
  id,
  name: shortName,
  shortName,
  color: fixtureColor(id),
  role: '시험',
  tendency: '시험',
  presence: 1,
  tolerance: 'max',
  weight: 'normal',
  tags: [tag],
  reactions: [],
  directives: [],
  misfire: 'never',
})
const PERFORMERS = [
  performer('rex', '렉스', 'host'),
  performer('okafor', '오카포', 'guest'),
  performer('priya', '프리야', 'panel'),
]
const ALL = PERFORMERS.map(({ id }) => id)

const FIRST: ScriptLine[] = [
  { by: 'host', text: '첫 줄입니다' },
  { by: 'guest', text: '둘째 줄' },
  { by: 'panel', text: '{guest} 얘기' },
  { by: 'host', text: '넷째 줄' },
]
const SECOND: ScriptLine[] = [{ by: 'host', text: '새 코너 첫 줄' }]

function showWith(...scripts: ScriptLine[][][]): ShowDef {
  const [a, b, c] = TALK_SHOW.corners.map((corner, index): CornerDef => ({
    ...corner,
    scripts: scripts[index] ?? [SECOND],
  }))
  return { ...TALK_SHOW, corners: [a, b, c], hostLines: FIXTURE_HOST_LINES }
}

const report = (overrides: Partial<StepReport> = {}): StepReport => ({
  step: 0,
  phase: 'live',
  cornerIndex: 0,
  events: [],
  cornerEventIds: [],
  silenceLevel: 0,
  activeIds: ALL,
  ...overrides,
})

let nextId = 0
function incident(
  intensity: EventIntensity,
  kind: PhenomenonKind = 'noise',
  sourceId = 'okafor',
): PhenomenonEvent {
  nextId += 1
  return {
    id: nextId,
    kind,
    intensity,
    sourceId,
    targetId: null,
    x: 0,
    y: 0,
    z: 0,
    step: 0,
    causeId: null,
    depth: 1,
    fromBurst: false,
  }
}

function open(show = showWith([FIRST]), seed = 1) {
  const runner = new ScriptRunner({ show, performers: PERFORMERS, seed })
  /** 같은 보고를 seconds만큼 이어서 넣는다 */
  const wait = (seconds: number, overrides: Partial<StepReport> = {}) => {
    for (let i = 0; i < steps(seconds); i++) runner.advance(report(overrides))
  }
  const text = () => runner.caption()?.text ?? null
  runner.advance(report())
  return { runner, wait, text }
}

describe('대본 진행', () => {
  it('한 줄을 5초 보이고 다음 줄로 간다', () => {
    const { runner, wait, text } = open()
    expect(runner.caption()).toEqual({ kind: 'script', speakerId: 'rex', text: '첫 줄입니다' })
    for (let i = 1; i < 300; i++) runner.advance(report())
    expect(text()).toBe('첫 줄입니다')
    runner.advance(report())
    expect(text()).toBe('둘째 줄')
    wait(5)
    expect(runner.caption()).toEqual({ kind: 'script', speakerId: 'priya', text: '오카포 얘기' })
  })

  it('대본이 끝나면 자막이 null이다', () => {
    const { runner, wait } = open()
    wait(20)
    expect(runner.caption()).toBeNull()
  })

  it('말할 사람이나 문장 속 인물이 없으면 그 줄을 건너뛴다', () => {
    const { wait, text } = open()
    wait(5, { activeIds: ['rex', 'priya'] })
    expect(text()).toBe('넷째 줄')
  })

  it('코너가 바뀌면 수습 중이라도 새 코너 첫 줄로 간다', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(2)] }))
    wait(1)
    expect(runner.caption()?.kind).toBe('recover')
    runner.advance(report({ cornerIndex: 1 }))
    expect(text()).toBe('새 코너 첫 줄')
  })

  it('같은 시드면 같은 자막, 대본은 시드로 고른다', () => {
    const show = showWith([[{ by: 'host', text: '가' }], [{ by: 'host', text: '나' }]])
    const firstOf = (seed: number) => open(show, seed).text()
    const picks = Array.from({ length: 12 }, (_, seed) => firstOf(seed))
    expect(picks).toEqual(Array.from({ length: 12 }, (_, seed) => firstOf(seed)))
    expect(new Set(picks)).toEqual(new Set(['가', '나']))
  })
})

describe('사고와 수습', () => {
  it('강도 1 사고: 끊김 0.6초 → 수습 4초 → 끊긴 줄의 다음 줄', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(1)] }))
    expect(runner.caption()).toEqual({ kind: 'cut', speakerId: 'rex', text: '첫 줄—' })
    wait(0.6)
    expect(runner.caption()).toEqual({ kind: 'recover', speakerId: 'rex', text: '소음 수습' })
    wait(4)
    expect(text()).toBe('둘째 줄')
  })

  it('강도 2 사고: 수습 뒤 복귀 3초를 거친다', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(2, 'anger')] }))
    wait(0.6)
    expect(text()).toBe('분노 수습')
    wait(4)
    expect(runner.caption()).toEqual({ kind: 'resume', speakerId: 'rex', text: '복귀' })
    wait(3)
    expect(text()).toBe('둘째 줄')
  })

  it('여럿이면 가장 강한 사고, 같으면 먼저 난 사고를 수습한다', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(1), incident(2, 'laughter'), incident(2, 'impact')] }))
    wait(0.6)
    expect(text()).toBe('웃음 수습')
  })

  it('기척, 시선, 정적, 코너 시작 사건은 끊지 않는다', () => {
    const { runner, text } = open()
    const start = incident(2)
    const events = [incident(0), incident(2, 'gaze'), incident(3, 'silence'), start]
    runner.advance(report({ events, cornerEventIds: [start.id] }))
    expect(text()).toBe('첫 줄입니다')
  })

  it('끊긴 뒤 8초 안에는 강도 3만 다시 끊는다', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(1)] }))
    wait(5)
    runner.advance(report({ events: [incident(2)] }))
    expect(text()).toBe('둘째 줄')
    runner.advance(report({ events: [incident(3)] }))
    expect(runner.caption()?.kind).toBe('cut')
  })

  it('렉스가 낸 사고면 recoverSelf를 쓴다', () => {
    const { runner, wait, text } = open()
    runner.advance(report({ events: [incident(1, 'noise', 'rex')] }))
    wait(0.6)
    expect(text()).toBe('내 탓 수습')
  })

  it('보이던 대본 줄이 없으면 끊김 없이 바로 수습한다', () => {
    const { runner, wait, text } = open()
    wait(20)
    runner.advance(report({ events: [incident(1)] }))
    expect(text()).toBe('소음 수습')
    wait(4)
    expect(runner.caption()).toBeNull()
  })

  it('광고 보고 뒤 재개 보고에 같은 사건 id가 또 와도 한 번만 끊는다', () => {
    const { runner, wait, text } = open()
    const event = incident(1)
    runner.advance(report({ events: [event] }))
    for (let i = 0; i < 600; i++) runner.advance(report({ phase: 'adBreak', events: [event] }))
    expect(runner.caption()?.kind).toBe('cut')
    wait(8.1)
    runner.advance(report({ events: [event] }))
    expect(text()).toBe('둘째 줄')
  })
})

describe('버벅임과 진행자 이탈', () => {
  it('정적 1단계에서는 그대로, 2단계부터 버벅이고 6초마다 바뀐다', () => {
    const { runner, wait, text } = open()
    wait(1, { silenceLevel: 1 })
    expect(text()).toBe('첫 줄입니다')
    runner.advance(report({ silenceLevel: 2 }))
    expect(runner.caption()).toMatchObject({ kind: 'stall', speakerId: 'rex' })
    const first = text()
    wait(5.9, { silenceLevel: 2 })
    expect(text()).toBe(first)
    wait(0.2, { silenceLevel: 3 })
    expect(runner.caption()?.kind).toBe('stall')
    expect(text()).not.toBe(first)
  })

  it('정적이 이어지는 중에 수습이 끝나면 대본 줄을 버리지 않고 바로 버벅인다', () => {
    const { runner, wait, text } = open()
    const quiet = { silenceLevel: 2 } as const
    wait(1, quiet)
    const kinds = new Set<string>()
    runner.advance(report({ ...quiet, events: [incident(2)] }))
    for (let i = 0; i < steps(8); i++) {
      runner.advance(report(quiet))
      kinds.add(runner.caption()?.kind ?? 'none')
    }
    expect([...kinds]).toEqual(['recover', 'resume', 'stall'])
    runner.advance(report())
    expect(text()).toBe('둘째 줄')
  })

  it('정적 중에 새 코너가 시작되면 버벅이고, 풀리면 새 코너의 첫 줄부터 읽는다', () => {
    const { runner, wait, text } = open()
    wait(1, { silenceLevel: 2, cornerIndex: 1 })
    expect(runner.caption()?.kind).toBe('stall')
    runner.advance(report({ cornerIndex: 1 }))
    expect(text()).toBe('새 코너 첫 줄')
  })

  it('정적이 풀리면 멈춘 줄의 다음 줄로 돌아간다', () => {
    const { runner, wait, text } = open()
    wait(2, { silenceLevel: 2 })
    runner.advance(report())
    expect(text()).toBe('둘째 줄')
  })

  it('진행자가 이탈하면 진행자 줄, 수습, 버벅임이 모두 hostGone(system)이다', () => {
    const gone = { activeIds: ['okafor', 'priya'] }
    const system = { kind: 'system', speakerId: null, text: '(진행자 없음)' }
    const { runner, wait, text } = open()
    wait(5, gone)
    expect(text()).toBe('둘째 줄')
    wait(10, gone)
    expect(runner.caption()).toEqual(system)
    runner.advance(report({ ...gone, silenceLevel: 2 }))
    expect(runner.caption()).toEqual(system)
    runner.advance(report({ ...gone, events: [incident(1)] }))
    expect(runner.caption()).toEqual(system)
  })
})
