/** 뽑은 후보와 앉힌 자리를 같은 탭 안에 남긴다 */
import { SEATS } from '@/content/types'
import { CANDIDATE_COUNT, drawCasting, type Casting } from './casting'
import { readJson, writeItem } from './tabStorage'

export const CASTING_STORAGE_KEY = 'exnihilo.showmustgowrong.casting'

const hasRepeated = (ids: readonly unknown[]) => new Set(ids).size !== ids.length

/** 지금 섭외할 수 있는 사람들로 된 후보와 자리인가 */
function isUsable(value: unknown, personIds: readonly string[]): value is Casting {
  if (typeof value !== 'object' || value === null) return false
  if (!('candidates' in value) || !('seats' in value)) return false
  const { candidates, seats } = value
  if (!Array.isArray(candidates) || typeof seats !== 'object' || seats === null) return false

  const expectedCount = Math.min(CANDIDATE_COUNT, personIds.length)
  if (candidates.length !== expectedCount || hasRepeated(candidates)) return false
  if (!candidates.every((id) => personIds.includes(id))) return false

  const seatEntries = new Map<string, unknown>(Object.entries(seats))
  if (!SEATS.every((seat) => seatEntries.has(seat)) || seatEntries.size !== SEATS.length) return false
  const seated = [...seatEntries.values()].filter((id) => id !== null)
  return seated.every((id) => candidates.includes(id)) && !hasRepeated(seated)
}

/** 저장된 섭외. 없거나 깨졌으면 null */
export function loadCasting(storage: Storage | null, personIds: readonly string[]): Casting | null {
  const value = readJson(storage, CASTING_STORAGE_KEY)
  return isUsable(value, personIds) ? value : null
}

export function saveCasting(storage: Storage | null, casting: Casting): void {
  writeItem(storage, CASTING_STORAGE_KEY, JSON.stringify(casting))
}

/** 남은 섭외를 잇고, 없으면 새로 뽑아 남긴다. 다시 불러와도 후보가 바뀌지 않는다 */
export function openCasting(storage: Storage | null, personIds: readonly string[], seed: number): Casting {
  const saved = loadCasting(storage, personIds)
  if (saved !== null) return saved
  const drawn = drawCasting(personIds, seed)
  saveCasting(storage, drawn)
  return drawn
}
