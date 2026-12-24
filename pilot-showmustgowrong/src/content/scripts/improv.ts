import type { ScriptLine } from '../types'
import { athlete, guest, host, panel } from './speakers'

export const IMPROV_SCRIPTS: ScriptLine[][] = [
  [
    host('즉석 개그 시간! 제시어는 "병원"입니다!'),
    panel('의사 선생님, 자꾸 제가 텔레비전 같아요.'),
    athlete('껐다 켜라!'),
    panel('{athlete} 선수, 그거 제 대사였어요!'),
    host('순발력이 대단합니다! 다음, {guest} 박사님!'),
    guest('저는 의사입니다. 이건 개그가 아닙니다.'),
    panel('방금 게 제일 웃겼어요.'),
    guest('웃으라고 한 말이 아닙니다.'),
    host('이번엔 제 차례군요. 저는 환자, 병명은 매력!'),
    panel('다행히 완치되셨네요.'),
    athlete('축하한다! 퇴원해라!'),
  ],
  [
    host('즉석 개그 갑니다! 상황은 "고장 난 엘리베이터"!'),
    panel('안녕하세요, 엘리베이터입니다. 저도 내리고 싶어요.'),
    guest('먼저 하중 계산부터 해야 합니다.'),
    athlete('나 때문이냐! 지금 나 때문이라는 거냐!'),
    guest('저는 숫자를 말했을 뿐입니다.'),
    host('저는 갇혀도 품위를 잃지 않는 신사 역입니다.'),
    panel('손님, 거울 그만 보시고 버튼 좀 눌러 주세요.'),
    host('이 거울, 조명이 아주 훌륭한데요?'),
    athlete('문은 내가 연다! 손으로 연다!'),
    panel('엘리베이터 살려! 저 아직 할부 남았어요!'),
    host('명연기였습니다. 특히 제가요.'),
  ],
]
