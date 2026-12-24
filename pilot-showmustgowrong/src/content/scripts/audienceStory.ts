import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const AUDIENCE_STORY_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host.reads('"남편이 저보다 화분하고 더 많이 얘기해요."'),
    panel('화분은 말을 끊지 않잖아요.', {
      casual: '화분은 말을 안 끊잖아.',
      shout: '화분은 말 안 끊는다! 좋은 녀석이다!',
      grand: '화분은 말을 끊는 법이 없소.',
    }),
    panel.saysAbout('plant'),
    host('{guest} 씨라면 어떻게 하시겠습니까?', {
      casual: '{guest}, 너라면 어떻게 할래?',
      shout: '{guest}! 너라면 어떻게 하냐!',
      grand: '{guest}, 그대라면 어찌하시겠소?',
    }),
    guest.saysAbout('plant'),
    challenger.saysAbout('plant'),
    guest('화분 쪽 얘기도 들어 봐야 공평하죠.', {
      casual: '화분 쪽 얘기도 들어 봐야 공평하지.',
      shout: '화분 얘기도 들어라! 그게 공평하다!',
      grand: '화분의 말도 들어 봐야 공평하오.',
    }),
    host('{challenger} 씨의 조언, 따라 하진 마세요.', {
      casual: '{challenger} 말은 따라 하지 마.',
      shout: '{challenger} 말은 따라 하지 마라! 위험하다!',
      grand: '{challenger}의 조언은 따라 하지 마시오.',
    }),
    host.saysAbout('plant'),
    panel('사연 주신 분, 화분하고 바꾸세요.', {
      casual: '사연 준 사람, 화분하고 바꿔.',
      shout: '사연 준 사람! 화분이랑 바꿔라!',
      grand: '사연 주신 분, 화분과 바꾸시오.',
    }),
  ],
  [
    hostOpens,
    host.reads('"상사가 재미없는 농담을 해요. 웃어야 하나요?"'),
    panel('이거 혹시 저희 제작진이 보냈어요?', {
      casual: '이거 혹시 우리 제작진이 보냈어?',
      shout: '이거 우리 제작진이 보냈냐! 자수해라!',
      grand: '이거 혹시 우리 제작진이 보낸 것이오?',
    }),
    host('…왜 다들 저를 보십니까?', {
      casual: '…왜 다들 나를 봐?',
      shout: '…왜 다 나를 보냐!',
      grand: '…왜 다들 나를 보시오?',
    }),
    guest.saysAbout('badJokes'),
    panel.saysAbout('badJokes'),
    challenger.saysAbout('badJokes'),
    guest('{host} 씨 농담에는 저희가 웃고 있잖습니까.', {
      casual: '{host} 농담에는 우리가 웃어 주잖아.',
      shout: '{host} 농담에는 우리가 웃어 준다!',
      grand: '{host}의 농담에는 우리가 웃어 주지 않소.',
    }),
    host('웃고 계셨던 겁니까? 몰랐습니다.', {
      casual: '웃고 있었던 거야? 몰랐네.',
      shout: '웃고 있었냐! 몰랐다!',
      grand: '웃고 계셨소? 전혀 몰랐소.',
    }),
    host.saysAbout('badJokes'),
    panel('사연 주신 분, 도망치세요.', {
      casual: '사연 준 사람, 도망쳐.',
      shout: '사연 준 사람! 도망쳐라! 뛰어라!',
      grand: '사연 주신 분, 사라지시오. 지금 당장.',
    }),
  ],
]
