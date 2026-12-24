import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const IMPROV_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('제시어는 "병원"입니다! {panel} 씨부터!'),
    panel.saysAbout('hospital'),
    challenger('그거 제가 하려던 건데요!'),
    host('순발력이 대단합니다! 다음, {guest} 씨!'),
    guest.saysAbout('hospital'),
    panel('방금 게 제일 웃겼어요.'),
    guest('웃으라고 한 말이 아닙니다.'),
    challenger.saysAbout('hospital'),
    host.saysAbout('hospital'),
    panel.saysAbout('hospital'),
  ],
  [
    hostOpens,
    host('상황은 "고장 난 엘리베이터"! 시작!'),
    panel('안녕하세요, 엘리베이터입니다. 저도 내리고 싶어요.'),
    guest.saysAbout('elevator'),
    challenger.saysAbout('elevator'),
    panel('손님, 버튼 좀 그만 누르세요. 간지러워요.'),
    host.saysAbout('elevator'),
    guest('저는 계단 역할을 하겠습니다. 먼저 갑니다.'),
    panel.saysAbout('elevator'),
    challenger('문이 열려도 아무도 안 내리네요.'),
    host('명연기였습니다. 특히 엘리베이터가요.'),
  ],
]
