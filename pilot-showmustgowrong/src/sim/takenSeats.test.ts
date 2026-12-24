import { describe, expect, it } from 'vitest'
import { LINEUP } from '@/content/lineup'
import { withTakenSeats } from './takenSeats'

const CAST = new Map([...LINEUP.performers, ...LINEUP.bench].map((performer) => [performer.id, performer]))

describe('withTakenSeats', () => {
  it('자리를 물려받은 사람의 역할과 지시가 바뀐다', () => {
    const june = withTakenSeats(CAST, [{ id: 'june', seat: 'host' }]).get('june')
    expect(june?.role).toBe('MC')
    expect(june?.directives.map(({ id }) => id)).toContain('pressGuest')
  })

  it('물려받은 사람이 없으면 받은 목록 그대로다', () => {
    expect(withTakenSeats(CAST, [{ id: 'rex', seat: 'host' }, { id: 'june', seat: null }])).toBe(CAST)
  })
})
