import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ChainShow } from '@/render/chainShow'
import { ChainBanner } from './ChainBanner'
import { chainPath, chainShake, chainTextSize, formatGain } from './chainText'

function show(names: readonly string[], changes: Partial<ChainShow> = {}): ChainShow {
  return {
    chainId: 1,
    phase: 'spreading',
    phaseAge: 0,
    cueActorId: names[0],
    cueAge: 1,
    links: names.map((name) => ({ sourceId: name, name, fromId: null, onAir: true, age: 1 })),
    viewers: 32,
    shift: null,
    ...changes,
  }
}

function text(chain: ChainShow): string {
  return renderToStaticMarkup(<ChainBanner show={chain} />).replace(/<[^>]+>/g, '')
}

describe('연쇄 글', () => {
  it('늘어난 시청자는 만 명부터 만 단위로 쓴다', () => {
    expect(formatGain(0.4)).toBe('+400명')
    expect(formatGain(8)).toBe('+8,000명')
    expect(formatGain(32)).toBe('+3.2만 명')
  })

  it('이름이 많으면 앞을 줄인다', () => {
    const links = ['모', '오카포', '렉스', '관객', '프리야'].map((name) => ({ name }))
    expect(chainPath(links.slice(0, 3))).toBe('모 → 오카포 → 렉스')
    expect(chainPath(links)).toBe('… → 오카포 → 렉스 → 관객 → 프리야')
  })

  it('번질수록 글자와 흔들림이 커지고 글자는 두 배에서 멈춘다', () => {
    expect(chainTextSize(3)).toBeGreaterThan(chainTextSize(1))
    expect(chainTextSize(100)).toBe(chainTextSize(1) * 2)
    const peak = (names: string[]) =>
      Math.abs(chainShake(show(names, { links: show(names).links.map((link) => ({ ...link, age: 0.02 })) })).x)
    expect(peak(['모', '렉스', '오카포'])).toBeGreaterThan(peak(['모', '렉스']))
  })

  it('첫 사람만 있거나 번진 지 오래면 흔들리지 않는다', () => {
    expect(chainShake(show(['모']))).toEqual({ x: 0, y: 0 })
    expect(chainShake(show(['모', '렉스']))).toEqual({ x: 0, y: 0 })
  })
})

describe('ChainBanner', () => {
  it('첫 사람은 신호와 이름, 번지면 경로와 단계와 합계를 보인다', () => {
    expect(text(show(['모']))).toBe('PD 큐!모')
    expect(text(show(['모', '오카포', '렉스']))).toBe('모 → 오카포 → 렉스3연쇄! +3.2만 명')
  })

  it('읽을 수 있게 글자는 흔들지 않는다', () => {
    const chain = show(['모', '렉스'])
    chain.links[1].age = 0.02
    expect(renderToStaticMarkup(<ChainBanner show={chain} />)).not.toContain('chain-shake')
  })

  it('송출되지 않은 번짐은 화면 밖이라고 알린다', () => {
    const chain = show(['모', '렉스'])
    chain.links[1].onAir = false
    expect(text(chain)).toContain('화면 밖!')
  })

  it('싱겁게 끝나면 피식, 하나도 송출되지 않으면 화면 밖이다', () => {
    expect(text(show(['모'], { phase: 'fizzled' }))).toBe('피식…')
    expect(text(show(['모'], { phase: 'offAir' }))).toContain('화면 밖!')
  })

  it.each(['flying', 'landed', 'done'] as const)('%s에는 글자가 없다', (phase) => {
    expect(text(show(['모', '렉스'], { phase }))).toBe('')
  })
})
