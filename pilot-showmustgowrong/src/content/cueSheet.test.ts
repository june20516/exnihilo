import { describe, expect, it } from 'vitest'
import { DEFAULT_CUE_SHEET, stageShow } from './cueSheet'
import { TALK_SHOW, TALK_SHOW_TEMPLATE } from './talkShow'

describe('stageShow', () => {
  it('오프닝 뒤에 고른 코너를 순서대로 놓는다', () => {
    const show = stageShow(TALK_SHOW_TEMPLATE, ['armWrestling', 'guestTalk'])
    expect(show.corners.map((corner) => corner.id)).toEqual(['opening', 'armWrestling', 'guestTalk'])
  })

  it('기준 토크쇼는 기본 큐시트로 확정한 쇼다', () => {
    expect(TALK_SHOW).toEqual(stageShow(TALK_SHOW_TEMPLATE, DEFAULT_CUE_SHEET.corners))
  })

  it('후보에 없는 코너와 같은 코너 두 번은 throw한다', () => {
    expect(() => stageShow(TALK_SHOW_TEMPLATE, ['none', 'guestTalk'])).toThrow('none')
    expect(() => stageShow(TALK_SHOW_TEMPLATE, ['guestTalk', 'guestTalk'])).toThrow('guestTalk')
  })
})
