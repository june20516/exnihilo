import { useLayoutEffect, useRef, type RefObject } from 'react'
import { CHAIN_FLIGHT_REAL_SECONDS } from '@/content/balance'
import type { ChainShow } from '@/render/chainShow'
import { chainPath, chainTextSize, formatGain, shakeStyle } from './chainText'

const GOLD = '#FFD23F'
const GRAY = '#B6BECB'
/** 이름 줄은 단계·합계 줄의 이 비율 크기다 */
const PATH_SIZE_RATIO = 0.62
const LANDING_SCALE = 0.45

/**
 * 내가 일으킨 연쇄의 큰 글자(my-chain spec 3절). 크게 보이는 칸 위쪽에 뜨고 클릭을 막지 않는다.
 * key가 번짐마다 바뀌어 튀어나오는 움직임이 다시 시작된다.
 */
export function ChainBanner({ show }: { show: ChainShow }) {
  const lines = bannerLines(show)
  if (lines === null) return null
  const size = chainTextSize(show.links.length)
  return (
    <div
      data-testid="chain-banner"
      data-phase={show.phase}
      className="chain-shake pointer-events-none absolute inset-x-2 top-16 text-center font-black leading-tight"
      style={{ ...shakeStyle(show), color: lines.color }}
    >
      <div key={`${show.chainId}-${show.links.length}-${show.phase}`} className="chain-pop chain-outline break-keep">
        <div style={{ fontSize: size * PATH_SIZE_RATIO }}>{lines.top}</div>
        {lines.bottom !== null && <div style={{ fontSize: size }}>{lines.bottom}</div>}
      </div>
    </div>
  )
}

interface BannerLines {
  top: string
  bottom: string | null
  color: string
}

function bannerLines({ phase, links, viewers }: ChainShow): BannerLines | null {
  switch (phase) {
    case 'flying':
    case 'landed':
    case 'done':
      return null
    case 'fizzled':
      return { top: '피식…', bottom: null, color: GRAY }
    case 'offAir':
      return { top: '카메라가 딴 데를 보고 있었다', bottom: '화면 밖!', color: GRAY }
    case 'total':
      return { top: chainPath(links), bottom: totalText(links.length, viewers), color: GOLD }
    case 'spreading':
      if (links.length === 1) return { top: 'PD 큐!', bottom: links[0].name, color: GOLD }
      if (!links[links.length - 1].onAir) return { top: chainPath(links), bottom: '화면 밖!', color: GRAY }
      return { top: chainPath(links), bottom: totalText(links.length, viewers), color: GOLD }
  }
}

function totalText(linkCount: number, viewers: number): string {
  return linkCount === 1 ? formatGain(viewers) : `${linkCount}연쇄! ${formatGain(viewers)}`
}

function centerOf(element: HTMLElement): { x: number; y: number } {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

interface FlyingTotalProps {
  show: ChainShow
  /** 떠나는 칸(크게 보이는 칸) */
  fromRef: RefObject<HTMLElement | null>
  /** 꽂히는 곳(시청자 수) */
  toRef: RefObject<HTMLElement | null>
}

/** 합계가 큰 글자 자리에서 시청자 수까지 날아간다. 자리는 매 프레임 두 요소에서 잰다. */
export function FlyingTotal({ show, fromRef, toRef }: FlyingTotalProps) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null || fromRef.current === null || toRef.current === null) return
    const progress = Math.min(1, show.phaseAge / CHAIN_FLIGHT_REAL_SECONDS) ** 2
    const from = { x: centerOf(fromRef.current).x, y: fromRef.current.getBoundingClientRect().top + 100 }
    const to = centerOf(toRef.current)
    const x = from.x + (to.x - from.x) * progress
    const y = from.y + (to.y - from.y) * progress
    const scale = 1 + (LANDING_SCALE - 1) * progress
    element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`
  })
  return (
    <div
      ref={ref}
      data-testid="chain-flying"
      className="chain-outline pointer-events-none fixed left-0 top-0 z-30 whitespace-nowrap font-black"
      style={{ color: GOLD, fontSize: chainTextSize(show.links.length) }}
    >
      {formatGain(show.viewers)}
    </div>
  )
}
