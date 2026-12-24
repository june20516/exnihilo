import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const OPENING_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('먼저 패널, {panel} 씨입니다.'),
    panel.says,
    host('오늘의 게스트, {guest} 씨도 나와 계십니다!'),
    guest.says,
    panel('소개가 짧은 걸 보니 섭외비도 짧았네요.'),
    host('그리고 도전자, {challenger} 씨!'),
    challenger.says,
    guest('도전자는 뭘 도전하는 거죠?'),
    challenger('그건 저도 방금 들었습니다.'),
    host.says,
  ],
  [
    hostOpens,
    host('생방송입니다. 되감기도 편집도 없습니다.'),
    panel('그 말 들으니까 갑자기 집에 가고 싶네요.'),
    panel.says,
    host('{guest} 씨, 첫 생방송 소감은요?'),
    guest.says,
    guest('소감이 끝났는데 왜 아직 카메라가 저를 보죠?'),
    host('{challenger} 씨는 각오가 남다르시다고요?'),
    challenger.says,
    host.says,
    host('자, 30분만 무사히 가 봅시다. 30분만요.'),
  ],
]
