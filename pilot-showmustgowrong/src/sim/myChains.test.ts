import { describe, expect, it } from 'vitest'
import { MyChains } from './myChains'
import type { PhenomenonEvent } from './phenomena'

const SETTLE_STEPS = 10

function event(changes: Partial<PhenomenonEvent> & { id: number; sourceId: string }): PhenomenonEvent {
  return {
    kind: 'noise', intensity: 1, targetId: null, x: 0, y: 0, z: 0, step: 0,
    causeId: null, depth: 1, fromBurst: false, ...changes,
  }
}

/** mo의 지시로 연 연쇄와 mo의 첫 사건 */
function openWithMo() {
  const chains = new MyChains(SETTLE_STEPS)
  const chainId = chains.cue('mo', 0)
  const first = event({ id: 1, sourceId: 'mo', chainId })
  chains.record(first, null)
  return { chains, chainId, first }
}

function sources(chains: MyChains): string[] {
  return chains.current()?.links.map((link) => link.sourceId) ?? []
}

describe('MyChains', () => {
  it('지시한 적이 없으면 연쇄가 없다', () => {
    const chains = new MyChains(SETTLE_STEPS)
    expect(chains.current()).toBeNull()
    expect(chains.best()).toBeNull()
  })

  it('원인과 다른 쪽이 사건을 내면 번짐이 는다', () => {
    const { chains, chainId, first } = openWithMo()
    const second = event({ id: 2, sourceId: 'okafor', causeId: 1, chainId })
    chains.record(second, first)
    chains.record(event({ id: 3, sourceId: 'rex', causeId: 2, chainId }), second)
    expect(sources(chains)).toEqual(['mo', 'okafor', 'rex'])
    expect(chains.current()?.links.map((link) => link.fromId)).toEqual([null, 'mo', 'okafor'])
  })

  it('같은 원인에 같은 쪽이 낸 여러 사건은 사이에 다른 번짐이 있어도 한 번만 센다', () => {
    const { chains, chainId, first } = openWithMo()
    for (const [id, sourceId] of [[2, 'okafor'], [3, 'rex'], [4, 'okafor'], [5, 'rex']] as const) {
      chains.record(event({ id, sourceId, causeId: 1, chainId }), first)
    }
    expect(sources(chains)).toEqual(['mo', 'okafor', 'rex'])
  })

  it('기척은 세지 않는다', () => {
    const { chains, chainId, first } = openWithMo()
    chains.record(event({ id: 2, sourceId: 'rex', intensity: 0, causeId: 1, chainId }), first)
    expect(sources(chains)).toEqual(['mo'])
  })

  it('송출된 사건의 시청자를 더하고, 그 번짐만 송출된 것으로 표시한다', () => {
    const { chains, chainId, first } = openWithMo()
    const second = event({ id: 2, sourceId: 'okafor', causeId: 1, chainId })
    chains.record(second, first)
    chains.recordAired(second, 8)
    expect(chains.current()?.viewers).toBe(8)
    expect(chains.current()?.links.map((link) => link.onAir)).toEqual([false, true])
  })

  it('마지막 사건 뒤 정한 시간이 지나야 끝나고, 송출됐으면 성공이다', () => {
    const { chains, first } = openWithMo()
    chains.recordAired(first, 4)
    chains.settle(SETTLE_STEPS - 1)
    expect(chains.current()?.state).toBe('running')
    chains.settle(SETTLE_STEPS)
    expect(chains.current()?.state).toBe('scored')
  })

  it('하나도 송출되지 않았으면 화면 밖, 사건이 없으면 조용함이다', () => {
    const { chains } = openWithMo()
    chains.settle(SETTLE_STEPS)
    expect(chains.current()?.state).toBe('offAir')
    chains.cue('rex', 20)
    chains.settle(20 + SETTLE_STEPS)
    expect(chains.current()?.state).toBe('quiet')
  })

  it('싱겁게 끝났으면 피식이고, 그래도 누구에게 번지면 피식이 아니다', () => {
    const { chains, chainId, first } = openWithMo()
    chains.fizzle(chainId)
    chains.recordAired(first, 1)
    chains.settle(SETTLE_STEPS)
    expect(chains.current()?.state).toBe('fizzled')
    chains.record(event({ id: 2, sourceId: 'rex', causeId: 1, chainId, step: 12 }), first)
    expect(chains.current()?.state).toBe('running')
    chains.settle(12 + SETTLE_STEPS)
    expect(chains.current()?.state).toBe('scored')
  })

  it('번지던 연쇄에 이은 지시가 헛치고 더 번지지 않으면 피식이다', () => {
    const { chains, chainId, first } = openWithMo()
    chains.record(event({ id: 2, sourceId: 'okafor', causeId: 1, chainId }), first)
    chains.recordAired(first, 4)
    chains.cue('okafor', 5, chainId)
    chains.fizzle(chainId)
    chains.settle(5 + SETTLE_STEPS)
    expect(chains.current()?.state).toBe('fizzled')
    chains.cue('mo', 30, chainId)
    chains.settle(30 + SETTLE_STEPS)
    expect(chains.current()?.state).toBe('scored')
  })

  it('끝난 연쇄는 같은 사람의 사건으로는 다시 열리지 않는다', () => {
    const { chains, chainId, first } = openWithMo()
    chains.settle(SETTLE_STEPS)
    chains.record(event({ id: 2, sourceId: 'mo', causeId: 1, chainId, step: 12 }), first)
    expect(chains.current()?.state).toBe('offAir')
  })

  it('진행 중인 연쇄가 여럿이면 가장 최근에 연 것을, 모두 끝났으면 마지막에 끝난 것을 보인다', () => {
    const { chains, chainId, first } = openWithMo()
    const newer = chains.cue('rex', 1)
    expect(chains.current()?.id).toBe(newer)
    chains.record(event({ id: 2, sourceId: 'okafor', causeId: 1, chainId, step: 5 }), first)
    chains.settle(1 + SETTLE_STEPS)
    expect(chains.current()?.id).toBe(chainId)
    chains.settle(5 + SETTLE_STEPS)
    expect(chains.current()?.id).toBe(chainId)
  })

  it('있던 연쇄에 지시를 이으면 새로 열지 않고 지시 횟수와 대상을 바꾼다', () => {
    const { chains, chainId } = openWithMo()
    expect(chains.cue('rex', 3, chainId)).toBe(chainId)
    expect(chains.current()?.cue).toEqual({ count: 2, actorId: 'rex' })
  })

  it('지시를 이으면 앞 지시가 바꾼 감정은 지운다', () => {
    const { chains, chainId } = openWithMo()
    chains.setShift(chainId, { actorId: 'rex', emotion: 'boredom', from: 0, to: 20 })
    chains.cue('rex', 3, chainId)
    expect(chains.current()?.shift).toBeNull()
  })

  it('먼저 연 연쇄에 다시 지시하면 나중에 연 것이 진행 중이어도 방금 지시한 것을 보인다', () => {
    const { chains, chainId } = openWithMo()
    chains.cue('rex', 1)
    chains.cue('mo', 2, chainId)
    expect(chains.current()?.id).toBe(chainId)
  })

  it('부추긴 사람과 감정을 기억한다', () => {
    const { chains, chainId } = openWithMo()
    chains.rememberGoad(chainId, 'okafor', 'irritation')
    expect(chains.goadedBy('okafor', 'irritation')).toBe(chainId)
    expect(chains.goadedBy('okafor', 'boredom')).toBeUndefined()
  })

  it('부추긴 사람이 다른 사건 때문에 터져도 부추긴 쪽에서 번진 것으로 잇는다', () => {
    const { chains, chainId } = openWithMo()
    const foreign = event({ id: 2, sourceId: 'priya' })
    chains.record(event({ id: 3, sourceId: 'okafor', causeId: 2, chainId }), foreign)
    expect(chains.current()?.links.at(-1)).toMatchObject({ sourceId: 'okafor', fromId: 'mo' })
  })

  it('가장 큰 연쇄는 시청자가 많은 것이고, 번 것이 없으면 없다', () => {
    const { chains, first } = openWithMo()
    expect(chains.best()).toBeNull()
    chains.recordAired(first, 4)
    const second = chains.cue('rex', 20)
    const rexEvent = event({ id: 9, sourceId: 'rex', chainId: second })
    chains.record(rexEvent, null)
    chains.recordAired(rexEvent, 9)
    expect(chains.best()?.id).toBe(second)
  })
})
