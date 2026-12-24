import { describe, expect, it } from 'vitest'
import { DEFAULT_CUE_SHEET, type CueSheet } from '@/content/cueSheet'
import { STANDING_ORDERS } from '@/content/standingOrders'
import { TALK_SHOW_TEMPLATE } from '@/content/talkShow'
import {
  CUE_SHEET_STORAGE_KEY,
  loadCueSheet,
  markTuningReloaded,
  saveCueSheet,
  takeTuningReloaded,
} from './cueSheetStorage'

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial))
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  }
}

const fail = (): never => {
  throw new Error('막힘')
}
const BLOCKED: Storage = { length: 0, clear: fail, getItem: fail, key: fail, removeItem: fail, setItem: fail }
const load = (storage: Storage | null) => loadCueSheet(storage, TALK_SHOW_TEMPLATE, STANDING_ORDERS)
const SHEET: CueSheet = { corners: ['improv', 'expose'], standingOrderId: 'angerWide' }

describe('큐시트 저장', () => {
  it('저장한 큐시트를 그대로 불러온다', () => {
    const storage = memoryStorage()
    saveCueSheet(storage, SHEET)
    expect(load(storage)).toEqual(SHEET)
  })

  it.each([
    ['값 없음', null],
    ['깨진 JSON', '{corners'],
    ['객체가 아님', 'null'],
    ['없는 코너', JSON.stringify({ ...SHEET, corners: ['improv', 'cooking'] })],
    ['오프닝을 고름', JSON.stringify({ ...SHEET, corners: ['opening', 'improv'] })],
    ['같은 코너 두 번', JSON.stringify({ ...SHEET, corners: ['improv', 'improv'] })],
    ['코너가 하나', JSON.stringify({ ...SHEET, corners: ['improv'] })],
    ['없는 카드', JSON.stringify({ ...SHEET, standingOrderId: 'nope' })],
  ])('%s이면 기본 큐시트다', (_name, stored) => {
    expect(load(memoryStorage(stored === null ? {} : { [CUE_SHEET_STORAGE_KEY]: stored }))).toEqual(DEFAULT_CUE_SHEET)
  })

  it('저장소가 없거나 throw해도 기본 큐시트이고, 저장도 throw하지 않는다', () => {
    for (const storage of [null, BLOCKED]) {
      expect(load(storage)).toEqual(DEFAULT_CUE_SHEET)
      expect(() => saveCueSheet(storage, SHEET)).not.toThrow()
      expect(() => markTuningReloaded(storage)).not.toThrow()
      expect(takeTuningReloaded(storage)).toBe(false)
    }
  })

  it('조정값을 불러왔다는 표시는 한 번만 읽힌다', () => {
    const storage = memoryStorage()
    expect(takeTuningReloaded(storage)).toBe(false)
    markTuningReloaded(storage)
    expect(takeTuningReloaded(storage)).toBe(true)
    expect(takeTuningReloaded(storage)).toBe(false)
  })
})
