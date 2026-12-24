import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const EXPOSE_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('{guest} 씨, 제보가 하나 들어왔습니다.', {
      casual: '{guest}, 제보가 하나 들어왔어.',
      shout: '{guest}! 제보다! 들어왔다!',
      grand: '{guest}, 제보가 하나 들어왔소.',
    }),
    guest('저는 아무것도 안 했습니다. 어제는 더더욱요.', {
      casual: '난 아무것도 안 했어. 어제는 더 안 했고.',
      shout: '난 아무것도 안 했다! 어제는 더 안 했다!',
      grand: '나는 결백하오. 어제는 더더욱 결백했소.',
    }),
    guest.says,
    panel('아직 내용도 안 읽었는데요?', {
      casual: '아직 내용도 안 읽었는데?',
      shout: '아직 내용 안 읽었다! 수상하다!',
      grand: '아직 내용도 안 읽었소만?',
    }),
    panel.says,
    host('{challenger} 씨도 뭔가 아는 눈치인데요?', {
      casual: '{challenger}, 뭔가 아는 눈치인데?',
      shout: '{challenger}! 너 뭐 안다! 눈이 말한다!',
      grand: '{challenger}, 그대도 뭔가 아는 눈치구려.',
    }),
    challenger.says,
    guest('이제 {host} 씨 차례 아닙니까?', {
      casual: '이제 {host} 차례 아니야?',
      shout: '이제 {host} 차례다! 도망 못 간다!',
      grand: '이제 {host}의 차례가 아니오?',
    }),
    host.says,
    host('아, 시간이 벌써 이렇게 됐군요!', {
      casual: '어, 시간이 벌써 이렇게 됐네.',
      shout: '시간 다 됐다! 진짜다! 시계 봐라!',
      grand: '아, 시간이 감쪽같이 사라졌구려!',
    }),
  ],
  [
    hostOpens,
    panel('저는 벌써 등에 땀이 나는데요.', {
      casual: '난 벌써 등에 땀이 나.',
      shout: '벌써 등에 땀 난다! 운동 아니다!',
      grand: '나는 벌써 등에 땀이 흐르오.',
    }),
    host('첫 폭로는 {guest} 씨 대기실 얘기입니다!', {
      casual: '첫 폭로는 {guest}네 대기실 얘기야.',
      shout: '첫 폭로다! {guest} 대기실 얘기다!',
      grand: '첫 폭로는 {guest}의 대기실 이야기요!',
    }),
    guest.says,
    challenger('저도 봤습니다. 못 본 척하느라 힘들었어요.', {
      casual: '나도 봤어. 못 본 척하느라 힘들었지.',
      shout: '나도 봤다! 못 본 척 힘들었다!',
      grand: '나도 보았소. 못 본 척하느라 힘들었소.',
    }),
    challenger.says,
    guest('{challenger} 씨, 우리 비밀이라고 했잖아요!', {
      casual: '{challenger}, 우리 비밀이라고 했잖아.',
      shout: '{challenger}! 비밀이라고 했다! 약속했다!',
      grand: '{challenger}, 우리만의 비밀이라 하지 않았소!',
    }),
    panel.says,
    guest.says,
    host.says,
    panel('방금 게 오늘 제일 큰 거짓말이에요.', {
      casual: '방금 게 오늘 제일 큰 거짓말이야.',
      shout: '방금 게 오늘 제일 큰 거짓말이다!',
      grand: '방금 것이 오늘 가장 큰 거짓말이오.',
    }),
  ],
]
