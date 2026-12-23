import { describe, expect, it } from 'vitest'
import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import { Broadcast, type BroadcastInput } from './engine'
import { PLAY_STYLES, stageOf } from './playStyles'

const SECONDS = 60
const STEPS = SECONDS * 60

/** 한 방식으로 60초를 방송하고 누른 입력을 지시 직전의 단계와 함께 모은다 */
async function play(styleId: string, seed: number) {
  const style = PLAY_STYLES.find(({ id }) => id === styleId)
  if (style === undefined) throw new Error(`없는 방식입니다: ${styleId}`)
  const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, seed })
  const decide = style.start(LINEUP, seed)
  const pressed: { input: BroadcastInput; irritation: number; excitement: number }[] = []
  try {
    while (broadcast.phase === 'live' && broadcast.currentStep < STEPS) {
      const view = broadcast.view()
      const inputs = decide(view)
      for (const input of inputs) {
        if (input.type !== 'direct') continue
        const actor = view.actors.find(({ id }) => id === input.actorId)
        if (actor === undefined) throw new Error('무대에 없는 출연자를 골랐습니다')
        pressed.push({ input, irritation: stageOf(actor, 'irritation'), excitement: stageOf(actor, 'excitement') })
      }
      broadcast.step(inputs)
    }
  } finally {
    broadcast.dispose()
  }
  return pressed
}

const isDirective = (input: BroadcastInput, ids: readonly string[]) =>
  input.type === 'direct' && ids.includes(input.directiveId)

describe('플레이 방식', () => {
  it('spec의 6가지가 있다', () => {
    expect(PLAY_STYLES.map(({ label }) => label)).toEqual([
      '분노로 몰기',
      '웃음으로 몰기',
      '쌓았다 한 번에 터뜨리기',
      '관객석 위주',
      '아무거나 누르기',
      '쌓기 전에 터뜨리기',
    ])
  })

  it('한 번에 터뜨리기는 2단계에서만, 쌓기 전에 터뜨리기는 쌓이지 않은 때에 터뜨린다', async () => {
    const hoarded = (await play('hoard', 1)).filter(({ input }) => isDirective(input, ['rebut']))
    expect(hoarded.length).toBeGreaterThan(0)
    expect(hoarded.every(({ irritation }) => irritation === 2)).toBe(true)

    const premature = (await play('premature', 1)).filter(({ input }) => isDirective(input, ['rebut']))
    expect(premature.length).toBeGreaterThan(0)
    expect(premature.every(({ irritation }) => irritation === 0)).toBe(true)
  })

  it('같은 시드면 아무거나 누르기도 같은 것을 누르고, 시드가 다르면 다르다', async () => {
    const inputs = async (seed: number) => (await play('random', seed)).map(({ input }) => input)
    const first = await inputs(1)
    expect(first.length).toBeGreaterThan(0)
    expect(await inputs(1)).toEqual(first)
    expect(await inputs(2)).not.toEqual(first)
  })
})
