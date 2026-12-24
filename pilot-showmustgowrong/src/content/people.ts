import { JUNE_MIND } from './minds/june'
import { MO_MIND } from './minds/mo'
import { OKAFOR_MIND } from './minds/okafor'
import { PRIYA_MIND } from './minds/priya'
import { REX_MIND } from './minds/rex'
import { CHET, DESTINY, TYLER, VASQUEZ } from './newcomers'
import { ATHLETE_TAG, type ActionDef, type PersonDef } from './types'
import { JUNE_LINES } from './voices/june'
import { MO_LINES } from './voices/mo'
import { OKAFOR_LINES } from './voices/okafor'
import { PRIYA_LINES } from './voices/priya'
import { REX_LINES } from './voices/rex'

/**
 * 섭외할 수 있는 사람들. 성격은 반응과 지시, 대사 데이터로만 표현한다.
 * 자리(MC, 패널 등)는 섭외할 때 정하므로 여기에는 자기 감정을 다루는 지시만 둔다.
 */

const BODY_SLAM: ActionDef = {
  pose: 'angry',
  move: { type: 'leap', toward: 'cause', speed: 8 },
  emits: [],
}

/** 프라임타임 앵커였다가 생방송 욕설로 강등된 진행자. 점화 */
export const REX: PersonDef = {
  id: 'rex',
  name: '렉스 캘러웨이',
  shortName: '렉스',
  color: '#EF4444',
  bio: '생방송 욕설로 강등된 전직 간판 앵커',
  tendency:
    '화면 밖에 오래 있으면 주목 욕구가 쌓여 카메라로 돌진. 비웃음엔 짜증',
  presence: 3,
  tolerance: 'high',
  weight: 'normal',
  tags: [],
  misfire: 'overdo',
  mind: REX_MIND,
  lines: REX_LINES,
  reactions: [],
  directives: [
    {
      id: 'stepUp',
      label: '카메라 앞으로 나오세요',
      expect: '송출 화면 안으로 걸어 들어가 소음 1',
      effect: {
        kind: 'soothe',
        emotion: 'attention',
        action: {
          pose: 'idle',
          move: { type: 'walk', toward: 'onAirFrame', speed: 4 },
          emits: [{ kind: 'noise', intensity: 1, target: 'none' }],
        },
      },
    },
  ],
}

/** 웃음을 못 참아 TV에서 잘린 스탠드업 코미디언. 증폭 */
export const PRIYA: PersonDef = {
  id: 'priya',
  name: '프리야 네어',
  shortName: '프리야',
  color: '#A855F7',
  bio: '웃음을 못 참아 잘린 코미디언',
  tendency: '웃음 1↑ 인지하면 웃음 +1로 키움. 소음 3이면 웃음 2',
  presence: 2,
  tolerance: 'normal',
  weight: 'light',
  tags: [],
  misfire: 'overdo',
  mind: PRIYA_MIND,
  lines: PRIYA_LINES,
  reactions: [
    {
      trigger: { kind: 'laughter', min: 1, scope: 'perceived' },
      action: {
        pose: 'laugh',
        emits: [{ kind: 'laughter', intensity: 'causePlusOne', target: 'cause' }],
      },
    },
    {
      trigger: { kind: 'noise', min: 3, scope: 'perceived' },
      action: { pose: 'laugh', emits: [{ kind: 'laughter', intensity: 2, target: 'cause' }] },
    },
  ],
  directives: [
    {
      id: 'laughBig',
      label: '크게 웃어 주세요',
      expect: '참던 웃음을 흥분만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'excitement' },
    },
  ],
}

/** 온라인에서 박사 학위를 산 자칭 전문가. 변환 */
export const OKAFOR: PersonDef = {
  id: 'okafor',
  name: '제럴드 오카포 박사',
  shortName: '오카포',
  color: '#14B8A6',
  bio: '학위를 온라인으로 산 자칭 전문가',
  tendency: '자기를 향한 웃음·분노에 짜증이 쌓여 기여가 큰 사람에게 버럭',
  presence: 1,
  tolerance: 'low',
  weight: 'normal',
  tags: [],
  misfire: 'awkward',
  mind: OKAFOR_MIND,
  lines: OKAFOR_LINES,
  reactions: [],
  directives: [
    {
      id: 'rebut',
      label: '반박하세요',
      expect: '참던 짜증을 쌓인 만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'irritation' },
    },
    {
      id: 'calmDown',
      label: '진정하세요',
      expect: '자리에서 숨을 고른다',
      effect: {
        kind: 'soothe',
        emotion: 'irritation',
        action: { pose: 'idle', emits: [] },
      },
    },
  ],
}

/** 링 습관이 남은 사모아계 전직 레슬러. 폭탄 */
export const MO: PersonDef = {
  id: 'mo',
  name: '"마운틴" 모 타비타',
  shortName: '모',
  color: '#F97316',
  bio: '링 습관이 남은 전직 레슬러',
  tendency: '분노·소음·충돌에 흥분이 쌓여 바디슬램. 충돌을 받으면 바로 바디슬램',
  presence: 2,
  tolerance: 'normal',
  weight: 'heavy',
  tags: [ATHLETE_TAG],
  misfire: 'overdo',
  mind: MO_MIND,
  lines: MO_LINES,
  openers: {
    host: {
      summary: '{host:이} 진행 대신 힘 자랑으로 연다',
      action: { pose: 'angry', emits: [{ kind: 'noise', intensity: 2, target: 'none' }] },
    },
  },
  reactions: [
    {
      trigger: { kind: 'impact', min: 1, scope: 'targetsSelf' },
      action: BODY_SLAM,
    },
  ],
  directives: [
    {
      id: 'flex',
      label: '힘 자랑 해 주세요',
      expect: '끓어오른 흥분을 쌓인 만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'excitement' },
    },
  ],
}

/** 추첨으로 출연권을 얻은 40년 애청자. 안정. 다치면 폭력성 2배 */
export const JUNE: PersonDef = {
  id: 'june',
  name: '준 휘태커 할머니',
  shortName: '준',
  color: '#22C55E',
  bio: '추첨으로 나온 40년 애청자',
  tendency: '정적이면 수다 욕구가 쌓여 옛날이야기. 소음 3이면 놀라 넘어짐',
  presence: 3,
  tolerance: 'max',
  weight: 'light',
  tags: [],
  misfire: 'awkward',
  hitViolenceMultiplier: 2,
  mind: JUNE_MIND,
  lines: JUNE_LINES,
  openers: {
    challenger: {
      summary: '{challenger:이} 도발 대신 옛날이야기로 웃긴다',
      action: { pose: 'laugh', emits: [{ kind: 'laughter', intensity: 1, target: 'none' }] },
    },
  },
  reactions: [
    {
      trigger: { kind: 'noise', min: 3, scope: 'perceived' },
      action: { pose: 'fallen', move: { type: 'leap', toward: 'none', speed: 2 }, emits: [] },
    },
  ],
  directives: [
    {
      id: 'story',
      label: '옛날이야기 해 주세요',
      expect: '참던 수다를 쌓인 만큼 풀어놓는다',
      effect: { kind: 'release', emotion: 'chatter' },
    },
    {
      id: 'stepUp',
      label: '카메라 앞으로 나오세요',
      expect: '송출 화면 안으로 천천히 걸어 들어가 패널을 들뜨게 한다',
      effect: {
        kind: 'goad',
        target: { tag: 'panel' },
        emotion: 'excitement',
        action: {
          pose: 'idle',
          move: { type: 'walk', toward: 'onAirFrame', speed: 2 },
          emits: [],
        },
      },
    },
  ],
}

export const PEOPLE: readonly PersonDef[] = [
  REX,
  PRIYA,
  OKAFOR,
  MO,
  JUNE,
  DESTINY,
  CHET,
  TYLER,
  VASQUEZ,
]
