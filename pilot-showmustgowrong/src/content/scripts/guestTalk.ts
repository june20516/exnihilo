import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const GUEST_TALK_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('{guest} 씨, 요즘 어떻게 지내십니까?', {
      casual: '{guest}, 요즘 어떻게 지내?',
      shout: '{guest}! 요즘 어떻게 지내냐! 밥은 먹냐!',
      grand: '{guest}, 요즘 어찌 지내시오?',
    }),
    guest.says,
    panel('질문하고 상관없는 대답인데요?', {
      casual: '질문하고 상관없는 대답인데?',
      shout: '질문이랑 다른 대답이다! 반칙이다!',
      grand: '질문과는 상관없는 대답이구려.',
    }),
    host('본인을 한마디로 표현하신다면요?', {
      casual: '자기를 한마디로 하면 뭐야?',
      shout: '너를 한마디로 말해라! 한마디다!',
      grand: '그대를 한마디로 표현한다면 무엇이오?',
    }),
    guest.says,
    panel.says,
    guest('{panel} 씨는 원래 이렇게 옆에서 거드십니까?', {
      casual: '{panel}, 원래 이렇게 옆에서 거들어?',
      shout: '{panel}! 왜 옆에서 거드냐! 태그 했냐!',
      grand: '{panel}, 본래 이리 옆에서 거드시오?',
    }),
    challenger.says,
    host.says,
    guest.says,
  ],
  [
    hostOpens,
    host('시청자 질문입니다. "{guest} 씨, 후회는 없나요?"', {
      casual: '시청자 질문이야. "{guest} 씨, 후회는 없나요?"',
      shout: '시청자가 물었다! "{guest} 씨, 후회는 없나요?"',
      grand: '시청자의 질문이오. "{guest} 씨, 후회는 없나요?"',
    }),
    guest.says,
    panel('방금 0.5초 망설이셨어요. 제가 셌어요.', {
      casual: '방금 0.5초 망설였어. 내가 셌어.',
      shout: '방금 0.5초 망설였다! 내가 셌다!',
      grand: '방금 0.5초 망설였소. 내 회중시계가 봤소.',
    }),
    guest('망설인 게 아니라 뜸을 들인 겁니다.', {
      casual: '망설인 게 아니라 뜸 들인 거야.',
      shout: '망설인 거 아니다! 뜸 들인 거다!',
      grand: '망설인 게 아니라 뜸을 들인 것이오.',
    }),
    challenger.says,
    host('{panel} 씨가 보기엔 어떤 분 같습니까?', {
      casual: '{panel}, 옆에서 보니까 어떤 사람 같아?',
      shout: '{panel}! 이 사람 어떤 사람 같냐!',
      grand: '{panel}, 그대가 보기엔 어떤 사람 같소?',
    }),
    panel.says,
    guest.says,
    host.says,
    host('{guest} 씨 얘기, 끝이 없군요. 끝내겠습니다.', {
      casual: '{guest} 얘기는 끝이 없네. 여기서 끊자.',
      shout: '{guest} 얘기 길다! 종 쳐라! 끝이다!',
      grand: '{guest}의 얘기는 끝이 없구려. 막을 내리겠소.',
    }),
  ],
]
