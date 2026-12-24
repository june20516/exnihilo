import type { CSSProperties } from 'react'
import { CORNER_TITLE_REAL_SECONDS } from '@/content/balance'

interface CornerTitleProps {
  label: string
  /** 방송에서 몇 번째 코너인가(1부터) */
  order: number
}

/**
 * 코너가 시작할 때 크게 보이는 칸을 가로지르는 제목 띠. 클릭을 막지 않고 저절로 사라진다.
 * 코너마다 key를 바꿔 다시 띄운다.
 */
export function CornerTitle({ label, order }: CornerTitleProps) {
  const duration = { '--corner-title-seconds': `${CORNER_TITLE_REAL_SECONDS}s` } as CSSProperties
  return (
    <section
      data-testid="corner-title"
      style={duration}
      className="corner-title pointer-events-none absolute inset-x-0 top-[42%] flex flex-col items-center border-y-4 border-slate-950 bg-amber-400 py-3 text-slate-950 shadow-[0_8px_0_#0009]"
    >
      <span className="rounded-full bg-slate-950 px-3 py-0.5 text-sm font-black text-amber-300">코너 {order}</span>
      <span className="text-6xl leading-tight font-black whitespace-nowrap">{label}</span>
    </section>
  )
}
