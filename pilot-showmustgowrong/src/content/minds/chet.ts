import { COMMON_HABITS, COMMON_SENSITIVITIES, withBurstTexts, withSensitivities } from '../commonMind'
import { COMMON_EMOTION_DEFS } from '../emotions'
import { tuned } from '../tuning'
import type { MindDef } from '../types'

const CHET_BURSTS = withBurstTexts({
  irritation: {
    small: {
      line: '"그건 안전 수칙 위반이야" 하고 중얼댄다',
      targetLine: '{target:에게} "그건 안전 수칙 위반이야" 하고 중얼댄다',
    },
    big: {
      line: '보호대를 벗어 던지며 화를 낸다',
      targetLine: '{target:에게} 보호대를 벗어 던지며 화를 낸다',
      intenseLine: '보호대를 벗어 던지며 욕설을 퍼붓는다! (삐—)',
    },
  },
  excitement: {
    small: { line: '엄지를 치켜들고 껄껄 웃는다' },
  },
  anxiety: {
    small: { line: '"매트 어디 있어?" 하고 두리번거린다' },
    big: { line: '"이건 대본에 없었어!" 하며 뒤로 구른다' },
  },
  boredom: {
    small: { line: '무릎을 우두둑거리며 푼다' },
    big: {
      line: '부러진 뼈를 순서대로 읊는다',
      targetLine: '{target:에게} 다가가 흉터를 보여 준다',
    },
  },
})

/** 쳇: 부딪힐수록 신이 난다. 흥분이 터지면 시키지 않은 스턴트를 한다 */
export const CHET_MIND: MindDef = {
  emotions: [...COMMON_EMOTION_DEFS],
  sensitivities: withSensitivities(COMMON_SENSITIVITIES, [
    {
      emotion: 'excitement',
      on: 'event',
      kind: 'impact',
      scope: 'targetsSelf',
      amount: tuned('mind.chet.excitement.impact.amount'),
    },
    { emotion: 'irritation', on: 'event', kind: 'impact', scope: 'targetsSelf', amount: 2 },
    { emotion: 'anxiety', on: 'event', kind: 'impact', scope: 'targetsSelf', amount: 2 },
  ]),
  bursts: {
    ...CHET_BURSTS,
    excitement: {
      ...CHET_BURSTS.excitement,
      big: {
        action: {
          pose: 'flying',
          move: { type: 'leap', toward: 'nearestPerformer', speed: 7 },
          emits: [{ kind: 'noise', intensity: 1, target: 'none' }],
        },
        line: '시키지도 않은 공중제비를 돈다',
        targetLine: '{target} 쪽으로 공중제비를 돈다',
      },
    },
  },
  habits: [
    ...COMMON_HABITS,
    {
      id: 'stretch',
      line: '낙법 자세를 연습한다',
      recall: '낙법을 연습하던',
      noun: '낙법 연습',
      emote: '🤸',
      pose: 'idle',
      weight: 2,
      boost: { emotion: 'excitement', factor: 2 },
    },
    {
      id: 'pads',
      line: '무릎 보호대를 탁탁 두드린다',
      recall: '보호대를 두드리던',
      noun: '보호대 소리',
      emote: '🦵',
      pose: 'idle',
      stir: { kind: 'noise', target: 'none' },
      weight: 2,
    },
    {
      id: 'ceiling',
      line: '천장 높이를 눈으로 잰다',
      recall: '천장을 재던',
      noun: '천장 재기',
      emote: '📏',
      pose: 'idle',
      weight: 2,
    },
    {
      id: 'thumbsUp',
      line: '엄지를 치켜든다',
      targetLine: '{target:에게} 엄지를 치켜든다',
      recall: '엄지를 들던',
      noun: '엄지 척',
      emote: '👍',
      pose: 'laugh',
      stir: { kind: 'laughter', target: 'nearestPerformer' },
      weight: 2,
    },
    {
      id: 'shrugOff',
      line: '"이 정도는 준비 운동이지" 하고 턴다',
      recall: '먼지를 털던',
      noun: '허세',
      emote: '😎',
      pose: 'laugh',
      stir: { kind: 'laughter', target: 'cause' },
      weight: 2,
      respondsTo: { kinds: ['laughter', 'anger'], chance: 0.5 },
    },
  ],
}
