import { describe, expect, it } from 'vitest'
import { completeCueSheet, toggleCorner, type CueSheetDraft } from './cueSheetDraft'

const draft = (first: string | null, second: string | null): CueSheetDraft => ({
  corners: [first, second],
  standingOrderId: 'fallClose',
})

describe('toggleCorner', () => {
  it('앞쪽 빈칸부터 채운다', () => {
    expect(toggleCorner(draft(null, null), 'expose')).toEqual(draft('expose', null))
    expect(toggleCorner(draft(null, 'improv'), 'expose')).toEqual(draft('expose', 'improv'))
    expect(toggleCorner(draft('improv', null), 'expose')).toEqual(draft('improv', 'expose'))
  })

  it('이미 고른 코너는 그 칸에서 뺀다', () => {
    expect(toggleCorner(draft('improv', 'expose'), 'improv')).toEqual(draft(null, 'expose'))
  })

  it('두 칸이 찼으면 그대로다', () => {
    const full = draft('improv', 'expose')
    expect(toggleCorner(full, 'guestTalk')).toEqual(full)
  })
})

describe('completeCueSheet', () => {
  it('두 칸과 조건부 지시가 모두 차야 큐시트가 된다', () => {
    expect(completeCueSheet(draft('improv', 'expose'))).toEqual({
      corners: ['improv', 'expose'],
      standingOrderId: 'fallClose',
    })
    expect(completeCueSheet(draft(null, 'expose'))).toBeNull()
    expect(completeCueSheet({ ...draft('improv', 'expose'), standingOrderId: null })).toBeNull()
  })
})
