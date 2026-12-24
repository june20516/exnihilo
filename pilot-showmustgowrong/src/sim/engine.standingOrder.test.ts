import { afterEach, describe, expect, it } from 'vitest'
import { stageShow } from '@/content/cueSheet'
import { LINEUP } from '@/content/lineup'
import { STANDING_ORDERS } from '@/content/standingOrders'
import { TALK_SHOW, TALK_SHOW_TEMPLATE } from '@/content/talkShow'
import type { ActionDef, DirectiveDef, PerformerDef, ShowDef, StandingOrderDef } from '@/content/types'
import { fixtureColor } from '@/test-support/fixtureColor'
import { actionOnly } from '@/test-support/fixtureEffect'
import { Broadcast, replay, type BroadcastInput, type BroadcastSetup } from './engine'

const opened: Broadcast[] = []
afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})

function card(id: string): StandingOrderDef {
  const found = STANDING_ORDERS.find((order) => order.id === id)
  if (found === undefined) throw new Error(`없는 카드입니다: ${id}`)
  return found
}

const directive = (id: string, action: ActionDef): DirectiveDef => ({
  id,
  label: id,
  expect: '시험',
  effect: actionOnly(action),
})

const performer = (id: string, tag: string, directives: DirectiveDef[]): PerformerDef => ({
  id,
  name: id,
  shortName: id,
  color: fixtureColor(id),
  role: '시험',
  tendency: '시험',
  presence: 1,
  tolerance: 'low',
  weight: 'normal',
  tags: [tag],
  reactions: [],
  directives,
  misfire: 'never',
})

const REX = performer('rex', 'host', [
  directive('laugh', { pose: 'laugh', emits: [{ kind: 'laughter', intensity: 2, target: 'none' }] }),
])
const MO = performer('mo', 'guest', [directive('wait', { pose: 'idle', emits: [] })])

const [first, second, third] = TALK_SHOW.corners.map((corner) => ({
  ...corner,
  start: { by: 'audience' as const, emits: [] },
}))
const QUIET: ShowDef = { ...TALK_SHOW, corners: [first, second, third] }

const setup = (orderId: string | null, overrides: Partial<BroadcastSetup> = {}): BroadcastSetup => ({
  show: QUIET,
  performers: [REX, MO],
  bench: [],
  staff: LINEUP.staff,
  equipment: [],
  seed: 1,
  ...(orderId === null ? {} : { standingOrder: card(orderId) }),
  ...overrides,
})

async function open(value: BroadcastSetup): Promise<Broadcast> {
  const broadcast = await Broadcast.create(value)
  opened.push(broadcast)
  return broadcast
}

const LAUGH: BroadcastInput = { type: 'direct', actorId: 'rex', directiveId: 'laugh' }
const orderLines = (broadcast: Broadcast) =>
  broadcast.logLines().filter(({ text }) => text.startsWith('조건부 지시대로'))

describe('조건부 지시 발동', () => {
  it('넘어진 출연자를 클로즈업으로 송출하고 staff 줄을 하나 남긴다', async () => {
    // 세게 달려들게 해 부딪혀 넘어지게 한다
    const charge = directive('charge', {
      pose: 'angry',
      emits: [],
      move: { type: 'dash', toward: { tag: 'guest' }, speed: 12 },
    })
    const broadcast = await open(
      setup('fallClose', { performers: [performer('rex', 'host', [charge]), MO] }),
    )
    broadcast.step([{ type: 'direct', actorId: 'rex', directiveId: 'charge' }])
    for (let i = 0; i < 600 && !broadcast.view().standingOrder?.fired; i++) broadcast.step()

    const view = broadcast.view()
    expect(view.standingOrder).toEqual({ label: card('fallClose').label, fired: true })
    expect(view.onAirCameraId).toBe('close')
    const target = view.cameraTargets.close
    expect(view.actors.find(({ id }) => id === target)?.pose).toMatch(/fallen|flying/)
    expect(orderLines(broadcast)).toHaveLength(1)
    expect(orderLines(broadcast)[0]).toMatchObject({ kind: 'staff', depth: 1, eventId: null })
  })

  it('뛰어오르는 순간이 아니라 바닥에 넘어진 순간에 발동한다', async () => {
    const leap = directive('leap', { pose: 'angry', emits: [], move: { type: 'leap', toward: 'none', speed: 8 } })
    const broadcast = await open(setup('fallClose', { performers: [performer('rex', 'host', [leap]), MO] }))
    broadcast.step([{ type: 'direct', actorId: 'rex', directiveId: 'leap' }])
    const rex = () => broadcast.view().actors.find(({ id }) => id === 'rex')
    const startY = rex()?.y ?? 0
    let highest = startY
    for (let i = 0; i < 600 && !broadcast.view().standingOrder?.fired; i++) {
      broadcast.step()
      highest = Math.max(highest, rex()?.y ?? 0)
    }
    expect(broadcast.view().standingOrder?.fired).toBe(true)
    expect(highest).toBeGreaterThan(startY + 1)
    expect(rex()).toMatchObject({ pose: 'fallen' })
    expect(rex()?.y).toBeLessThan(startY + 0.5)
  })

  it('화를 내며 이탈하는 출연자도 "누가 크게 화내면"을 발동시킨다', async () => {
    const broadcast = await open(setup('angerWide'))
    broadcast.step([{ type: 'switch', cameraId: 'close' }])
    for (let i = 0; i < 10 && broadcast.view().actors.every((actor) => !actor.walkedOut); i++) {
      broadcast.step([{ type: 'direct', actorId: 'mo', directiveId: 'wait' }])
    }
    expect(broadcast.view().actors.find(({ id }) => id === 'mo')?.walkedOut).toBe(true)
    expect(broadcast.view()).toMatchObject({ onAirCameraId: 'wide', standingOrder: { fired: true } })
  })

  it('내성, 누적 피로, 스태프 피로, inputLog가 그대로다', async () => {
    const [withCard, without] = [await open(setup('laughClose')), await open(setup(null))]
    for (const broadcast of [withCard, without]) broadcast.step([LAUGH])
    const costs = (broadcast: Broadcast) => {
      const { actors, staff, fatigue } = broadcast.view()
      return {
        fatigue,
        tolerance: actors.map((actor) => actor.directivesLeft),
        misfire: staff.map((member) => member.misfireChance),
        inputs: broadcast.inputLog(),
      }
    }
    expect(withCard.view().standingOrder?.fired).toBe(true)
    expect(without.view().standingOrder).toBeNull()
    expect(costs(withCard)).toEqual(costs(without))
  })

  it('발동한 다음 스텝에 PD가 카메라를 바꾸면 그 카메라가 유지된다', async () => {
    const broadcast = await open(setup('laughClose'))
    broadcast.step([LAUGH])
    expect(broadcast.view()).toMatchObject({ onAirCameraId: 'close', cameraTargets: { close: 'rex' } })
    broadcast.step([{ type: 'switch', cameraId: 'wide' }])
    broadcast.step([LAUGH])
    for (let i = 0; i < 120; i++) broadcast.step()
    expect(broadcast.view().onAirCameraId).toBe('wide')
    expect(orderLines(broadcast)).toHaveLength(1)
  })

  it('같은 시드, 큐시트, 입력이면 사건과 로그가 같다', async () => {
    const real: BroadcastSetup = { show: TALK_SHOW, ...LINEUP, seed: 5, standingOrder: card('noiseAudience') }
    const broadcast = await open(real)
    while (broadcast.phase === 'live') broadcast.step()
    expect(await replay(real, broadcast.inputLog(), broadcast.currentStep)).toEqual(broadcast.view())
  })

  it('코너 시작 소음(강도 2)도 noiseAudience를 발동시킨다', async () => {
    const show = stageShow(TALK_SHOW_TEMPLATE, ['armWrestling', 'guestTalk'])
    const loud: ShowDef = { ...show, corners: [show.corners[1], show.corners[0], show.corners[2]] }
    const broadcast = await open(setup('noiseAudience', { show: loud, performers: [...LINEUP.performers] }))
    broadcast.step()
    expect(broadcast.view()).toMatchObject({ onAirCameraId: 'audienceCam', standingOrder: { fired: true } })
  })

  it('없는 카메라나 추적하지 못하는 카메라를 가리키는 카드는 방송 전에 막는다', async () => {
    const broken = (cameraId: string) =>
      Broadcast.create(setup(null, { standingOrder: { ...card('fallClose'), cameraId } }))
    await expect(broken('drone')).rejects.toThrow('조건부 지시 오류: 없는 카메라 drone (fallClose)')
    await expect(broken('wide')).rejects.toThrow('조건부 지시 오류: wide는 추적 카메라가 아님 (fallClose)')
  })
})
