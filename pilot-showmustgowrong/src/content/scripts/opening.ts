import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const OPENING_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('먼저 패널, {panel} 씨입니다.', {
      casual: '먼저 패널은 {panel}. 인사해.',
      shout: '패널이다! {panel}! 일어나라!',
      grand: '먼저 패널석의 {panel}, 등장이오!',
    }),
    panel.says,
    host('오늘의 게스트, {guest} 씨도 나와 계십니다!', {
      casual: '오늘 게스트는 {guest}. 벌써 와 있어.',
      shout: '게스트도 왔다! {guest}! 박수 쳐라!',
      grand: '오늘의 귀한 손님, {guest}도 납시었소!',
    }),
    guest.says,
    panel('소개가 짧은 걸 보니 섭외비도 짧았네요.', {
      casual: '소개가 짧네. 섭외비도 짧았나 봐.',
      shout: '소개가 짧다! 돈도 짧았다!',
      grand: '소개가 짧구려. 섭외비도 짧았던 게요.',
    }),
    host('그리고 도전자, {challenger} 씨!', {
      casual: '그리고 도전자, {challenger}.',
      shout: '도전자 나와라! {challenger}!',
      grand: '그리고 도전자, {challenger}! 두둥!',
    }),
    challenger.says,
    guest('도전자는 뭘 도전하는 거죠?', {
      casual: '도전자는 뭘 도전하는 건데?',
      shout: '도전자는 뭐에 도전하냐! 나도 하자!',
      grand: '도전자는 대체 무엇에 도전하는 것이오?',
    }),
    challenger('그건 저도 방금 들었습니다.', {
      casual: '그건 나도 방금 들었어.',
      shout: '몰라! 나도 방금 들었다!',
      grand: '그건 나도 방금 들었소.',
    }),
    host.says,
  ],
  [
    hostOpens,
    host('생방송입니다. 되감기도 편집도 없습니다.', {
      casual: '생방송이야. 되감기도 편집도 없어.',
      shout: '생방송이다! 되감기 없다! 편집도 없다!',
      grand: '생방송이오. 되감는 마술은 준비 못 했소.',
    }),
    panel('그 말 들으니까 갑자기 집에 가고 싶네요.', {
      casual: '그 말 들으니까 갑자기 집에 가고 싶네.',
      shout: '그 말 들으니 집에 가고 싶다!',
      grand: '그 말을 들으니 문득 집에 가고 싶구려.',
    }),
    panel.says,
    host('{guest} 씨, 첫 생방송 소감은요?', {
      casual: '{guest}, 첫 생방송 소감은 어때?',
      shout: '{guest}! 첫 생방송 소감 말해라! 짧게!',
      grand: '{guest}, 첫 생방송 소감을 들려주시오.',
    }),
    guest.says,
    guest('소감이 끝났는데 왜 아직 카메라가 저를 보죠?', {
      casual: '소감 끝났는데 카메라가 왜 아직 날 보지?',
      shout: '소감 끝났다! 카메라 왜 아직 나를 보냐!',
      grand: '소감은 끝났소. 왜 카메라가 아직 날 보시오?',
    }),
    host('{challenger} 씨는 각오가 남다르시다고요?', {
      casual: '{challenger}, 각오가 남다르다며?',
      shout: '{challenger}! 각오가 남다르다고 들었다!',
      grand: '{challenger}, 각오가 남다르다 들었소만?',
    }),
    challenger.says,
    host.says,
    host('자, 30분만 무사히 가 봅시다. 30분만요.', {
      casual: '자, 30분만 무사히 가 보자고. 딱 30분만.',
      shout: '30분만 버티자! 30분이다! 할 수 있다!',
      grand: '자, 30분만 무사히 가 봅시다. 주문을 외우겠소.',
    }),
  ],
]
