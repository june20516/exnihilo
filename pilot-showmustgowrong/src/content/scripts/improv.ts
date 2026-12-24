import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const IMPROV_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('제시어는 "병원"입니다! {panel} 씨부터!', {
      casual: '제시어는 "병원". {panel}부터 해 봐.',
      shout: '제시어 "병원"이다! {panel}부터 해라!',
      grand: '제시어는 "병원"이오! {panel}부터 하시오!',
    }),
    panel.saysAbout('hospital'),
    challenger('그거 제가 하려던 건데요!', {
      casual: '그거 내가 하려던 건데.',
      shout: '그거 내가 하려고 했다! 뺏겼다!',
      grand: '그건 내가 하려던 것이오!',
    }),
    host('순발력이 대단합니다! 다음, {guest} 씨!', {
      casual: '순발력 좋네. 다음은 {guest}.',
      shout: '빠르다! 다음! {guest}!',
      grand: '순발력이 마술 같소! 다음, {guest}!',
    }),
    guest.saysAbout('hospital'),
    panel('방금 게 제일 웃겼어요.', {
      casual: '방금 게 제일 웃겼어.',
      shout: '방금 게 제일 웃겼다!',
      grand: '방금 것이 가장 우스웠소.',
    }),
    guest('웃으라고 한 말이 아닙니다.', {
      casual: '웃으라고 한 말 아니야.',
      shout: '웃으라고 한 말 아니다!',
      grand: '웃으라고 한 말이 아니오.',
    }),
    challenger.saysAbout('hospital'),
    host.saysAbout('hospital'),
    panel.saysAbout('hospital'),
  ],
  [
    hostOpens,
    host('상황은 "고장 난 엘리베이터"! 시작!', {
      casual: '상황은 "고장 난 엘리베이터". 자, 시작.',
      shout: '상황이다! "고장 난 엘리베이터"! 붙어라!',
      grand: '상황은 "고장 난 엘리베이터"요! 개막이오!',
    }),
    panel('안녕하세요, 엘리베이터입니다. 저도 내리고 싶어요.', {
      casual: '안녕, 난 엘리베이터야. 나도 내리고 싶어.',
      shout: '나는 엘리베이터다! 나도 내리고 싶다!',
      grand: '나는 엘리베이터요. 나도 내리고 싶소.',
    }),
    guest.saysAbout('elevator'),
    challenger.saysAbout('elevator'),
    panel('손님, 버튼 좀 그만 누르세요. 간지러워요.', {
      casual: '손님, 버튼 좀 그만 눌러. 간지러워.',
      shout: '버튼 그만 눌러라! 간지럽다!',
      grand: '손님, 버튼을 그만 누르시오. 간지럽소.',
    }),
    host.saysAbout('elevator'),
    guest('저는 계단 역할을 하겠습니다. 먼저 갑니다.', {
      casual: '난 계단 역할 할게. 먼저 간다.',
      shout: '나는 계단이다! 먼저 간다!',
      grand: '나는 계단 역할을 맡겠소. 먼저 가오.',
    }),
    panel.saysAbout('elevator'),
    challenger('문이 열려도 아무도 안 내리네요.', {
      casual: '문이 열려도 아무도 안 내리네.',
      shout: '문 열렸다! 왜 아무도 안 내리냐!',
      grand: '문이 열려도 아무도 내리지 않는구려.',
    }),
    host('명연기였습니다. 특히 엘리베이터가요.', {
      casual: '명연기였어. 특히 엘리베이터가.',
      shout: '명연기다! 엘리베이터가 제일 잘했다!',
      grand: '명연기였소. 특히 엘리베이터가 그랬소.',
    }),
  ],
]
