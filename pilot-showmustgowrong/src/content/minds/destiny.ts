import { COMMON_HABITS, COMMON_SENSITIVITIES, withBurstTexts, withSensitivities } from '../commonMind'
import { COMMON_EMOTION_DEFS } from '../emotions'
import { tuned } from '../tuning'
import type { MindDef } from '../types'

/** 데스티니: 화면 밖에 있으면 질투가 쌓여 가장 가까운 사람을 밀치며 끼어든다 */
export const DESTINY_MIND: MindDef = {
  emotions: [
    ...COMMON_EMOTION_DEFS,
    {
      id: 'jealousy',
      name: '질투',
      stageNames: ['질투', '끼어들기 직전'],
      stageLines: ['화면에 나오는 사람을 흘겨본다', '당장이라도 끼어들 기세다'],
      accumulate: '{reasons:에} 샘이 난',
    },
  ],
  sensitivities: withSensitivities(COMMON_SENSITIVITIES, [
    {
      emotion: 'jealousy',
      on: 'situation',
      situation: { kind: 'offScreen' },
      perShowMinute: tuned('mind.destiny.jealousy.offScreen.perShowMinute'),
      fadePerShowMinute: tuned('mind.destiny.jealousy.offScreen.fadePerShowMinute'),
      label: { noun: '남의 분량', clause: '남들만 화면에 나오는 걸 보던' },
    },
    { emotion: 'irritation', on: 'event', kind: 'laughter', scope: 'targetsSelf', amount: 15 },
  ]),
  bursts: {
    ...withBurstTexts({
      irritation: {
        small: {
          line: '눈을 굴리며 "어머, 진짜?" 한다',
          targetLine: '{target:을} 위아래로 훑으며 "어머, 진짜?" 한다',
        },
        big: {
          line: '귀걸이를 빼며 언성을 높인다',
          targetLine: '{target:에게} 귀걸이를 빼며 언성을 높인다',
          intenseLine: '귀걸이를 빼며 욕설을 퍼붓는다! (삐—)',
        },
      },
      excitement: {
        small: { line: '"이거 예고편 각이야!" 하고 손뼉을 친다' },
        big: { line: '제자리에서 돌며 비명 같은 환호를 지른다' },
      },
      anxiety: {
        small: { line: '"내 머리 괜찮아?" 하고 움찔한다' },
        big: { line: '"내 변호사 불러!" 하며 물러난다' },
      },
      boredom: {
        small: { line: '손톱을 탁자에 톡톡 두드린다' },
        big: {
          line: '지난 시즌 얘기를 처음부터 시작한다',
          targetLine: '{target:에게} 다가가 지난 시즌 얘기를 처음부터 시작한다',
        },
      },
    }),
    jealousy: {
      small: {
        action: { pose: 'angry', emits: [{ kind: 'noise', intensity: 1, target: 'none' }] },
        line: '"저도 할 말 있거든요?" 하고 목소리를 높인다',
      },
      big: {
        action: {
          pose: 'angry',
          move: { type: 'dash', toward: 'nearestPerformer', speed: 7 },
          emits: [{ kind: 'noise', intensity: 2, target: 'nearestPerformer' }],
        },
        line: '"비켜 봐요!" 하며 끼어든다',
        targetLine: '{target:을} 밀치며 끼어든다',
      },
    },
  },
  habits: [
    ...COMMON_HABITS,
    {
      id: 'hair',
      line: '머리를 휙 넘긴다',
      recall: '머리를 넘기던',
      noun: '머리 넘기기',
      emote: '💁',
      pose: 'idle',
      weight: 2,
    },
    {
      id: 'selfie',
      line: '몰래 셀카를 찍는다',
      recall: '셀카를 찍던',
      noun: '셀카 소리',
      emote: '🤳',
      pose: 'laugh',
      stir: { kind: 'noise', target: 'none' },
      weight: 2,
      boost: { emotion: 'jealousy', factor: 2 },
      when: [{ kind: 'offScreen' }],
    },
    {
      id: 'sideEye',
      line: '곁눈질한다',
      targetLine: '{target:을} 곁눈질한다',
      recall: '곁눈질하던',
      noun: '곁눈질',
      emote: '🙄',
      pose: 'idle',
      stir: { kind: 'anger', target: 'nearestPerformer' },
      weight: 2,
      boost: { emotion: 'jealousy', factor: 2 },
    },
    {
      id: 'gossip',
      line: '소문을 흘린다',
      targetLine: '{target:에게} 소문을 흘린다',
      recall: '소문을 흘리던',
      noun: '소문',
      emote: '☕',
      pose: 'laugh',
      stir: { kind: 'laughter', target: 'nearestPerformer' },
      weight: 2,
    },
    {
      id: 'excuseMe',
      line: '"뭐라고요?" 하고 손바닥을 내민다',
      targetLine: '{target:에게} "뭐라고요?" 하고 손바닥을 내민다',
      recall: '손바닥을 내밀던',
      noun: '되묻기',
      emote: '✋',
      pose: 'angry',
      stir: { kind: 'anger', target: 'cause' },
      weight: 2,
      respondsTo: { kinds: ['laughter', 'anger'], chance: 0.6 },
    },
  ],
}
