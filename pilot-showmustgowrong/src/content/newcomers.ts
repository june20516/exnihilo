import { CHET_MIND } from './minds/chet'
import { DESTINY_MIND } from './minds/destiny'
import { TYLER_MIND } from './minds/tyler'
import { VASQUEZ_MIND } from './minds/vasquez'
import { tuned } from './tuning'
import type { ActionDef, PersonDef } from './types'
import { CHET_LINES } from './voices/chet'
import { DESTINY_LINES } from './voices/destiny'
import { TYLER_LINES } from './voices/tyler'
import { VASQUEZ_LINES } from './voices/vasquez'

/**
 * 그림을 기다리는 새 출연자(섭외 spec 5절). 화면은 포즈 그림이 없는 사람을 그리지 못하므로,
 * 그림이 생기면 people.ts의 PEOPLE에 넣는다. 성격과 대사는 이미 엔진과 콘텐츠 검사를 거친다.
 */

/** 과거 시즌의 분량을 잊지 못한 리얼리티 스타 */
export const DESTINY: PersonDef = {
  id: 'destiny',
  name: '데스티니 브룩스',
  shortName: '데스티니',
  color: '#EC4899',
  bio: '분량에 목숨 거는 리얼리티 스타',
  tendency: '화면 밖에 있으면 질투가 쌓여 가장 가까운 사람을 밀치며 끼어듦',
  presence: 2,
  tolerance: 'normal',
  weight: 'normal',
  tags: [],
  misfire: 'overdo',
  mind: DESTINY_MIND,
  lines: DESTINY_LINES,
  reactions: [],
  directives: [
    {
      id: 'cutIn',
      label: '끼어드세요',
      expect: '참던 질투를 쌓인 만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'jealousy' },
    },
    {
      id: 'promiseScreenTime',
      label: '분량 챙겨 드릴게요',
      expect: '머리를 매만지며 질투를 가라앉힌다',
      effect: { kind: 'soothe', emotion: 'jealousy', action: { pose: 'laugh', emits: [] } },
    },
  ],
}

/** 온몸이 흉터인 전직 스턴트맨. 부딪힌 충격을 옆 사람에게 넘긴다 */
export const CHET: PersonDef = {
  id: 'chet',
  name: '쳇 대니얼스',
  shortName: '쳇',
  color: '#EAB308',
  bio: '안 부러진 뼈가 없는 전직 스턴트맨',
  tendency: '충돌을 받으면 과장되게 날아가 다른 사람과 부딪힘. 지시가 엇나가지 않음',
  presence: 1,
  tolerance: 'max',
  weight: 'normal',
  tags: [],
  misfire: 'never',
  mind: CHET_MIND,
  lines: CHET_LINES,
  reactions: [
    {
      trigger: { kind: 'impact', min: 1, scope: 'targetsSelf' },
      action: {
        pose: 'flying',
        move: { type: 'leap', toward: 'nearestPerformer', speed: 8 },
        emits: [],
      },
    },
  ],
  directives: [
    {
      id: 'stunt',
      label: '스턴트 보여 주세요',
      expect: '들뜬 흥분을 쌓인 만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'excitement' },
    },
  ],
}

const SCREAM_AND_RUN: ActionDef = {
  pose: 'panic',
  move: { type: 'flee', toward: 'cause', speed: 6 },
  emits: [{ kind: 'noise', intensity: 2, target: 'none' }],
}

/** 무대 밖에서는 겁이 많은 20대 아이돌 */
export const TYLER: PersonDef = {
  id: 'tyler',
  name: '타일러 킴',
  shortName: '타일러',
  color: '#38BDF8',
  bio: '무대 밖에선 겁이 많은 20대 아이돌',
  tendency: '불안이 빨리 쌓임. 어둠이나 소음 3이면 비명을 지르며 도망',
  presence: 3,
  tolerance: 'low',
  weight: 'light',
  tags: [],
  misfire: 'awkward',
  mind: TYLER_MIND,
  lines: TYLER_LINES,
  reactions: [
    { trigger: { kind: 'darkness', min: 1, scope: 'perceived' }, action: SCREAM_AND_RUN },
    { trigger: { kind: 'noise', min: 3, scope: 'perceived' }, action: SCREAM_AND_RUN },
  ],
  directives: [
    {
      id: 'highNote',
      label: '고음 한번 질러 주세요',
      expect: '참던 불안을 쌓인 만큼 비명으로 터뜨린다',
      effect: { kind: 'release', emotion: 'anxiety' },
    },
    {
      id: 'breathe',
      label: '심호흡하세요',
      expect: '눈을 감고 불안을 가라앉힌다',
      effect: { kind: 'soothe', emotion: 'anxiety', action: { pose: 'idle', emits: [] } },
    },
  ],
}

/** 물약의 정체를 말하지 않는 마술사. 화면에 있으면 약물 게이지가 오른다 */
export const VASQUEZ: PersonDef = {
  id: 'vasquez',
  name: '그레이트 바스케스',
  shortName: '바스케스',
  color: '#6366F1',
  bio: '물약의 정체를 말하지 않는 마술사',
  tendency: '클로즈업을 받으면 의욕이 쌓여 소품을 날림. 화면에 있으면 약물 게이지가 오름',
  presence: 2,
  tolerance: 'low',
  weight: 'normal',
  tags: [],
  misfire: 'overdo',
  onAirGaugePerSecond: { drugs: tuned('mind.vasquez.drugs.perSecond') },
  mind: VASQUEZ_MIND,
  lines: VASQUEZ_LINES,
  reactions: [],
  directives: [
    {
      id: 'grandTrick',
      label: '대마술 보여 주세요',
      expect: '참던 의욕을 쌓인 만큼 터뜨린다',
      effect: { kind: 'release', emotion: 'showmanship' },
    },
    {
      id: 'putAway',
      label: '소품 내려놓으세요',
      expect: '소매를 정리하며 의욕을 가라앉힌다',
      effect: { kind: 'soothe', emotion: 'showmanship', action: { pose: 'idle', emits: [] } },
    },
  ],
}

export const NEWCOMERS: readonly PersonDef[] = [DESTINY, CHET, TYLER, VASQUEZ]
