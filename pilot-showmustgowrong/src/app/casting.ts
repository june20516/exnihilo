/** 섭외 화면에서 고르는 중인 후보와 자리(섭외 spec 4절) */
import { SEATS, type Seat } from '@/content/types'
import { createRng, shuffle } from '@/kit/rng'

export interface Casting {
  /** 이번에 뽑힌 후보의 id. 카드 순서이자 대기석 투입 순서다 */
  candidates: string[]
  /** 자리마다 앉힌 후보. 비었으면 null */
  seats: Record<Seat, string | null>
}

/** 한 번에 뽑는 후보 수. 자리 넷에 대기 둘이다 */
export const CANDIDATE_COUNT = 6

const EMPTY_SEATS: Casting['seats'] = { host: null, panel: null, guest: null, challenger: null }

/** 후보를 무작위로 뽑는다. 자리는 모두 빈다 */
export function drawCasting(personIds: readonly string[], seed: number): Casting {
  const [shuffled] = shuffle(createRng(seed), personIds)
  return { candidates: shuffled.slice(0, CANDIDATE_COUNT), seats: EMPTY_SEATS }
}

export function seatTakenBy({ seats }: Casting, id: string): Seat | null {
  return SEATS.find((seat) => seats[seat] === id) ?? null
}

/** 앉아 있으면 빼고, 아니면 첫 빈자리에 앉힌다. 빈자리가 없으면 그대로 둔다 */
export function toggleSeated(casting: Casting, id: string): Casting {
  const current = seatTakenBy(casting, id)
  const target = current ?? SEATS.find((seat) => casting.seats[seat] === null)
  if (target === undefined) return casting
  return { ...casting, seats: { ...casting.seats, [target]: current === null ? id : null } }
}

/** 그 자리에 앉힌다. 이미 누가 있으면 옮긴 사람이 있던 자리로 보내고, 옮긴 사람이 자리가 없었으면 뺀다 */
export function placeAt(casting: Casting, id: string, seat: Seat): Casting {
  if (!casting.candidates.includes(id)) return casting
  const from = seatTakenBy(casting, id)
  const occupant = casting.seats[seat]
  const vacated = from === null ? {} : { [from]: occupant }
  return { ...casting, seats: { ...casting.seats, ...vacated, [seat]: id } }
}

/** 자리가 없는 후보. 투입되는 순서다 */
export function benchOf(casting: Casting): string[] {
  return casting.candidates.filter((id) => seatTakenBy(casting, id) === null)
}

/** 네 자리가 다 찼으면 자리마다 앉은 사람, 아니면 null */
export function seatedAll({ seats }: Casting): Record<Seat, string> | null {
  const { host, panel, guest, challenger } = seats
  if (host === null || panel === null || guest === null || challenger === null) return null
  return { host, panel, guest, challenger }
}
