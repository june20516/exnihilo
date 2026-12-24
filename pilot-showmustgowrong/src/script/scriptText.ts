import { applyParticle } from '@/sim/narration'

/** 대본 토큰: {guest}, 조사가 붙은 {guest:을} 등. 이름 자리는 출연자 태그다 */
export const SCRIPT_TOKEN = /\{(\w+)(?::(이|을|와|에게))?\}/g

/** 태그 토큰을 그 출연자의 이름으로 채운다. 태그에 맞는 활동 출연자가 없으면 null */
export function fillScriptText(text: string, nameOfTag: (tag: string) => string | null): string | null {
  let filled = ''
  let last = 0
  for (const match of text.matchAll(SCRIPT_TOKEN)) {
    const [token, tag, particle] = match
    const name = nameOfTag(tag)
    if (name === null) return null
    filled += text.slice(last, match.index) + applyParticle(name, particle)
    last = match.index + token.length
  }
  return filled + text.slice(last)
}
