import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const OPENING_SCRIPTS: ScriptLine[][] = [
  [
    host('안녕하십니까! 한밤의 토크쇼, {host}입니다!'),
    host('오늘도 이 얼굴을 기다리셨죠? 저도 그랬습니다.'),
    panel('본인 얼굴을요?'),
    host('패널 {panel} 씨, 벌써부터 활기차네요.'),
    panel('네, 출연료만큼만요.'),
    host('게스트는 세계적인 권위자, {guest} 박사님!'),
    guest('정확히는, 세계가 아직 인정하지 않은 권위자죠.'),
    panel('그건 그냥 권위자가 아닌 거 아니에요?'),
    host('그리고 링 위의 거대한 산, {athlete} 선수!'),
    athlete('산이 왔다! 의자는 튼튼한가!'),
    host('…의자는 저희가 하나 더 준비했습니다.'),
  ],
  [
    host('전국의 시청자 여러분! 한밤의 토크쇼 시작합니다!'),
    host('생방송입니다. 제가 가장 사랑하고, 두려워하는 말이죠.'),
    panel('지난번 생방송 때 욕하셨잖아요.'),
    host('그건 감탄사였습니다. 법원도 인정했고요.'),
    guest('언어학적으로는 욕설이 맞습니다.'),
    host('{guest} 박사님, 소개도 안 했는데 벌써 말씀을!'),
    guest('지식은 순서를 기다리지 않습니다.'),
    athlete('나는 기다렸다! 대기실 간식 다 먹었다!'),
    host('{athlete} 선수까지, 오늘 출연진이 아주 든든합니다.'),
    panel('든든한 건 간식 드신 분뿐인데요.'),
    host('자, 30분만 무사히 가 봅시다. 30분만요.'),
  ],
]
