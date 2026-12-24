import type { ScriptLine } from '../types'
import { challenger, guest, host, hostOpens, panel } from './speakers'

export const AUDIENCE_STORY_SCRIPTS: ScriptLine[][] = [
  [
    hostOpens,
    host('"남편이 저보다 화분하고 더 많이 얘기해요."'),
    panel('화분은 말을 끊지 않잖아요.'),
    panel.saysAbout('plant'),
    host('{guest} 씨라면 어떻게 하시겠습니까?'),
    guest.saysAbout('plant'),
    challenger.saysAbout('plant'),
    guest('화분 쪽 얘기도 들어 봐야 공평하죠.'),
    host('{challenger} 씨의 조언, 따라 하진 마세요.'),
    host.saysAbout('plant'),
    panel('사연 주신 분, 화분하고 바꾸세요.'),
  ],
  [
    hostOpens,
    host('"상사가 재미없는 농담을 해요. 웃어야 하나요?"'),
    panel('이거 혹시 저희 제작진이 보냈어요?'),
    host('…왜 다들 저를 보십니까?'),
    guest.saysAbout('badJokes'),
    panel.saysAbout('badJokes'),
    challenger.saysAbout('badJokes'),
    guest('{host} 씨 농담에는 저희가 웃고 있잖습니까.'),
    host('웃고 계셨던 겁니까? 몰랐습니다.'),
    host.saysAbout('badJokes'),
    panel('사연 주신 분, 도망치세요.'),
  ],
]
