import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const GUEST_TALK_SCRIPTS: ScriptLine[][] = [
  [
    host('게스트 토크 시간! {guest} 박사님을 모셨습니다.'),
    guest('모셨다기엔 대기실에 물이 없더군요.'),
    host('박사님, 전공이 정확히 어떻게 되십니까?'),
    guest('전부입니다. 좁히는 건 학자의 수치죠.'),
    panel('학위는 어디서 받으셨어요?'),
    guest('아주 권위 있는… 웹사이트입니다.'),
    panel('장바구니에 담으셨구나.'),
    guest('무이자 할부였습니다. 그만큼 신뢰받는다는 뜻이죠.'),
    athlete('나도 박사 되고 싶다! 얼마냐!'),
    guest('선수님께는 석사부터 권해 드립니다.'),
    host('학구열이 뜨겁네요. 저도 하나 알아봐야겠습니다.'),
  ],
  [
    host('이번엔 게스트 토크! {guest} 박사님의 새 책 얘기입니다.'),
    guest('제목은 "내가 옳았던 순간들", 총 9권입니다.'),
    panel('틀린 순간은 몇 권이에요?'),
    guest('그건 별책 부록도 필요 없습니다.'),
    host('저도 읽어 봤습니다. 표지가 아주 매끄럽더군요.'),
    guest('표지만 읽으셨군요.'),
    host('좋은 책은 표지에서 이미 끝나는 법이죠.'),
    athlete('나는 책으로 문 받쳤다! 좋은 책이다!'),
    guest('제 이론이 드디어 실생활을 지탱하는군요.'),
    panel('박사님, 그걸 칭찬으로 들으시는 게 대단해요.'),
    host('여러분, 서점에서 만나요. 저는 안 갑니다만.'),
  ],
]
