// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CUE_SHEET } from '@/content/cueSheet'
import { LINEUP } from '@/content/lineup'
import { STANDING_ORDERS } from '@/content/standingOrders'
import { TALK_SHOW_TEMPLATE } from '@/content/talkShow'
import { CueSheetScreen } from './CueSheetScreen'

afterEach(cleanup)

function show(notice: string | null = null) {
  const onStart = vi.fn()
  const onBack = vi.fn()
  render(
    <CueSheetScreen
      template={TALK_SHOW_TEMPLATE}
      orders={STANDING_ORDERS}
      performers={LINEUP.performers}
      initial={DEFAULT_CUE_SHEET}
      notice={notice}
      onStart={onStart}
      onBack={onBack}
    />,
  )
  return onStart
}
const click = (testId: string) => fireEvent.click(screen.getByTestId(testId))
const startButton = () => screen.getByTestId<HTMLButtonElement>('start-broadcast')

describe('CueSheetScreen', () => {
  it('기본 큐시트가 채워져 있고 바로 시작할 수 있다', () => {
    const onStart = show()
    expect(screen.getByTestId('cue-slot-1').textContent).toContain('게스트 토크')
    expect(screen.getByTestId('cue-slot-2').textContent).toContain('팔씨름 대결')
    click('start-broadcast')
    expect(onStart).toHaveBeenCalledWith(DEFAULT_CUE_SHEET)
  })

  it('코너를 하나 빼면 시작 버튼이 막힌다', () => {
    const onStart = show()
    click('cue-slot-1')
    expect(startButton().disabled).toBe(true)
    click('start-broadcast')
    expect(onStart).not.toHaveBeenCalled()
  })

  it('뺀 칸에 다른 코너를 넣고 카드를 바꿔 시작한다', () => {
    const onStart = show()
    click('corner-card-guestTalk')
    click('corner-card-improv')
    click('order-card-laughClose')
    click('start-broadcast')
    expect(onStart).toHaveBeenCalledWith({ corners: ['improv', 'armWrestling'], standingOrderId: 'laughClose' })
  })

  it('카드에 시작할 때, 코너 내내, 고른 순서 번호가 보인다', () => {
    show()
    const card = screen.getByTestId('corner-card-armWrestling')
    expect(card.textContent).toContain('모가 큰 소리로 도발한다')
    expect(card.textContent).toContain('흥분이 빨리 쌓인다')
    expect(card.dataset.order).toBe('3')
    expect(card.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('corner-card-expose').dataset.order).toBeUndefined()
  })

  it('두 칸이 차면 고르지 않은 코너는 누를 수 없다', () => {
    show()
    expect(screen.getByTestId<HTMLButtonElement>('corner-card-expose').disabled).toBe(true)
    click('cue-slot-2')
    expect(screen.getByTestId<HTMLButtonElement>('corner-card-expose').disabled).toBe(false)
  })

  it('오프닝 칸은 누를 수 없다', () => {
    show()
    const opening = screen.getByTestId('cue-slot-opening')
    expect(opening.tagName).not.toBe('BUTTON')
    expect(opening.textContent).toContain('오프닝')
  })

  it('안내가 있으면 보인다', () => {
    show('바뀐 조정값을 불러왔습니다')
    expect(screen.getByRole('status').textContent).toContain('바뀐 조정값을 불러왔습니다')
  })
})
