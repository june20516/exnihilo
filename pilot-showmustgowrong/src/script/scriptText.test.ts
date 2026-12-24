import { describe, expect, it } from 'vitest'
import { fillScriptText } from './scriptText'

const NAMES: Record<string, string> = { guest: '오카포', panel: '준' }
const nameOf = (tag: string) => NAMES[tag] ?? null

describe('fillScriptText', () => {
  it('태그 토큰을 이름으로 채우고 조사를 받침에 맞춘다', () => {
    expect(fillScriptText('{guest} 박사님!', nameOf)).toBe('오카포 박사님!')
    expect(fillScriptText('{guest:을} 보고 {panel:이} 웃네요', nameOf)).toBe('오카포를 보고 준이 웃네요')
    expect(fillScriptText('{panel:와} {guest:에게}', nameOf)).toBe('준과 오카포에게')
  })

  it('이름을 채울 출연자가 없으면 null이다', () => {
    expect(fillScriptText('{athlete} 선수!', nameOf)).toBeNull()
  })

  it('토큰이 없으면 그대로다', () => {
    expect(fillScriptText('안녕하세요', nameOf)).toBe('안녕하세요')
  })
})
