// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LINEUP } from '@/content/lineup'
import type { Caption } from '@/script/scriptRunner'
import { CaptionBand } from './CaptionBand'

afterEach(cleanup)

const PERFORMERS = new Map(LINEUP.performers.map((performer) => [performer.id, performer]))
const show = (caption: Caption | null) => render(<CaptionBand caption={caption} performers={PERFORMERS} />)

describe('CaptionBand', () => {
  it.each([
    ['script', 'text-white'],
    ['cut', 'text-white'],
    ['recover', 'text-amber-300'],
    ['resume', 'text-amber-300'],
    ['stall', 'italic'],
  ] as const)('%s: 이름은 출연자 색, 글은 종류별 스타일로 보인다', (kind, className) => {
    show({ kind, speakerId: 'rex', text: '안녕하십니까' })
    const band = screen.getByTestId('caption')
    expect(band.dataset.kind).toBe(kind)
    expect(band.className).toContain('line-clamp-2')
    const name = screen.getByText('렉스')
    expect(name.style.color).not.toBe('')
    expect(screen.getByText('안녕하십니까').className).toContain(className)
  })

  it('시스템 문구는 이름 없이 회색이다', () => {
    show({ kind: 'system', speakerId: null, text: '(진행자가 자리를 비웠습니다)' })
    expect(screen.getByTestId('caption').textContent).toBe('(진행자가 자리를 비웠습니다)')
    expect(screen.getByText('(진행자가 자리를 비웠습니다)').className).toContain('text-slate-400')
  })

  it('caption이 null이면 아무것도 그리지 않는다', () => {
    const { container } = show(null)
    expect(container.childElementCount).toBe(0)
  })
})
