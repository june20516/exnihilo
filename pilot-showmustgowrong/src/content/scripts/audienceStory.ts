import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const AUDIENCE_STORY_SCRIPTS: ScriptLine[][] = [
  [
    host('관객 사연 시간입니다. 첫 사연, 읽어 드리죠.'),
    host('"남편이 저보다 화분하고 더 많이 얘기해요."'),
    panel('화분은 말을 끊지 않잖아요.'),
    guest('식물은 훌륭한 청중입니다. 제 강의도 들었죠.'),
    panel('그 화분 지금 살아 있어요?'),
    guest('…새로 샀습니다.'),
    athlete('남편을 화분에 심어라! 해결이다!'),
    host('{athlete} 선수의 따뜻한 조언이었습니다.'),
    host('사연 주신 분, 저라면 거울과 얘기하겠습니다.'),
    panel('거울도 피곤하겠다.'),
    host('선물로 제 사진이 든 화분을 드립니다!'),
  ],
  [
    host('이번엔 관객 사연! 고민을 시원하게 풀어 드립니다.'),
    host('"상사가 재미없는 농담을 해요. 웃어야 하나요?"'),
    panel('이거 혹시 저희 제작진이 보냈어요?'),
    host('하하! …왜 다들 저를 보십니까?'),
    guest('가짜 웃음에는 얼굴 근육 마흔 개가 듭니다.'),
    panel('어쩐지 여기만 오면 얼굴이 아파요.'),
    athlete('안 웃기면 들어 올려라! 상사를!'),
    guest('그 방법은 퇴직금이 줄어듭니다.'),
    host('결론은, 상사의 농담은 늘 훌륭하다는 겁니다.'),
    panel('사연 주신 분, 도망치세요.'),
    host('다음 사연은 제 칭찬으로 부탁드립니다!'),
  ],
]
