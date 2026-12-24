import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const ARM_WRESTLING_SCRIPTS: ScriptLine[][] = [
  [
    host('드디어 팔씨름 대결! 챔피언은 {athlete} 선수!'),
    athlete('누구냐! 한꺼번에 와도 된다!'),
    host('도전자는… 다들 왜 신발 끈을 묶으시죠?'),
    panel('저는 병뚜껑도 못 따요. 진심이에요.'),
    guest('팔씨름은 힘이 아니라 지렛대 원리입니다.'),
    host('그럼 {guest} 박사님이 도전하시는 걸로!'),
    guest('원리를 안다고 했지, 하겠다고는 안 했습니다.'),
    athlete('박사! 손을 다오! 살살 부수겠다!'),
    panel('"살살"이랑 "부순다"가 같이 있는데요?'),
    guest('제 손은 집필 도구라 보험이 안 됩니다.'),
    host('저는 심판이라 아쉽습니다. 정말 아쉽습니다.'),
  ],
  [
    host('팔씨름 대결 시간입니다! 탁자는 새것으로 바꿨습니다.'),
    athlete('지난 탁자는 약했다! 정신력이 약했다!'),
    panel('탁자 정신력까지 보시는구나.'),
    host('상품은 저의 친필 사인입니다. 탐나시죠?'),
    athlete('필요 없다! 고기를 다오!'),
    panel('저는 기권할게요. 사인 때문은 아니고요. 아니, 맞아요.'),
    guest('통계상 먼저 웃는 쪽이 집니다.'),
    panel('그럼 전 태어날 때부터 졌네요.'),
    host('{athlete} 선수, 이기는 비결이 있습니까?'),
    athlete('상대 손을 잡는다! 안 놓는다! 끝이다!'),
    host('인생 조언으로도 손색이 없군요.'),
  ],
]
