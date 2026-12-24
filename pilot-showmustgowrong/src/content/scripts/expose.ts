import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const EXPOSE_SCRIPTS: ScriptLine[][] = [
  [
    host('폭로 토크! 오늘 비밀은 없습니다. 제 것만 빼고요.'),
    host('{guest} 박사님, 제보가 하나 들어왔습니다.'),
    guest('제보가 아니라 음해입니다. 내용은 뭡니까?'),
    host('강연료를 받고 강연은 안 하셨다던데요?'),
    guest('침묵도 강연입니다. 청중이 못 따라왔을 뿐이죠.'),
    panel('환불도 침묵으로 하셨대요.'),
    guest('{panel} 씨, 그 제보자가 당신이군요?'),
    panel('저는 웃기만 했어요. 증거도 다 웃겨요.'),
    athlete('나도 폭로한다! 나는 고양이가 무섭다!'),
    host('{athlete} 선수, 그건 저희만 알고 있겠습니다.'),
    guest('이제 {host} 씨 차례 아닙니까?'),
    host('아, 시간이 벌써 이렇게 됐군요!'),
  ],
  [
    host('모두가 떠는 시간, 폭로 토크입니다!'),
    panel('떨리는 건 {host} 씨 손 같은데요.'),
    host('첫 폭로! {guest} 박사님 안경엔 도수가 없습니다!'),
    guest('지성에는 도수가 필요 없습니다.'),
    panel('그럼 왜 쓰세요?'),
    guest('…여러분이 저를 알아보기 쉽도록이죠.'),
    athlete('나는 알아봤다! 아까 안경 벗고 울었다!'),
    guest('그건 눈의 자율 세척이었습니다.'),
    panel('박사님은 우는 것도 논문처럼 하시네요.'),
    host('저도 하나 고백하죠. 저는… 너무 완벽합니다.'),
    panel('방금 게 오늘 제일 큰 거짓말이에요.'),
  ],
]
