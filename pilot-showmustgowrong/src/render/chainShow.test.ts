import { describe, expect, it } from 'vitest'
import type { MyChainView } from '@/sim/engineTypes'
import { ChainShowPlayer, LANDED_SECONDS } from './chainShow'

const TIMING = { hopSeconds: 0.3, resultSeconds: 1, flightSeconds: 0.5 }

function chain(names: readonly string[], changes: Partial<MyChainView> = {}): MyChainView {
  return {
    id: 1,
    cue: { count: 1, actorId: names[0] },
    state: 'running',
    links: names.map((name, index) => ({
      sourceId: name, name, fromId: index === 0 ? null : names[index - 1], onAir: true,
    })),
    viewers: 10,
    shift: null,
    ...changes,
  }
}

describe('ChainShowPlayer', () => {
  it('지시가 없으면 보일 것이 없다', () => {
    expect(new ChainShowPlayer(TIMING).advance(null, 1)).toBeNull()
  })

  it('한꺼번에 번져도 누른 순간에는 첫 사람만, 그 뒤 간격마다 하나씩 보인다', () => {
    const player = new ChainShowPlayer(TIMING)
    const spread = chain(['모', '오카포', '렉스'])
    expect(player.advance(spread, 0.016)?.links).toHaveLength(1)
    expect(player.advance(spread, 0.3)?.links).toHaveLength(2)
    expect(player.advance(spread, 0.1)?.links).toHaveLength(2)
    expect(player.advance(spread, 0.2)?.links).toHaveLength(3)
  })

  it('밀린 번짐이 많으면 빨리 따라잡는다', () => {
    const player = new ChainShowPlayer(TIMING)
    const long = chain(Array.from({ length: 21 }, (_, index) => `사람${index}`))
    player.advance(long, 0)
    // 제 간격(0.3초)이면 6초 걸린다
    for (let i = 0; i < 270; i++) player.advance(long, 1 / 60)
    expect(player.advance(long, 0)?.links).toHaveLength(21)
  })

  it('아무리 밀려도 한 단계를 읽을 최소 시간은 보인다', () => {
    const player = new ChainShowPlayer(TIMING)
    const long = chain(Array.from({ length: 60 }, (_, index) => `사람${index}`))
    player.advance(long, 0)
    player.advance(long, TIMING.hopSeconds)
    expect(player.advance(long, TIMING.hopSeconds * 0.4)?.links).toHaveLength(2)
    expect(player.advance(long, TIMING.hopSeconds * 0.2)?.links).toHaveLength(3)
  })

  it('번짐을 다 보인 뒤에 합계 → 날아감 → 꽂힘 → 끝 순서로 간다', () => {
    const player = new ChainShowPlayer(TIMING)
    const done = chain(['모', '오카포'], { state: 'scored' })
    expect(player.advance(done, 0)?.phase).toBe('spreading')
    expect(player.advance(done, 0.3)?.phase).toBe('spreading')
    expect(player.advance(done, 0.3)?.phase).toBe('total')
    expect(player.advance(done, 1)?.phase).toBe('flying')
    expect(player.advance(done, 0.5)?.phase).toBe('landed')
    expect(player.advance(done, LANDED_SECONDS)?.phase).toBe('done')
    expect(player.advance(done, 10)?.phase).toBe('done')
  })

  it.each([
    ['fizzled', 'fizzled'],
    ['offAir', 'offAir'],
    ['quiet', 'done'],
  ] as const)('%s로 끝나면 날아가지 않고 %s로 간다', (state, phase) => {
    const player = new ChainShowPlayer(TIMING)
    const failed = chain(['모'], { state })
    player.advance(failed, 0)
    expect(player.advance(failed, 0.3)?.phase).toBe(phase)
    expect(player.advance(failed, 1)?.phase).toBe('done')
  })

  it('끝난 연쇄가 다시 번지면 이어서 보인다', () => {
    const player = new ChainShowPlayer(TIMING)
    const done = chain(['모'], { state: 'fizzled' })
    player.advance(done, 0)
    player.advance(done, 0.3)
    player.advance(done, 1)
    const again = player.advance(chain(['모', '렉스']), 0.016)
    expect(again?.phase).toBe('spreading')
    expect(again?.links).toHaveLength(2)
  })

  it('같은 연쇄에 다시 지시하면 신호가 처음부터 다시 뜬다', () => {
    const player = new ChainShowPlayer(TIMING)
    player.advance(chain(['모']), 0)
    expect(player.advance(chain(['모']), 2)?.cueAge).toBe(2)
    const cued = player.advance(chain(['모'], { cue: { count: 2, actorId: '렉스' } }), 0.016)
    expect(cued?.cueAge).toBe(0)
    expect(cued?.phase).toBe('spreading')
  })

  it('이미 본 연쇄로 돌아오면 신호 없이 보던 데서 잇는다', () => {
    const player = new ChainShowPlayer(TIMING)
    player.advance(chain(['모', '오카포']), 0)
    player.advance(chain(['모', '오카포']), 0.3)
    player.advance(chain(['렉스'], { id: 2 }), 2)
    const back = player.advance(chain(['모', '오카포']), 0.016)
    expect(back?.links).toHaveLength(2)
    expect(back?.cueAge).toBeGreaterThan(2)
  })

  it('새 연쇄가 열리면 앞의 연쇄를 멈추고 바로 바꾼다', () => {
    const player = new ChainShowPlayer(TIMING)
    player.advance(chain(['모', '오카포']), 0)
    player.advance(chain(['모', '오카포']), 0.3)
    const next = player.advance(chain(['렉스'], { id: 2 }), 0.016)
    expect(next?.chainId).toBe(2)
    expect(next?.links.map((link) => link.name)).toEqual(['렉스'])
  })
})
