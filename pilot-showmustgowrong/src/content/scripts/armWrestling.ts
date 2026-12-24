import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const ARM_WRESTLING_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('오늘의 도전자, {challenger} 씨 나와 주세요!'),
    challenger.says,
    host('상대는… 다들 왜 신발 끈을 묶으시죠?'),
    panel.says,
    guest('저는 심판을 보겠습니다. 멀리서요.'),
    challenger.says,
    guest.says,
    panel('탁자가 벌써 떨고 있는데요?'),
    host('{challenger} 씨, 살살 부탁드립니다. 탁자가 빌린 겁니다.'),
    host.says,
  ],
  [
    hostOpens,
    host('상품은 방송국 구내식당 식권 한 장입니다.'),
    panel('지면 두 장이래요.'),
    challenger.says,
    guest.says,
    host('{guest} 씨도 한번 겨뤄 보시죠?'),
    guest('제 팔은 오늘 비번입니다.'),
    challenger('비번인 팔이 제일 약하죠.'),
    panel.says,
    challenger.says,
    host.says,
  ],
]
