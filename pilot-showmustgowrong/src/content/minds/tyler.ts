import { COMMON_HABITS, COMMON_SENSITIVITIES, withBurstTexts, withSensitivities } from '../commonMind'
import { COMMON_EMOTION_DEFS } from '../emotions'
import { tuned } from '../tuning'
import type { MindDef } from '../types'

/** 타일러: 불안이 빨리 쌓인다. 소리, 분노, 어둠에 모두 약하다 */
export const TYLER_MIND: MindDef = {
  emotions: [...COMMON_EMOTION_DEFS],
  baseline: { anxiety: 10 },
  sensitivities: withSensitivities(COMMON_SENSITIVITIES, [
    {
      emotion: 'anxiety',
      on: 'event',
      kind: 'noise',
      scope: 'perceived',
      amount: tuned('mind.tyler.anxiety.noise.amount'),
    },
    {
      emotion: 'anxiety',
      on: 'event',
      kind: 'anger',
      scope: 'perceived',
      amount: tuned('mind.tyler.anxiety.anger.amount'),
    },
    {
      emotion: 'anxiety',
      on: 'event',
      kind: 'darkness',
      scope: 'perceived',
      amount: tuned('mind.tyler.anxiety.darkness.amount'),
    },
    { emotion: 'anxiety', on: 'event', kind: 'impact', scope: 'targetsSelf', amount: 25 },
  ]),
  bursts: withBurstTexts({
    irritation: {
      small: {
        line: '웃는 얼굴로 입술만 깨문다',
        targetLine: '{target:을} 보며 웃는 얼굴로 입술만 깨문다',
      },
      big: {
        line: '"저도 화낼 줄 알아요!" 하고 소리친다',
        targetLine: '{target:에게} "저도 화낼 줄 알아요!" 하고 소리친다',
        intenseLine: '소속사가 금지한 욕설을 퍼붓는다! (삐—)',
      },
    },
    excitement: {
      small: { line: '손 하트를 날리며 웃는다' },
      big: { line: '후렴 안무를 전력으로 춘다' },
    },
    anxiety: {
      small: { line: '"엄마야!" 하고 어깨를 움츠린다' },
      big: { line: '고음으로 비명을 지르며 도망친다' },
    },
    boredom: {
      small: { line: '혼자 박자를 세며 발을 구른다' },
      big: {
        line: '신곡 홍보를 시작한다',
        targetLine: '{target:에게} 다가가 신곡을 불러 준다',
      },
    },
  }),
  habits: [
    ...COMMON_HABITS,
    {
      id: 'heart',
      line: '카메라에 손 하트를 보낸다',
      recall: '손 하트를 보내던',
      noun: '손 하트',
      emote: '🫰',
      pose: 'laugh',
      stir: { kind: 'laughter', target: 'none' },
      weight: 2,
      when: [{ kind: 'onScreen' }],
    },
    {
      id: 'bow',
      line: '허리를 숙여 인사한다',
      targetLine: '{target:에게} 허리를 숙여 인사한다',
      recall: '인사하던',
      noun: '폴더 인사',
      emote: '🙇',
      pose: 'idle',
      weight: 2,
    },
    {
      id: 'sleeve',
      line: '소매를 만지작거린다',
      recall: '소매를 만지던',
      noun: '소매 만지기',
      emote: '🥺',
      pose: 'idle',
      weight: 2,
      boost: { emotion: 'anxiety', factor: 2 },
    },
    {
      id: 'vocal',
      line: '작게 목을 푼다',
      recall: '목을 풀던',
      noun: '발성 연습',
      emote: '🎤',
      pose: 'idle',
      stir: { kind: 'noise', target: 'none' },
      weight: 2,
    },
    {
      id: 'sorry',
      line: '"죄송합니다!" 하고 반사적으로 사과한다',
      targetLine: '{target:에게} "죄송합니다!" 하고 반사적으로 사과한다',
      recall: '사과하던',
      noun: '사과',
      emote: '😰',
      pose: 'panic',
      stir: { kind: 'noise', target: 'cause' },
      weight: 2,
      respondsTo: { kinds: ['anger', 'noise'], chance: 0.6 },
    },
  ],
}
