import { describe, expect, it } from 'vitest'
import {
  FATIGUE_MISFIRE_PER_POINT,
  GOAD_AMOUNT,
  OVERDO_MULTIPLIER,
  SOOTHE_AMOUNT,
  STAFF_FATIGUE_MISFIRE_PER_POINT,
} from '@/content/balance'
import type { ActionDef, DirectiveEffect, PerformerDef, StaffDef } from '@/content/types'
import { createRng, type RngState } from '@/kit/rng'
import { fixtureColor } from '@/test-support/fixtureColor'
import { Director, usesTolerance, type DirectiveOutcome } from './director'

const SHOUT: ActionDef = {
  pose: 'angry',
  move: { type: 'dash', toward: 'nearestPerformer', speed: 4 },
  emits: [
    { kind: 'anger', intensity: 2, target: 'none' },
    { kind: 'noise', intensity: 1, target: 'none' },
    { kind: 'laughter', intensity: 'causePlusOne', target: 'cause' },
  ],
}

const GOAD: DirectiveEffect = { kind: 'goad', target: { tag: 'host' }, emotion: 'irritation', action: SHOUT }
const RELEASE: DirectiveEffect = { kind: 'release', emotion: 'irritation' }
const SOOTHE: DirectiveEffect = { kind: 'soothe', emotion: 'irritation', action: SHOUT }

/** 엇나가지 않은 shout의 결과 */
const PLAIN_SHOUT: DirectiveOutcome = {
  kind: 'executed',
  misfired: false,
  label: '소리쳐',
  effect: GOAD,
  amount: GOAD_AMOUNT,
  sizeShift: 0,
}

function performer(
  id: string,
  tolerance: PerformerDef['tolerance'],
  misfire: PerformerDef['misfire'],
): PerformerDef {
  return {
    id,
    name: id,
    shortName: id,
    color: fixtureColor(id),
    role: '역할',
    tendency: '성향',
    presence: 1,
    tolerance,
    weight: 'normal',
    tags: [],
    reactions: [],
    directives: [
      { id: 'shout', label: '소리쳐', expect: '분노 2', effect: GOAD },
      { id: 'release', label: '터뜨려', expect: '터짐', effect: RELEASE },
      { id: 'soothe', label: '진정해', expect: '짜증이 내려감', effect: SOOTHE },
    ],
    misfire,
  }
}

const STAFF: StaffDef[] = [
  {
    id: 'cam',
    name: 'cam',
    shortName: 'cam',
    role: '카메라 감독',
    tendency: '성향',
    cameraId: 'c1',
    reactions: [],
    directives: [{ id: 'audience', label: '관객', expect: '관객석', aim: 'audience' }],
  },
]

function makeDirector(): Director {
  return new Director(
    [
      performer('low', 'low', 'overdo'),
      performer('over', 'max', 'overdo'),
      performer('awk', 'max', 'awkward'),
      performer('never', 'max', 'never'),
    ],
    STAFF,
  )
}

/** executed 결과만 돌려준다. 다른 결과면 테스트를 실패시킨다. */
function executedOf(outcome: DirectiveOutcome): Extract<DirectiveOutcome, { kind: 'executed' }> {
  if (outcome.kind !== 'executed') throw new Error('지시가 실행되지 않았습니다.')
  return outcome
}

/** 지시를 count번 내리고 마지막 결과와 rng를 돌려준다. */
function direct(director: Director, id: string, count: number, rng: RngState) {
  let outcome: DirectiveOutcome = { kind: 'walkout' }
  let current = rng
  for (let i = 0; i < count; i++) {
    ;[outcome, current] = director.directPerformer(id, 'shout', current)
  }
  return { outcome, rng: current }
}

// 이전 누적 피로 5(확률 0.5)에서 판정하는 여섯 번째 지시는 첫 지시가 rng를 쓰지 않으므로
// 다섯 번째 난수를 쓴다: seed 4는 0.23(엇나감), seed 1은 0.97(정상)
const MISFIRE_SEED = 4
const CLEAN_SEED = 1

describe('Director 출연자 지시', () => {
  it('내성 low는 세 번째 지시에서 이탈하고 이후 이탈 상태다', () => {
    const director = makeDirector()
    const { outcome } = direct(director, 'low', 3, createRng(1))
    expect(outcome).toEqual({ kind: 'walkout' })
    expect(director.isWalkedOut('low')).toBe(true)
    expect(director.directivesUsed('low')).toBe(3)
    expect(director.fatigue).toBe(3)
  })

  it('이탈 판정은 rng를 소비하지 않는다', () => {
    const director = makeDirector()
    const before = direct(director, 'low', 2, createRng(1)).rng
    const [, after] = director.directPerformer('low', 'shout', before)
    expect(after).toEqual(before)
  })

  it('fatigue 0의 첫 지시는 엇나가지 않고 rng도 소비하지 않는다', () => {
    const director = makeDirector()
    // seed 7 첫 난수 0.01은 확률이 있었다면 엇나갔을 값이다
    const rng = createRng(7)
    const [outcome, after] = director.directPerformer('over', 'shout', rng)
    expect(outcome).toEqual(PLAIN_SHOUT)
    expect(after).toEqual(rng)
  })

  it('확률은 지시를 더하기 전 값으로 계산하고 rng를 정확히 한 번 소비한다', () => {
    const director = makeDirector()
    const [, afterFirst] = director.directPerformer('over', 'shout', createRng(7))
    // 이전 피로 1 -> 확률 0.1. seed 7 첫 난수 0.01 < 0.1이므로 엇나간다
    const [outcome, afterSecond] = director.directPerformer('over', 'shout', afterFirst)
    expect(outcome).toMatchObject({ kind: 'executed', misfired: true })
    expect(afterSecond.cursor).toBe(afterFirst.cursor + 1)
  })

  /** 이전 지시 priorCount번(shout) 뒤 지시를 내린다. 같은 시드면 엇나감 판정도 같다. */
  function directAfter(id: string, directiveId: string, seed: number, priorCount = 5) {
    const director = makeDirector()
    const prior = direct(director, id, priorCount, createRng(seed))
    return executedOf(director.directPerformer(id, directiveId, prior.rng)[0])
  }

  it.each([
    ['shout', GOAD_AMOUNT, 0],
    ['release', 0, 0],
    ['soothe', -SOOTHE_AMOUNT, 0],
  ] as const)('엇나가지 않은 %s의 감정 변화는 %d, 터짐 크기 이동은 %d다', (directiveId, amount, sizeShift) => {
    expect(directAfter('over', directiveId, CLEAN_SEED)).toMatchObject({ misfired: false, amount, sizeShift })
  })

  it.each([
    ['over', 'shout', GOAD_AMOUNT * OVERDO_MULTIPLIER, 0],
    ['awk', 'shout', GOAD_AMOUNT / 2, 0],
    ['over', 'release', 0, 1],
    ['awk', 'release', 0, -1],
    ['over', 'soothe', -SOOTHE_AMOUNT * OVERDO_MULTIPLIER, 0],
    ['awk', 'soothe', SOOTHE_AMOUNT, 0],
  ] as const)('%s가 %s에서 엇나가면 감정 변화는 %d, 터짐 크기 이동은 %d다', (id, directiveId, amount, sizeShift) => {
    expect(directAfter(id, directiveId, MISFIRE_SEED)).toMatchObject({ misfired: true, amount, sizeShift })
  })

  it('지시 종류가 달라도 엇나감 난수 소비 횟수는 같다', () => {
    for (const [id, prior] of [['over', 1], ['over', 5], ['never', 3]] as const) {
      const cursors = ['shout', 'release', 'soothe'].map((directiveId) => {
        const director = makeDirector()
        const start = direct(director, id, prior, createRng(MISFIRE_SEED)).rng
        return director.directPerformer(id, directiveId, start)[1].cursor
      })
      expect(new Set(cursors).size).toBe(1)
    }
  })

  it('달래기만 내성을 쓰지 않는다', () => {
    const uses = performer('a', 'low', 'never').directives.map((directive) => [directive.id, usesTolerance(directive)])
    expect(uses).toEqual([['shout', true], ['release', true], ['soothe', false]])
  })

  it('내성을 다 쓴 출연자를 달래도 이탈하지 않고 누적 피로만 1 오른다', () => {
    const director = makeDirector()
    const { rng } = direct(director, 'low', 2, createRng(CLEAN_SEED))
    const [outcome] = director.directPerformer('low', 'soothe', rng)
    expect(outcome.kind).toBe('executed')
    expect(director.isWalkedOut('low')).toBe(false)
    expect(director.directivesUsed('low')).toBe(2)
    expect(director.fatigue).toBe(3)
  })

  it('이미 이탈한 출연자에게 지시하면 오류를 던진다', () => {
    const director = makeDirector()
    direct(director, 'low', 3, createRng(1))
    expect(() => director.directPerformer('low', 'shout', createRng(1))).toThrow()
  })

  it('없는 출연자·지시·스태프 id는 오류를 던진다', () => {
    const director = makeDirector()
    expect(() => director.directPerformer('ghost', 'shout', createRng(1))).toThrow()
    expect(() => director.directPerformer('over', 'ghost', createRng(1))).toThrow()
    expect(() => director.directStaff('ghost', 'audience', createRng(1))).toThrow()
    expect(() => director.directStaff('cam', 'ghost', createRng(1))).toThrow()
    expect(() => director.directivesUsed('ghost')).toThrow()
    expect(() => director.isWalkedOut('ghost')).toThrow()
  })

  it('이전 누적 피로 5에서 overdo가 엇나가면 강도 +1(최대 3), 속도 x1.5이고 causePlusOne은 그대로다', () => {
    const director = makeDirector()
    const { outcome } = direct(director, 'over', 6, createRng(MISFIRE_SEED))
    expect(director.fatigue).toBe(6)
    expect(outcome).toEqual({
      kind: 'executed',
      misfired: true,
      label: '소리쳐',
      effect: {
        ...GOAD,
        action: {
          pose: 'angry',
          move: { type: 'dash', toward: 'nearestPerformer', speed: 6 },
          emits: [
            { kind: 'anger', intensity: 3, target: 'none' },
            { kind: 'noise', intensity: 2, target: 'none' },
            { kind: 'laughter', intensity: 'causePlusOne', target: 'cause' },
          ],
        },
      },
      amount: GOAD_AMOUNT * OVERDO_MULTIPLIER,
      sizeShift: 0,
    })
  })

  it('엇나가지 않는 시드에서는 원본 action을 그대로 돌려준다', () => {
    const director = makeDirector()
    const { outcome } = direct(director, 'over', 6, createRng(CLEAN_SEED))
    expect(outcome).toEqual(PLAIN_SHOUT)
  })

  it('awkward가 엇나가면 강도 -1이고 0이 되는 emit은 제거된다', () => {
    const director = makeDirector()
    const { outcome } = direct(director, 'awk', 6, createRng(MISFIRE_SEED))
    expect(outcome).toMatchObject({ kind: 'executed', misfired: true })
    expect(executedOf(outcome).effect).toEqual({
      ...GOAD,
      action: {
        ...SHOUT,
        emits: [
          { kind: 'anger', intensity: 1, target: 'none' },
          { kind: 'laughter', intensity: 'causePlusOne', target: 'cause' },
        ],
      },
    })
  })

  it('엇나감 변환은 원본 ActionDef를 바꾸지 않는다', () => {
    const snapshot = structuredClone(SHOUT)
    direct(makeDirector(), 'over', 6, createRng(MISFIRE_SEED))
    direct(makeDirector(), 'awk', 6, createRng(MISFIRE_SEED))
    expect(SHOUT).toEqual(snapshot)
  })

  it('never 출연자는 피로가 아무리 높아도 엇나가지 않고 rng를 소비하지 않는다', () => {
    const director = makeDirector()
    direct(director, 'over', 6, createRng(MISFIRE_SEED))
    direct(director, 'awk', 5, createRng(MISFIRE_SEED))
    const rng = createRng(MISFIRE_SEED)
    const [outcome, after] = director.directPerformer('never', 'shout', rng)
    expect(outcome).toEqual(PLAIN_SHOUT)
    expect(after).toEqual(rng)
  })

  it('엇나감 확률은 MISFIRE_CAP(0.6)을 넘지 않는다', () => {
    const director = makeDirector()
    direct(director, 'over', 8, createRng(2))
    direct(director, 'awk', 2, createRng(2)) // 이전 피로 10 -> 계산상 1.0이지만 상한 0.6
    // seed 2 첫 난수 0.73은 상한 0.6 이상이라 정상. 상한이 없었다면 엇나갔을 값이다.
    const [outcome] = director.directPerformer('awk', 'shout', createRng(2))
    expect(outcome).toMatchObject({ kind: 'executed', misfired: false })
  })
})

describe('Director 스태프 지시', () => {
  it('첫 지시는 엇나가지 않고 aim을 그대로 돌려주며 staffFatigue만 올린다', () => {
    const director = makeDirector()
    const rng = createRng(7) // 첫 난수 0.01이어도 확률이 0이라 정상
    const [result, after] = director.directStaff('cam', 'audience', rng)
    expect(result).toEqual({ aim: 'audience', misfired: false })
    expect(after).toEqual(rng)
    expect(director.staffFatigue).toBe(1)
    expect(director.fatigue).toBe(0)
    expect(director.directivesUsed('low')).toBe(0)
  })

  it('이전 staffFatigue 1이면 확률 0.15로 판정하고 엇나가면 aim이 random이다', () => {
    const director = makeDirector()
    director.directStaff('cam', 'audience', createRng(1))
    const [result, rng] = director.directStaff('cam', 'audience', createRng(7))
    expect(result).toEqual({ aim: 'random', misfired: true })
    expect(rng.cursor).toBe(1)
  })

  it('이전 staffFatigue 2는 확률 0.3이다', () => {
    const director = makeDirector()
    director.directStaff('cam', 'audience', createRng(1))
    director.directStaff('cam', 'audience', createRng(1))
    // seed 2 두 번째 난수 0.32는 정상, seed 1 두 번째 난수 0.00은 엇나감
    const [clean] = director.directStaff('cam', 'audience', { seed: 2, cursor: 1 })
    expect(clean.misfired).toBe(false)
    const again = makeDirector()
    again.directStaff('cam', 'audience', createRng(1))
    again.directStaff('cam', 'audience', createRng(1))
    const [bad] = again.directStaff('cam', 'audience', { seed: 1, cursor: 1 })
    expect(bad.misfired).toBe(true)
  })

  it('엇나감 확률은 MISFIRE_CAP(0.6)을 넘지 않는다', () => {
    const director = makeDirector()
    for (let i = 0; i < 5; i++) director.directStaff('cam', 'audience', createRng(1))
    // 이전 staffFatigue 5 -> 계산상 0.75지만 상한 0.6. seed 2 첫 난수 0.73은 정상이다.
    const [result] = director.directStaff('cam', 'audience', createRng(2))
    expect(result.misfired).toBe(false)
  })
})

describe('Director 광고와 피로', () => {
  it('takeAd는 처음 true, 두 번째 false이고 adsLeft가 줄어든다', () => {
    const director = makeDirector()
    expect(director.adsLeft).toBe(1)
    expect(director.takeAd()).toBe(true)
    expect(director.takeAd()).toBe(false)
    expect(director.adsLeft).toBe(0)
  })

  it('resetFatigue는 fatigue만 0으로 되돌린다', () => {
    const director = makeDirector()
    direct(director, 'over', 3, createRng(1))
    director.directStaff('cam', 'audience', createRng(1))
    expect(director.fatigue).toBe(3)
    director.resetFatigue()
    expect(director.fatigue).toBe(0)
    expect(director.staffFatigue).toBe(1)
    expect(director.directivesUsed('over')).toBe(3)
  })
})

describe('Director 엇나감 미리보기', () => {
  it('피로 0이면 0, 개입 2번 뒤에는 2 × FATIGUE_MISFIRE_PER_POINT다', () => {
    const director = makeDirector()
    expect(director.previewMisfireChance('over')).toBe(0)
    direct(director, 'over', 2, createRng(1))
    expect(director.previewMisfireChance('over')).toBeCloseTo(2 * FATIGUE_MISFIRE_PER_POINT)
  })

  it('misfire never 출연자는 피로와 상관없이 0이다', () => {
    const director = makeDirector()
    direct(director, 'over', 3, createRng(1))
    expect(director.previewMisfireChance('never')).toBe(0)
  })

  it('스태프 미리보기는 스태프 피로로 계산한다', () => {
    const director = makeDirector()
    expect(director.previewStaffMisfireChance('cam')).toBe(0)
    director.directStaff('cam', 'audience', createRng(1))
    expect(director.previewStaffMisfireChance('cam')).toBeCloseTo(STAFF_FATIGUE_MISFIRE_PER_POINT)
  })

  it('없는 id는 오류를 던진다', () => {
    const director = makeDirector()
    expect(() => director.previewMisfireChance('ghost')).toThrow()
    expect(() => director.previewStaffMisfireChance('ghost')).toThrow()
  })

  it('미리보기는 상태를 바꾸지 않아 다음 지시 결과가 같다', () => {
    const previewed = makeDirector()
    const plain = makeDirector()
    direct(previewed, 'over', 4, createRng(3))
    direct(plain, 'over', 4, createRng(3))
    previewed.previewMisfireChance('over')
    previewed.previewStaffMisfireChance('cam')
    const rng = createRng(MISFIRE_SEED)
    expect(previewed.directPerformer('over', 'shout', rng)).toEqual(
      plain.directPerformer('over', 'shout', rng),
    )
    expect(previewed.fatigue).toBe(plain.fatigue)
  })
})
