import { afterEach, describe, expect, it } from 'vitest'
import { EQUIPMENT, STAFF } from '@/content/lineup'
import { PEOPLE } from '@/content/people'
import { castLineup } from '@/content/seats'
import { TALK_SHOW } from '@/content/talkShow'
import type { PersonDef, Seat } from '@/content/types'
import { Broadcast } from './engine'

const person = (id: string): PersonDef => {
  const found = PEOPLE.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(`없는 사람입니다: ${id}`)
  return found
}
/** 감정과 자기 지시, 반응을 빼 자리만 본다 */
const calm = (id: string): PersonDef => ({
  ...person(id),
  mind: undefined,
  reactions: [],
  directives: [],
  tolerance: 'low',
})

const opened: Broadcast[] = []
async function open(seats: Record<Seat, PersonDef>, bench: PersonDef[]) {
  const broadcast = await Broadcast.create({
    show: TALK_SHOW,
    ...castLineup(seats, bench),
    staff: STAFF,
    equipment: EQUIPMENT,
    seed: 1,
  })
  opened.push(broadcast)
  return broadcast
}
afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})

const BASIC = { host: calm('rex'), panel: calm('priya'), guest: calm('okafor'), challenger: calm('mo') }
const seatOfActor = (broadcast: Broadcast, id: string) => broadcast.view().actors.find((actor) => actor.id === id)?.seat

/** 내성보다 많이 지시해 이탈시킨다 */
function driveOut(broadcast: Broadcast, actorId: string, directiveId: string) {
  while (broadcast.view().actors.find((actor) => actor.id === actorId)?.walkedOut === false) {
    broadcast.step([{ type: 'direct', actorId, directiveId }])
  }
}

describe('빈 자리 물려받기', () => {
  it('이탈한 MC의 자리를 투입된 사람이 맡고, MC의 지시를 받는다', async () => {
    const broadcast = await open(BASIC, [calm('june')])
    driveOut(broadcast, 'rex', 'pressGuest')
    expect(broadcast.stepReport().seatIds.host).toBeUndefined()
    broadcast.step([{ type: 'ad', effects: ['setup'] }])
    broadcast.resumeFromAd()
    broadcast.step([])
    expect(seatOfActor(broadcast, 'june')).toBe('host')
    expect(broadcast.stepReport().seatIds).toEqual({ host: 'june', panel: 'priya', guest: 'okafor', challenger: 'mo' })
    expect(() => broadcast.step([{ type: 'direct', actorId: 'june', directiveId: 'pressGuest' }])).not.toThrow()
  })

  it('빈 자리가 없으면 자리 없이 나온다', async () => {
    const broadcast = await open(BASIC, [calm('june')])
    broadcast.step([{ type: 'ad', effects: ['setup'] }])
    expect(seatOfActor(broadcast, 'june')).toBeNull()
    expect(broadcast.stepReport().seatIds.host).toBe('rex')
  })
})

describe('코너를 여는 행동', () => {
  it('자리의 기본 행동 대신 앉은 사람의 행동으로 연다', async () => {
    const byRex = await open(BASIC, [])
    const byMo = await open({ ...BASIC, host: calm('mo'), challenger: calm('rex') }, [])
    byRex.step([])
    byMo.step([])
    const opening = (broadcast: Broadcast) => broadcast.events().filter(({ intensity }) => intensity > 0)
    expect(opening(byRex)).toMatchObject([{ kind: 'noise', intensity: 1, sourceId: 'rex' }])
    expect(opening(byMo)).toMatchObject([{ kind: 'noise', intensity: 2, sourceId: 'mo' }])
  })
})
