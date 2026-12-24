// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import { HelpDialog } from './HelpDialog'
import { DIRECTIVE_KEYS, hotkeyPersonIds, PERSON_KEYS } from './hotkeys'
import { SWITCHER_KEYS } from './labels'

const SETUP = { show: TALK_SHOW, ...LINEUP, seed: 1 }

describe('도움말', () => {
  const onClose = vi.fn()
  const gameKey = vi.fn()

  beforeEach(() => {
    window.addEventListener('keydown', gameKey)
    render(<HelpDialog setup={SETUP} onClose={onClose} />)
  })

  afterEach(() => {
    window.removeEventListener('keydown', gameKey)
    cleanup()
    vi.clearAllMocks()
  })

  it('방송 중에 쓰는 단축키가 모두 적혀 있다', () => {
    const shown = Array.from(document.querySelectorAll('kbd'), (kbd) => kbd.textContent)
    const personKeys = PERSON_KEYS.slice(0, hotkeyPersonIds(SETUP).length)
    expect(shown).toEqual(
      expect.arrayContaining([...SWITCHER_KEYS, ...personKeys, ...DIRECTIVE_KEYS, 'Space', 'Esc', 'L', 'H', '`']),
    )
  })

  it('숫자 키마다 어느 카메라인지 적혀 있다', () => {
    const text = screen.getByTestId('help-cameras').textContent
    TALK_SHOW.cameras.forEach((camera, index) => expect(text).toContain(`${SWITCHER_KEYS[index]} ${camera.label}`))
  })

  it('Esc와 H로 닫고, 열려 있는 동안 누른 키는 게임으로 넘어가지 않는다', () => {
    fireEvent.keyDown(document.body, { key: '1', code: 'Digit1' })
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' })
    fireEvent.keyDown(document.body, { key: 'ㅗ', code: 'KeyH' })
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(gameKey).not.toHaveBeenCalled()
  })
})
