import { fillScriptText } from '@/script/scriptText'
import { seatOf } from './seats'
import type { CornerDef, PerformerDef, SeatOpener } from './types'

/** 코너를 여는 출연자. 관객이 열거나 그 자리에 사람이 없으면 undefined */
export function openerOf({ start }: CornerDef, performers: readonly PerformerDef[]): PerformerDef | undefined {
  return start.by === 'performer' ? performers.find(({ tags }) => tags.includes(start.tag)) : undefined
}

/** 그 사람이 맡은 자리의 코너를 자기 방식으로 여는 행동. 없으면 자리의 기본 행동을 쓴다 */
export function ownOpener(performer: PerformerDef, cornerTag: string): SeatOpener | undefined {
  const seat = seatOf(performer)
  return seat === cornerTag ? performer.openers?.[seat] : undefined
}

/** 코너가 어떻게 시작하는지 한 줄. 앉힌 사람의 이름이 들어간다 */
export function startSummaryOf(corner: CornerDef, performers: readonly PerformerDef[]): string {
  const { start, startSummary } = corner
  const opener = openerOf(corner, performers)
  const own = opener !== undefined && start.by === 'performer' ? ownOpener(opener, start.tag) : undefined
  const summary = own?.summary ?? startSummary
  const nameOfSeat = (seat: string) => performers.find(({ tags }) => tags.includes(seat))?.shortName ?? null
  return fillScriptText(summary, nameOfSeat) ?? summary
}
