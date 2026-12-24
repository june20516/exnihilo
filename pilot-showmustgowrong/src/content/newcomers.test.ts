import { afterEach, describe, expect, it } from 'vitest'
import { Broadcast } from '@/sim/engine'
import { COMMON_HABITS } from './commonMind'
import { EQUIPMENT, STAFF } from './lineup'
import { CHET, DESTINY, TYLER, VASQUEZ } from './newcomers'
import { MO, OKAFOR, PEOPLE, PRIYA, REX } from './people'
import { castLineup } from './seats'
import { TALK_SHOW } from './talkShow'
import { tuned } from './tuning'
import { COMMON_EMOTIONS, type PersonDef } from './types'

const NEWCOMERS = [DESTINY, CHET, TYLER, VASQUEZ]

const newcomer = (id: string): PersonDef => {
  const found = NEWCOMERS.find((person) => person.id === id)
  if (found === undefined) throw new Error(`없는 사람입니다: ${id}`)
  return found
}
const mindOf = (id: string) => {
  const { mind } = newcomer(id)
  if (mind === undefined) throw new Error(`감정이 없습니다: ${id}`)
  return mind
}
const personalEmotions = (id: string) =>
  mindOf(id)
    .emotions.map((emotion) => emotion.id)
    .filter((emotion) => !(COMMON_EMOTIONS as readonly string[]).includes(emotion))

const opened: Broadcast[] = []
afterEach(() => {
  for (const broadcast of opened.splice(0)) broadcast.dispose()
})
/** 그 사람을 도전자 자리에 앉힌 방송 */
async function openWith(challenger: PersonDef): Promise<Broadcast> {
  const broadcast = await Broadcast.create({
    show: TALK_SHOW,
    ...castLineup({ host: REX, panel: PRIYA, guest: OKAFOR, challenger }, []),
    staff: STAFF,
    equipment: EQUIPMENT,
    seed: 1,
  })
  opened.push(broadcast)
  return broadcast
}

describe('새 출연자', () => {
  it('모두 섭외할 수 있다', () => {
    expect(PEOPLE).toEqual(expect.arrayContaining(NEWCOMERS))
  })

  it('존재감, 내성, 체급이 설계와 같다', () => {
    const stats = NEWCOMERS.map(({ id, presence, tolerance, weight }) => [id, presence, tolerance, weight])
    expect(stats).toEqual([
      ['destiny', 2, 'normal', 'normal'],
      ['chet', 1, 'max', 'normal'],
      ['tyler', 3, 'low', 'light'],
      ['vasquez', 2, 'low', 'normal'],
    ])
  })

  it('데스티니는 화면 밖에서 질투가 쌓이고, 터지면 가장 가까운 사람에게 달려든다', () => {
    expect(personalEmotions('destiny')).toEqual(['jealousy'])
    expect(mindOf('destiny').sensitivities).toContainEqual(
      expect.objectContaining({ emotion: 'jealousy', situation: { kind: 'offScreen' } }),
    )
    expect(mindOf('destiny').bursts.jealousy.big.action.move).toMatchObject({
      type: 'dash',
      toward: 'nearestPerformer',
    })
  })

  it('쳇은 부딪히면 남에게 날아가고, 지시가 엇나가지 않는다', () => {
    const { misfire, reactions } = newcomer('chet')
    expect(misfire).toBe('never')
    expect(reactions).toHaveLength(1)
    expect(reactions[0].trigger).toEqual({ kind: 'impact', min: 1, scope: 'targetsSelf' })
    expect(reactions[0].action.move).toMatchObject({ type: 'leap', toward: 'nearestPerformer' })
  })

  it('타일러는 불안이 남보다 빨리 쌓이고, 어둠과 큰 소리에 비명을 지르며 도망친다', () => {
    const amount = (person: PersonDef, kind: string) =>
      person.mind?.sensitivities.find(
        (entry) => entry.on === 'event' && entry.emotion === 'anxiety' && entry.kind === kind,
      )
    for (const kind of ['noise', 'anger', 'darkness'] as const) {
      const tyler = amount(newcomer('tyler'), kind)
      const mo = amount(MO, kind)
      if (tyler?.on !== 'event' || mo?.on !== 'event') throw new Error(`불안 항목이 없습니다: ${kind}`)
      expect(tyler.amount, kind).toBeGreaterThan(mo.amount)
    }
    const { reactions } = newcomer('tyler')
    expect(reactions.map(({ trigger }) => trigger.kind)).toEqual(['darkness', 'noise'])
    for (const { action } of reactions) {
      expect(action.move?.type).toBe('flee')
      expect(action.emits).toEqual([{ kind: 'noise', intensity: 2, target: 'none' }])
    }
  })

  it('바스케스는 클로즈업에 의욕이 쌓이고, 터지면 소품으로 가까운 사람을 맞힌다', () => {
    expect(personalEmotions('vasquez')).toEqual(['showmanship'])
    expect(mindOf('vasquez').sensitivities).toContainEqual(
      expect.objectContaining({ emotion: 'showmanship', situation: { kind: 'closeUp' } }),
    )
    expect(mindOf('vasquez').bursts.showmanship.big.action.emits).toContainEqual({
      kind: 'impact',
      intensity: 2,
      target: 'nearestPerformer',
    })
  })

  it('바스케스가 화면에 있으면 약물 게이지가 조정값만큼 오른다', async () => {
    const broadcast = await openWith(newcomer('vasquez'))
    const steps = 60
    for (let step = 0; step < steps; step++) broadcast.step([])
    expect(broadcast.view().gauges.drugs).toBeCloseTo(tuned('mind.vasquez.drugs.perSecond'), 5)
  })

  it('클로즈업으로 의욕을 채운 바스케스가 소품을 날리면, 맞은 모가 바디슬램으로 받아친다', async () => {
    const broadcast = await Broadcast.create({
      show: TALK_SHOW,
      ...castLineup({ host: REX, panel: PRIYA, guest: MO, challenger: newcomer('vasquez') }, []),
      staff: STAFF,
      equipment: EQUIPMENT,
      seed: 1,
    })
    opened.push(broadcast)
    broadcast.step([
      { type: 'switch', cameraId: 'close' },
      { type: 'track', cameraId: 'close', actorId: 'vasquez' },
    ])
    const showmanship = () =>
      broadcast
        .view()
        .actors.find(({ id }) => id === 'vasquez')
        ?.emotions.find(({ id }) => id === 'showmanship')
    const isReady = () => showmanship()?.stage === 2
    while (!isReady() && broadcast.phase === 'live') broadcast.step([])
    broadcast.step([{ type: 'direct', actorId: 'vasquez', directiveId: 'grandTrick' }])
    for (let step = 0; step < 60; step++) broadcast.step([])

    const prop = broadcast.events().find(({ kind, sourceId }) => kind === 'impact' && sourceId === 'vasquez')
    expect(prop).toMatchObject({ targetId: 'mo', intensity: 2 })
    const response = broadcast.events().find(({ sourceId, causeId }) => sourceId === 'mo' && causeId === prop?.id)
    expect(response?.kind).toBe('impact')
    const lines = broadcast.logLines().map(({ text }) => text)
    expect(lines.some((line) => line.includes('모에게 마술 소품을 날려 버린다'))).toBe(true)
  })

  it('버릇은 대표 3~5개와 응답 1개이고, 모두의 색과 터짐 문장이 겹치지 않는다', () => {
    const common = new Set(COMMON_HABITS.map(({ id }) => id))
    for (const { id } of NEWCOMERS) {
      const habits = mindOf(id).habits.filter((habit) => !common.has(habit.id))
      const responses = habits.filter(({ respondsTo }) => respondsTo !== undefined)
      expect(responses, id).toHaveLength(1)
      expect(habits.length - 1, id).toBeGreaterThanOrEqual(3)
      expect(habits.length - 1, id).toBeLessThanOrEqual(5)
    }
    const everyone = PEOPLE
    expect(new Set(everyone.map(({ id }) => id)).size).toBe(everyone.length)
    expect(new Set(everyone.map(({ color }) => color)).size).toBe(everyone.length)
    for (const emotion of COMMON_EMOTIONS) {
      for (const size of ['small', 'big'] as const) {
        const lines = everyone.map(({ mind }) => mind?.bursts[emotion][size].line)
        expect(new Set(lines).size, `${emotion} ${size}`).toBe(everyone.length)
      }
    }
  })
})
