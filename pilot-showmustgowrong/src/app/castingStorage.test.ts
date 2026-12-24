import { describe, expect, it } from 'vitest'
import type { Casting } from './casting'
import { CASTING_STORAGE_KEY, loadCasting, openCasting, saveCasting } from './castingStorage'

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const CASTING: Casting = {
  candidates: ['a', 'b', 'c', 'd', 'e', 'f'],
  seats: { host: 'a', panel: null, guest: 'c', challenger: null },
}

function storageWith(value: string | null): Storage {
  const items = new Map(value === null ? [] : [[CASTING_STORAGE_KEY, value]])
  return {
    length: items.size,
    clear: () => items.clear(),
    key: () => null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, next) => void items.set(key, next),
    removeItem: (key) => void items.delete(key),
  }
}

describe('섭외 저장', () => {
  it('저장한 후보와 자리를 그대로 불러온다', () => {
    const storage = storageWith(null)
    saveCasting(storage, CASTING)
    expect(loadCasting(storage, IDS)).toEqual(CASTING)
  })

  it('처음 뽑은 후보도 남겨서 다시 열면 같은 사람들이다', () => {
    const storage = storageWith(null)
    const first = openCasting(storage, IDS, 1)
    expect(openCasting(storage, IDS, 2)).toEqual(first)
  })

  const { seats, candidates } = CASTING
  it.each([
    ['없는 값', null],
    ['깨진 JSON', '{'],
    ['다른 모양', '[]'],
    ['없는 사람', JSON.stringify({ seats, candidates: ['a', 'b', 'c', 'd', 'e', 'ghost'] })],
    ['겹친 후보', JSON.stringify({ seats, candidates: ['a', 'a', 'c', 'd', 'e', 'f'] })],
    ['모자란 후보', JSON.stringify({ seats, candidates: ['a', 'c'] })],
    ['두 자리에 앉은 사람', JSON.stringify({ candidates, seats: { ...seats, panel: 'a' } })],
    ['후보 밖의 사람', JSON.stringify({ candidates, seats: { ...seats, panel: 'g' } })],
    ['빠진 자리', JSON.stringify({ candidates, seats: { host: 'a' } })],
    ['글자가 아닌 자리', JSON.stringify({ candidates, seats: { ...seats, panel: 3 } })],
  ])('%s은 버린다', (_name, stored) => {
    expect(loadCasting(storageWith(stored), IDS)).toBeNull()
  })
})
