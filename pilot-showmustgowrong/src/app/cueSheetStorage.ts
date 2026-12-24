/** 짜 둔 큐시트를 같은 탭 안에 남긴다. 저장소를 쓸 수 없으면 조용히 넘기고 기본 큐시트로 연다. */
import { DEFAULT_CUE_SHEET, type CueSheet } from '@/content/cueSheet'
import type { ShowTemplate, StandingOrderDef } from '@/content/types'

export const CUE_SHEET_STORAGE_KEY = 'exnihilo.showmustgowrong.cuesheet'
const TUNING_RELOADED_KEY = 'exnihilo.showmustgowrong.tuning-reloaded'

/** 브라우저의 탭 저장소. 없거나 접근만 해도 예외를 던지면 null */
export function cueSheetStorage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function read(storage: Storage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(storage: Storage | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value)
  } catch {
    // 저장하지 못해도 이번 방송은 그대로 할 수 있다
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** 지금 콘텐츠로 방송할 수 있는 큐시트인가 */
function isPlayable(
  value: unknown,
  template: ShowTemplate,
  orders: readonly StandingOrderDef[],
): value is CueSheet {
  if (typeof value !== 'object' || value === null) return false
  if (!('corners' in value) || !('standingOrderId' in value)) return false
  const { corners, standingOrderId } = value
  return (
    Array.isArray(corners) &&
    corners.length === 2 &&
    corners[0] !== corners[1] &&
    corners.every((id) => template.cornerPool.some((corner) => corner.id === id)) &&
    orders.some((order) => order.id === standingOrderId)
  )
}

/** 저장된 큐시트. 없거나 깨졌으면 기본 큐시트 */
export function loadCueSheet(
  storage: Storage | null,
  template: ShowTemplate,
  orders: readonly StandingOrderDef[],
): CueSheet {
  const stored = read(storage, CUE_SHEET_STORAGE_KEY)
  const value = stored === null ? null : parseJson(stored)
  return isPlayable(value, template, orders) ? value : DEFAULT_CUE_SHEET
}

export function saveCueSheet(storage: Storage | null, sheet: CueSheet): void {
  write(storage, CUE_SHEET_STORAGE_KEY, JSON.stringify(sheet))
}

/** 방송 시작에서 조정값 때문에 페이지를 다시 불러온다는 표시를 남긴다 */
export function markTuningReloaded(storage: Storage | null): void {
  write(storage, TUNING_RELOADED_KEY, 'true')
}

/** 그 표시가 있었는지 돌려주고 지운다 */
export function takeTuningReloaded(storage: Storage | null): boolean {
  if (read(storage, TUNING_RELOADED_KEY) === null) return false
  storage?.removeItem(TUNING_RELOADED_KEY)
  return true
}
