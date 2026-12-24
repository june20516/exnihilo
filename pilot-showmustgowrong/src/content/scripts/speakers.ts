import type { ScriptLine, ScriptTag } from '../types'

/** 대본에서 말하는 사람. 이름이 아니라 태그로 적어 다른 출연자가 그 자리를 맡아도 쓸 수 있다 */
const speaker =
  (by: ScriptTag) =>
  (text: string): ScriptLine => ({ by, text })

export const host = speaker('host')
export const panel = speaker('panel')
export const guest = speaker('guest')
export const athlete = speaker('athlete')
