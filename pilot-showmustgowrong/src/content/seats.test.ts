import { describe, expect, it } from 'vitest'
import { castLineup, seatOf, takeSeat, waitOnBench } from './seats'
import { PEOPLE } from './people'

const person = (id: string) => {
  const found = PEOPLE.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(`없는 사람입니다: ${id}`)
  return found
}
const [REX, PRIYA, OKAFOR, MO, JUNE] = ['rex', 'priya', 'okafor', 'mo', 'june'].map(person)
const labels = (def: { directives: { label: string }[] }) => def.directives.map(({ label }) => label)

describe('자리에 앉히기', () => {
  it('자리의 이름, 태그, 지시가 붙고 개인 태그는 남는다', () => {
    const host = takeSeat(MO, 'host')
    expect(host.role).toBe('MC')
    expect(host.tags).toEqual(['athlete', 'host'])
    expect(labels(host)).toEqual(['힘 자랑 해 주세요', '게스트를 몰아붙이세요'])
    expect(seatOf(host)).toBe('host')
  })

  it('같은 사람도 자리가 다르면 자리 지시가 다르다', () => {
    expect(labels(takeSeat(REX, 'panel'))).toContain('MC 한 번 끊어 주세요')
    expect(labels(takeSeat(REX, 'guest'))).toContain('MC한테 가 보세요')
    expect(takeSeat(REX, 'challenger').role).toBe('도전자')
  })

  it('상대가 자기 자신이 되는 지시는 보이지 않는다', () => {
    expect(labels(takeSeat(JUNE, 'panel'))).not.toContain('카메라 앞으로 나오세요')
    expect(labels(takeSeat(JUNE, 'guest'))).toContain('카메라 앞으로 나오세요')
  })

  it('대기석 사람은 자리가 없고 자기 지시만 있다', () => {
    const waiting = waitOnBench(MO)
    expect(seatOf(waiting)).toBeNull()
    expect(labels(waiting)).toEqual(['힘 자랑 해 주세요'])
  })
})

describe('출연진 만들기', () => {
  it('자리 순서대로 무대에 서고 나머지는 대기한다', () => {
    const { performers, bench } = castLineup({ host: JUNE, panel: MO, guest: REX, challenger: PRIYA }, [OKAFOR])
    expect(performers.map(({ id }) => id)).toEqual(['june', 'mo', 'rex', 'priya'])
    expect(performers.map(seatOf)).toEqual(['host', 'panel', 'guest', 'challenger'])
    expect(bench.map(seatOf)).toEqual([null])
  })

  it('같은 사람이 두 자리에 있거나 자리와 대기석에 함께 있으면 거부한다', () => {
    expect(() => castLineup({ host: REX, panel: REX, guest: OKAFOR, challenger: MO }, [])).toThrow('두 번')
    expect(() => castLineup({ host: REX, panel: PRIYA, guest: OKAFOR, challenger: MO }, [REX])).toThrow('두 번')
  })
})
