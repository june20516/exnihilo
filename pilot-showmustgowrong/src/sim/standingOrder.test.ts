import { describe, expect, it } from 'vitest'
import { STANDING_ORDERS } from '@/content/standingOrders'
import type { EventIntensity, PhenomenonKind } from '@/content/types'
import type { PhenomenonEvent } from './phenomena'
import { StandingOrderWatch } from './standingOrder'

const ACTIVE = ['rex', 'mo']

function watch(id: string): StandingOrderWatch {
  const def = STANDING_ORDERS.find((order) => order.id === id)
  if (def === undefined) throw new Error(`없는 카드입니다: ${id}`)
  return new StandingOrderWatch(def)
}

function event(kind: PhenomenonKind, intensity: EventIntensity, sourceId = 'mo'): PhenomenonEvent {
  return {
    id: 1,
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

const seen = (events: PhenomenonEvent[], falls: string[] = [], activeIds = ACTIVE) => ({
  events,
  falls,
  activeIds,
  performerIds: new Set(['rex', 'mo', 'priya']),
})

describe('조건부 지시 카드', () => {
  it.each([
    ['fallClose', seen([], ['mo']), 'mo'],
    ['noiseAudience', seen([event('noise', 2, 'light')]), null],
    ['angerWide', seen([event('anger', 2)]), null],
    ['laughClose', seen([event('laughter', 3)]), 'mo'],
    ['silenceAudience', seen([event('silence', 2, 'broadcast')]), null],
  ])('%s는 맞는 조건이면 발동한다', (id, input, targetId) => {
    const order = watch(id)
    expect(order.check(input)).toEqual({ targetId })
    expect(order.fired).toBe(true)
  })

  it.each([
    ['fallClose', seen([event('impact', 3)])],
    ['noiseAudience', seen([event('noise', 1), event('anger', 3)])],
    ['angerWide', seen([event('anger', 1)])],
    ['laughClose', seen([event('laughter', 1), event('laughter', 3, 'audience')])],
    ['silenceAudience', seen([event('silence', 1, 'broadcast')])],
  ])('%s는 문턱 아래거나 다른 일이면 발동하지 않는다', (id, input) => {
    const order = watch(id)
    expect(order.check(input)).toBeNull()
    expect(order.fired).toBe(false)
  })

  it('두 번째로 조건이 맞아도 다시 발동하지 않는다', () => {
    const order = watch('noiseAudience')
    order.check(seen([event('noise', 2)]))
    expect(order.check(seen([event('noise', 3)]))).toBeNull()
  })

  it('따라갈 출연자가 활동 중이 아니면 발동하지 않고 다음 조건을 기다린다', () => {
    const order = watch('fallClose')
    expect(order.check(seen([], ['priya']))).toBeNull()
    expect(order.check(seen([], ['priya', 'rex']))).toEqual({ targetId: 'rex' })
  })
})
