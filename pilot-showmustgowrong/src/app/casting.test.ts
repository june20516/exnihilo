import { describe, expect, it } from 'vitest'
import { benchOf, drawCasting, placeAt, seatedAll, toggleSeated, type Casting } from './casting'

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']
const EMPTY: Casting = {
  candidates: ['a', 'b', 'c', 'd', 'e', 'f'],
  seats: { host: null, panel: null, guest: null, challenger: null },
}
const FULL: Casting = { ...EMPTY, seats: { host: 'a', panel: 'b', guest: 'c', challenger: 'd' } }

describe('후보 뽑기', () => {
  it('서로 다른 6명을 뽑고 자리는 비어 있다. 같은 시드면 같은 후보다', () => {
    const drawn = drawCasting(IDS, 7)
    expect(new Set(drawn.candidates).size).toBe(6)
    expect(Object.values(drawn.seats)).toEqual([null, null, null, null])
    expect(drawCasting(IDS, 7)).toEqual(drawn)
    const draws = Array.from({ length: 10 }, (_, seed) => drawCasting(IDS, seed).candidates.join())
    expect(new Set(draws).size).toBeGreaterThan(1)
  })

  it('사람이 6명보다 적으면 모두 후보다', () => {
    expect([...drawCasting(['a', 'b', 'c', 'd', 'e'], 1).candidates].sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('누르기', () => {
  it('첫 빈자리에 앉고, 다시 누르면 빠진다', () => {
    const one = toggleSeated(EMPTY, 'c')
    expect(one.seats.host).toBe('c')
    const two = toggleSeated(one, 'a')
    expect(two.seats.panel).toBe('a')
    const removed = toggleSeated(two, 'c')
    expect(removed.seats).toMatchObject({ host: null, panel: 'a' })
    expect(toggleSeated(removed, 'f').seats.host).toBe('f')
  })

  it('자리가 다 차면 새로 앉지 않는다', () => {
    expect(toggleSeated(FULL, 'e')).toEqual(FULL)
  })
})

describe('끌어 놓기', () => {
  it('빈자리로 옮기고, 앉은 둘은 맞바꾼다', () => {
    const moved = placeAt(toggleSeated(EMPTY, 'a'), 'a', 'guest')
    expect(moved.seats).toEqual({ host: null, panel: null, guest: 'a', challenger: null })
    expect(placeAt(FULL, 'a', 'challenger').seats).toEqual({ host: 'd', panel: 'b', guest: 'c', challenger: 'a' })
  })

  it('자리 없는 후보를 찬 자리에 놓으면 앉아 있던 사람이 빠진다', () => {
    const replaced = placeAt(FULL, 'e', 'host')
    expect(replaced.seats.host).toBe('e')
    expect(benchOf(replaced)).toEqual(['a', 'f'])
  })

  it('자기 자리에 놓거나 후보가 아닌 것을 놓으면 그대로다', () => {
    expect(placeAt(FULL, 'a', 'host')).toEqual(FULL)
    expect(placeAt(FULL, '아무 글', 'host')).toEqual(FULL)
  })
})

it('네 자리가 차야 섭외가 끝나고, 남은 후보는 카드 순서대로 대기한다', () => {
  expect(seatedAll(EMPTY)).toBeNull()
  expect(seatedAll(FULL)).toEqual({ host: 'a', panel: 'b', guest: 'c', challenger: 'd' })
  expect(benchOf(FULL)).toEqual(['e', 'f'])
})
