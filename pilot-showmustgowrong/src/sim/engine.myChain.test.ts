import { afterEach, describe, expect, it } from 'vitest'
import { CHAIN_SETTLE_BODY_SECONDS, LIFE_TICK_BODY_SECONDS, STEP_SECONDS } from '@/content/balance'
import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import type { PerformerDef } from '@/content/types'
import { unshakenMind } from '@/test-support/fixtureMind'
import { Broadcast, replay, type BroadcastInput } from './engine'

const seconds = (value: number): number => Math.round(value / STEP_SECONDS)
const SETTLE_STEPS = seconds(CHAIN_SETTLE_BODY_SECONDS)

const PRESS_GUEST: BroadcastInput = { type: 'direct', actorId: 'rex', directiveId: 'pressGuest' }
const REX_STEP_UP: BroadcastInput = { type: 'direct', actorId: 'rex', directiveId: 'stepUp' }
const OKAFOR_REBUT: BroadcastInput = { type: 'direct', actorId: 'okafor', directiveId: 'rebut' }
const MO_APPROACH: BroadcastInput = { type: 'direct', actorId: 'mo', directiveId: 'approachHost' }

const opened: Broadcast[] = []

afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})

/** 반응과 저절로 나는 흔들림을 지워 지시가 한 일만 남긴 실제 라인업 */
function calmed(performer: PerformerDef): PerformerDef {
  return { ...performer, reactions: [], misfire: 'never', tolerance: 'max', mind: performer.mind && unshakenMind(performer.mind) }
}

async function openCalm(): Promise<Broadcast> {
  const broadcast = await Broadcast.create({
    show: TALK_SHOW,
    performers: LINEUP.performers.map(calmed),
    bench: LINEUP.bench.map(calmed),
    staff: LINEUP.staff.map((member) => ({ ...member, reactions: [] })),
    equipment: [],
    seed: 7,
  })
  opened.push(broadcast)
  return broadcast
}

async function openReal(seed: number): Promise<Broadcast> {
  const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, seed })
  opened.push(broadcast)
  return broadcast
}

function run(broadcast: Broadcast, steps: number): void {
  for (let i = 0; i < steps; i++) broadcast.step()
}

/** 오카포의 짜증을 1단계 위로 올린다. 단계는 감정 틱마다 바뀌므로 그만큼 더 돌린다 */
function goadOkafor(broadcast: Broadcast): void {
  for (let i = 0; i < 4; i++) broadcast.step([PRESS_GUEST])
  run(broadcast, seconds(LIFE_TICK_BODY_SECONDS))
}

describe('내가 일으킨 연쇄', () => {
  it('지시하지 않으면 사고가 나도 내 연쇄와 금색 줄이 없다', async () => {
    const broadcast = await openReal(1)
    run(broadcast, seconds(60))
    expect(broadcast.logLines().some((line) => line.kind === 'incident')).toBe(true)
    expect(broadcast.view().myChain).toBeNull()
    expect(broadcast.logLines().some((line) => line.mine)).toBe(false)
    expect(broadcast.summary().bestChain).toBeNull()
  })

  it('지시한 스텝에 바로 연쇄가 열리고 그 줄만 내 것이다', async () => {
    const broadcast = await openCalm()
    run(broadcast, 10)
    broadcast.step([REX_STEP_UP])
    expect(broadcast.view().myChain).toMatchObject({
      cue: { count: 1, actorId: 'rex' },
      state: 'running',
      links: [{ sourceId: 'rex', name: '렉스', fromId: null }],
    })
    const mine = broadcast.logLines().filter((line) => line.mine)
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((line) => line.step === 10)).toBe(true)
  })

  it('부추기면 상대의 감정이 얼마에서 얼마로 바뀌었는지 알린다', async () => {
    const broadcast = await openCalm()
    broadcast.step([PRESS_GUEST])
    const shift = broadcast.view().myChain?.shift
    expect(shift?.actorId).toBe('okafor')
    expect(shift?.emotion).toBe('irritation')
    expect(shift?.to).toBeGreaterThan(shift?.from ?? Infinity)
  })

  it('부추긴 사람을 터뜨리면 부추긴 연쇄로 잇는다', async () => {
    const broadcast = await openCalm()
    goadOkafor(broadcast)
    const goadedId = broadcast.view().myChain?.id
    broadcast.step([OKAFOR_REBUT])
    const chain = broadcast.view().myChain
    expect(chain?.id).toBe(goadedId)
    expect(chain?.links.map((link) => link.sourceId)).toEqual(['rex', 'okafor'])
    expect(chain?.links[1].fromId).toBe('rex')
    expect(chain?.cue.actorId).toBe('okafor')
  })

  it('부추겨 둔 사람이 연쇄가 끝난 뒤 저절로 터져도 부추긴 연쇄로 잇는다', async () => {
    const broadcast = await openCalm()
    goadOkafor(broadcast)
    const goadedId = broadcast.view().myChain?.id
    run(broadcast, SETTLE_STEPS)
    expect(broadcast.view().myChain?.state).not.toBe('running')
    while (broadcast.phase === 'live' && broadcast.burstRecords().length === 0) broadcast.step()
    expect(broadcast.burstRecords()[0]).toMatchObject({ actorId: 'okafor', directed: false })
    expect(broadcast.view().myChain).toMatchObject({ id: goadedId, state: 'running' })
    expect(broadcast.view().myChain?.links.at(-1)).toMatchObject({ sourceId: 'okafor', fromId: 'rex' })
  })

  it('쌓인 것이 없는 사람을 터뜨리면 피식하고 끝난다', async () => {
    const broadcast = await openCalm()
    broadcast.step([OKAFOR_REBUT])
    run(broadcast, SETTLE_STEPS)
    expect(broadcast.view().myChain?.state).toBe('fizzled')
  })

  it('헛친 터뜨리기는 이어받을 사고가 내 것이어도 앞 연쇄를 잇지 않는다', async () => {
    const broadcast = await openCalm()
    broadcast.step([REX_STEP_UP])
    broadcast.step([{ type: 'direct', actorId: 'okafor', directiveId: 'rebut' }])
    expect(broadcast.view().myChain?.links.map((link) => link.sourceId)).toEqual(['okafor'])
    run(broadcast, SETTLE_STEPS)
    expect(broadcast.view().myChain?.state).toBe('fizzled')
  })

  it('지시로 움직이다 부딪힌 충돌도 내 연쇄다', async () => {
    const broadcast = await openCalm()
    broadcast.step([MO_APPROACH])
    run(broadcast, seconds(3))
    const impacts = broadcast.events().filter((event) => event.kind === 'impact' && event.sourceId === 'mo')
    expect(impacts.length).toBeGreaterThan(0)
    expect(impacts.every((event) => event.chainId === 1)).toBe(true)
  })

  it('송출된 연쇄의 몫은 그 사이 늘어난 시청자 수와 같고 정산에 남는다', async () => {
    const broadcast = await openCalm()
    run(broadcast, 10)
    const before = broadcast.view().viewers
    broadcast.step([REX_STEP_UP])
    const after = broadcast.view()
    expect(after.viewers).toBeGreaterThan(before)
    expect(after.myChain?.viewers).toBeCloseTo(after.viewers - before)
    expect(broadcast.summary().bestChain?.viewers).toBeCloseTo(after.viewers - before)
  })

  it('광고 뒤에는 앞의 지시가 일으킨 움직임을 잇지 않는다', async () => {
    const broadcast = await openCalm()
    broadcast.step([MO_APPROACH])
    broadcast.step([{ type: 'ad', effects: ['relief'] }])
    broadcast.resumeFromAd()
    const adStep = broadcast.currentStep
    run(broadcast, seconds(3))
    const later = broadcast.events().filter((event) => event.step >= adStep)
    expect(later.some((event) => event.kind === 'impact')).toBe(true)
    expect(later.every((event) => event.chainId === undefined)).toBe(true)
  })

  it('실제 라인업에서 신이 오른 프리야를 터뜨리면 세 번 이상 번진다', async () => {
    const performers = LINEUP.performers.map((performer) =>
      performer.id === 'priya' && performer.mind
        ? { ...performer, mind: { ...performer.mind, baseline: { excitement: 60 } } }
        : performer,
    )
    const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, performers, seed: 1 })
    opened.push(broadcast)
    run(broadcast, seconds(2))
    broadcast.step([{ type: 'direct', actorId: 'priya', directiveId: 'laughBig' }])
    run(broadcast, seconds(3))
    expect(broadcast.view().myChain?.links.length).toBeGreaterThanOrEqual(3)
  })

  it('연쇄를 연 방송을 replay하면 연쇄까지 같은 결과다', async () => {
    const broadcast = await openReal(3)
    for (const input of [PRESS_GUEST, PRESS_GUEST, OKAFOR_REBUT]) {
      run(broadcast, seconds(3))
      broadcast.step([input])
    }
    run(broadcast, seconds(2))
    const setup = { show: TALK_SHOW, ...LINEUP, seed: 3 }
    expect(await replay(setup, broadcast.inputLog(), broadcast.currentStep)).toEqual(broadcast.view())
  })
})
