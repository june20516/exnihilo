import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const ARM_WRESTLING_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('오늘의 도전자, {challenger} 씨 나와 주세요!', {
      casual: '오늘의 도전자 {challenger}, 이리 나와 봐.',
      shout: '도전자 {challenger}! 앞으로 나와라!',
      grand: '오늘의 도전자 {challenger}, 앞으로 나오시오!',
    }),
    challenger.says,
    host('상대는… 다들 왜 신발 끈을 묶으시죠?', {
      casual: '상대는… 다들 왜 신발 끈을 묶어?',
      shout: '상대는… 왜 다 신발 끈 묶냐! 도망가냐!',
      grand: '상대는… 다들 왜 신발 끈을 묶고 계시오?',
    }),
    panel.says,
    guest('저는 심판을 보겠습니다. 멀리서요.', {
      casual: '난 심판 볼게. 멀리서.',
      shout: '나는 심판이다! 멀리서 본다!',
      grand: '나는 심판을 보겠소. 아주 멀리서.',
    }),
    challenger.says,
    guest.says,
    panel('탁자가 벌써 떨고 있는데요?', {
      casual: '탁자가 벌써 떨고 있는데?',
      shout: '탁자가 벌써 떤다! 겁먹었다!',
      grand: '탁자가 벌써 떨고 있소. 내 마술이 아니오.',
    }),
    host('{challenger} 씨, 살살 부탁드립니다. 탁자가 빌린 겁니다.', {
      casual: '{challenger}, 살살 해. 탁자 빌린 거야.',
      shout: '{challenger}! 살살 해라! 탁자 빌렸다!',
      grand: '{challenger}, 살살 부탁하오. 빌린 탁자라오.',
    }),
    host.says,
  ],
  [
    hostOpens,
    host('상품은 방송국 구내식당 식권 한 장입니다.', {
      casual: '상품은 구내식당 식권 한 장이야.',
      shout: '상품이다! 구내식당 식권! 한 장이다!',
      grand: '상품은 구내식당 식권 한 장이오. 진품이오.',
    }),
    panel('지면 두 장이래요.', {
      casual: '지면 두 장이래.',
      shout: '지면 두 장이다!',
      grand: '지면 두 장이라 하오.',
    }),
    challenger.says,
    guest.says,
    host('{guest} 씨도 한번 겨뤄 보시죠?', {
      casual: '{guest}, 한번 겨뤄 볼래?',
      shout: '{guest}! 너도 붙어라!',
      grand: '{guest}, 그대도 한번 겨뤄 보시겠소?',
    }),
    guest('제 팔은 오늘 비번입니다.', {
      casual: '내 팔은 오늘 비번이야.',
      shout: '내 팔은 오늘 비번이다!',
      grand: '내 팔은 오늘 비번이라오.',
    }),
    challenger('비번인 팔이 제일 약하죠.', {
      casual: '비번인 팔이 제일 약하지.',
      shout: '비번인 팔이 제일 약하다!',
      grand: '비번인 팔이 가장 약한 법이오.',
    }),
    panel.says,
    challenger.says,
    host.says,
  ],
]
