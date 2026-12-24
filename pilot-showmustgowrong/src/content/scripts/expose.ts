import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const EXPOSE_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('{guest} 씨, 제보가 하나 들어왔습니다.'),
    guest('저는 아무것도 안 했습니다. 어제는 더더욱요.'),
    guest.says,
    panel('아직 내용도 안 읽었는데요?'),
    panel.says,
    host('{challenger} 씨도 뭔가 아는 눈치인데요?'),
    challenger.says,
    guest('이제 {host} 씨 차례 아닙니까?'),
    host.says,
    host('아, 시간이 벌써 이렇게 됐군요!'),
  ],
  [
    hostOpens,
    panel('떨리는 건 {host} 씨 손 같은데요.'),
    host('첫 폭로는 {guest} 씨 대기실 얘기입니다!'),
    guest.says,
    challenger('저도 봤습니다. 못 본 척하느라 힘들었어요.'),
    challenger.says,
    guest('{challenger} 씨, 우리 비밀이라고 했잖아요!'),
    panel.says,
    guest.says,
    host.says,
    panel('방금 게 오늘 제일 큰 거짓말이에요.'),
  ],
]
