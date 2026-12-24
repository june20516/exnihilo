// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LINEUP, STAFF } from '@/content/lineup'
import { PEOPLE } from '@/content/people'
import { takeSeat } from '@/content/seats'
import { SEATS } from '@/content/types'
import { CANDIDATE_COUNT } from './casting'
import { DIRECTIVE_KEYS, HELP_KEYS, keyIndex, PERSON_KEYS, useHotkeys } from './hotkeys'
import { SWITCHER_KEYS } from './labels'

function Probe({ onPress }: { onPress(index: number): void }) {
  useHotkeys(DIRECTIVE_KEYS, onPress)
  return <input aria-label="입력 칸" />
}

afterEach(cleanup)

describe('단축키', () => {
  it('사람·지시·도움말 키는 서로, 그리고 카메라·배치 키와 겹치지 않는다', () => {
    const keys = [...PERSON_KEYS, ...DIRECTIVE_KEYS, ...SWITCHER_KEYS, ...HELP_KEYS, 'L']
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('방송에 나올 수 있는 모든 사람과 모든 지시에 키가 있다', () => {
    expect(PERSON_KEYS.length).toBeGreaterThanOrEqual(CANDIDATE_COUNT + STAFF.length)
    const everyone = [...LINEUP.staff, ...PEOPLE.flatMap((person) => SEATS.map((seat) => takeSeat(person, seat)))]
    for (const { id, directives } of everyone) {
      expect(directives.length, id).toBeLessThanOrEqual(DIRECTIVE_KEYS.length)
    }
  })

  it('한글 자판이어도 키 자리로 알아듣는다', () => {
    expect(keyIndex(new KeyboardEvent('keydown', { key: 'ㄴ', code: 'KeyS' }), DIRECTIVE_KEYS)).toBe(1)
    expect(keyIndex(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ' }), DIRECTIVE_KEYS)).toBeNull()
  })

  it('누른 키의 차례를 알리고, 꾹 누르기·조합 키·입력 칸은 무시한다', () => {
    const onPress = vi.fn()
    const { getByLabelText } = render(<Probe onPress={onPress} />)
    fireEvent.keyDown(window, { code: 'KeyD' })
    expect(onPress.mock.calls).toEqual([[2]])
    fireEvent.keyDown(window, { code: 'KeyD', repeat: true })
    fireEvent.keyDown(window, { code: 'KeyD', ctrlKey: true })
    fireEvent.keyDown(getByLabelText('입력 칸'), { code: 'KeyD' })
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
