import type { OwnLine, ScriptTopic, Seat, SharedLine, StyledTexts } from '../types'

interface Speaker {
  (text: string, styles: StyledTexts): SharedLine
  reads: (text: string) => SharedLine
  says: OwnLine
  saysAbout: (topic: ScriptTopic) => OwnLine
}

/**
 * 대본에서 말하는 자리. 이름이 아니라 자리로 적어 누가 앉아도 쓸 수 있다.
 * - guest('…', { casual, shout, grand }): 누가 앉든 같은 줄. 앞은 존댓말이고, 앉은 사람의 말투로 읽는다. 특정인에게만 맞는 말("박사님", "선수")은 쓰지 않는다
 * - guest.reads('…'): 사연처럼 말투와 상관없이 그대로 읽는 글
 * - guest.says: 앉은 사람이 자기 대사로 채우는 칸
 * - guest.saysAbout('hospital'): 그 상황에 맞는 자기 대사로 채우는 칸
 */
function speaker(by: Seat): Speaker {
  const says: OwnLine = { by, own: 'say' }
  return Object.assign((text: string, styles: StyledTexts): SharedLine => ({ by, text, styles }), {
    reads: (text: string): SharedLine => ({ by, text }),
    says,
    saysAbout: (about: ScriptTopic): OwnLine => ({ ...says, about }),
  })
}

export const host = speaker('host')
export const panel = speaker('panel')
export const guest = speaker('guest')
export const challenger = speaker('challenger')

/** MC가 자기 말투로 코너를 연다. 모든 대본의 첫 줄이다 */
export const hostOpens: OwnLine = { by: 'host', own: 'open' }
