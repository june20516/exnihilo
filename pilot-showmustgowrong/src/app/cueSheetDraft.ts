import type { CueSheet } from '@/content/cueSheet'

/** 준비 화면에서 고르는 중인 큐시트. 비운 칸은 null이다 */
export interface CueSheetDraft {
  corners: [string | null, string | null]
  standingOrderId: string | null
}

/** 고른 코너면 빼고, 아니면 앞쪽 빈칸에 넣는다. 빈칸이 없으면 그대로 둔다. */
export function toggleCorner(draft: CueSheetDraft, cornerId: string): CueSheetDraft {
  const [first, second] = draft.corners
  if (first === cornerId) return { ...draft, corners: [null, second] }
  if (second === cornerId) return { ...draft, corners: [first, null] }
  if (first === null) return { ...draft, corners: [cornerId, second] }
  if (second === null) return { ...draft, corners: [first, cornerId] }
  return draft
}

/** 모두 골랐으면 큐시트, 아니면 null */
export function completeCueSheet({ corners, standingOrderId }: CueSheetDraft): CueSheet | null {
  const [first, second] = corners
  if (first === null || second === null || standingOrderId === null) return null
  return { corners: [first, second], standingOrderId }
}
