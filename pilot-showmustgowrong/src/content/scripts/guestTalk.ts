import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const GUEST_TALK_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('{guest} 씨, 요즘 어떻게 지내십니까?'),
    guest.says,
    panel('질문하고 상관없는 대답인데요?'),
    host('본인을 한마디로 표현하신다면요?'),
    guest.says,
    panel.says,
    guest('{panel} 씨는 원래 이렇게 옆에서 거드십니까?'),
    challenger.says,
    host.says,
    guest.says,
  ],
  [
    hostOpens,
    host('시청자 질문입니다. "{guest} 씨, 후회는 없나요?"'),
    guest.says,
    panel('방금 0.5초 망설이셨어요. 제가 셌어요.'),
    guest('망설인 게 아니라 뜸을 들인 겁니다.'),
    challenger.says,
    host('{panel} 씨가 보기엔 어떤 분 같습니까?'),
    panel.says,
    guest.says,
    host.says,
    host('{guest} 씨 얘기, 끝이 없군요. 끝내겠습니다.'),
  ],
]
