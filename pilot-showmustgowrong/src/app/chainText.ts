import type { CSSProperties } from 'react'
import { CHAIN_GROWTH_PER_HOP, CHAIN_SHAKE_PX, CHAIN_TEXT_PX } from '@/content/balance'
import type { ChainShow } from '@/render/chainShow'

/** 경로에 보이는 이름 수. 더 길면 앞을 줄인다 */
const MAX_NAMES = 4
const MAX_GROWTH = 2
/** 이 수(천 명)부터 만 단위로 쓴다 */
const TEN_THOUSAND = 10
const SHAKE_SECONDS = 0.3
/** 흔들림이 1초에 도는 각도(라디안) */
const SHAKE_SPEED = 70

/** "모 → 오카포 → 렉스" */
export function chainPath(links: readonly { name: string }[]): string {
  const names = links.slice(-MAX_NAMES).map((link) => link.name)
  return [...(links.length > MAX_NAMES ? ['…'] : []), ...names].join(' → ')
}

/** 늘어난 시청자(천 명 단위)를 "+3.2만 명"이나 "+8,000명"으로 쓴다 */
export function formatGain(thousands: number): string {
  if (thousands >= TEN_THOUSAND) return `+${(thousands / TEN_THOUSAND).toFixed(1)}만 명`
  return `+${Math.round(thousands * 1000).toLocaleString('ko-KR')}명`
}

/** 번짐 수에 따라 커지는 배율(처음 1, 최대 MAX_GROWTH) */
function growth(linkCount: number): number {
  return Math.min(MAX_GROWTH, 1 + CHAIN_GROWTH_PER_HOP * (linkCount - 1))
}

export function chainTextSize(linkCount: number): number {
  return CHAIN_TEXT_PX * growth(linkCount)
}

/** 방금 번졌을 때 화면이 흔들리는 만큼(px). 번짐이 많을수록 크고 금방 잦아든다 */
export function chainShake({ links }: ChainShow): { x: number; y: number } {
  const { age } = links[links.length - 1]
  if (links.length === 1 || age >= SHAKE_SECONDS) return { x: 0, y: 0 }
  const strength = CHAIN_SHAKE_PX * growth(links.length) * (1 - age / SHAKE_SECONDS)
  return { x: Math.sin(age * SHAKE_SPEED) * strength, y: Math.cos(age * SHAKE_SPEED) * strength * 0.5 }
}

/** 흔들림을 CSS 변수로 넘긴다. 움직임 줄이기 설정이면 index.css가 무시한다 */
export function shakeStyle(show: ChainShow | null): CSSProperties {
  const { x, y } = show === null ? { x: 0, y: 0 } : chainShake(show)
  return { '--shake-x': `${x}px`, '--shake-y': `${y}px` } as CSSProperties
}
