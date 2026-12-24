import { seatOf, takeSeat } from '@/content/seats'
import type { PerformerDef } from '@/content/types'
import type { ActorView } from './engineTypes'

/** 방송 중에 빈 자리를 물려받은 사람을 그 자리의 출연자로 바꾼다. 바뀐 사람이 없으면 받은 목록 그대로다 */
export function withTakenSeats(
  performers: ReadonlyMap<string, PerformerDef>,
  actors: readonly Pick<ActorView, 'id' | 'seat'>[],
): ReadonlyMap<string, PerformerDef> {
  const seated = new Map(performers)
  for (const { id, seat } of actors) {
    const performer = performers.get(id)
    if (performer !== undefined && seat !== null && seatOf(performer) === null) seated.set(id, takeSeat(performer, seat))
  }
  const changed = [...seated].some(([id, performer]) => performers.get(id) !== performer)
  return changed ? seated : performers
}
