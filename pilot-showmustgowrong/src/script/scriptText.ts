import { SEATS, type Seat, type SharedLine, type SpeechStyle } from '@/content/types'
import { applyParticle } from '@/sim/narration'

/** 대본 토큰: {guest}, 조사가 붙은 {guest:을} 등. 이름은 방송의 자리다 */
export const SCRIPT_TOKEN = /\{(\w+)(?::(이|을|와|에게))?\}/g

/** 공통 줄을 그 말투로 */
export function textInStyle({ text, styles }: SharedLine, speech: SpeechStyle): string {
  return speech === 'polite' || styles === undefined ? text : styles[speech]
}

/** 공통 줄의 모든 말투 */
export function sharedTexts({ text, styles }: SharedLine): string[] {
  return [text, ...Object.values(styles ?? {})]
}

const isSeat = (name: string): name is Seat => SEATS.some((seat) => seat === name)

/** 자리 토큰을 그 자리 출연자의 이름으로 채운다. 자리가 비었거나 모르는 토큰이면 null */
export function fillScriptText(text: string, nameOfSeat: (seat: Seat) => string | null): string | null {
  let filled = ''
  let last = 0
  for (const match of text.matchAll(SCRIPT_TOKEN)) {
    const [token, tag, particle] = match
    const name = isSeat(tag) ? nameOfSeat(tag) : null
    if (name === null) return null
    filled += text.slice(last, match.index) + applyParticle(name, particle)
    last = match.index + token.length
  }
  return filled + text.slice(last)
}
