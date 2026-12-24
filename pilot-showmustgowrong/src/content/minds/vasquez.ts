import { COMMON_HABITS, COMMON_SENSITIVITIES, withBurstTexts, withSensitivities } from '../commonMind'
import { COMMON_EMOTION_DEFS } from '../emotions'
import { tuned } from '../tuning'
import type { MindDef } from '../types'

/** 바스케스: 클로즈업을 받으면 의욕이 쌓이고, 터지면 마술 소품이 날아간다 */
export const VASQUEZ_MIND: MindDef = {
  emotions: [
    ...COMMON_EMOTION_DEFS,
    {
      id: 'showmanship',
      name: '의욕',
      stageNames: ['손이 근질', '대마술 직전'],
      stageLines: ['소매 속을 뒤적인다', '대마술을 준비한다'],
      accumulate: '{reasons:에} 의욕이 넘친',
    },
  ],
  sensitivities: withSensitivities(COMMON_SENSITIVITIES, [
    {
      emotion: 'showmanship',
      on: 'situation',
      situation: { kind: 'closeUp' },
      perShowMinute: tuned('mind.vasquez.showmanship.closeUp.perShowMinute'),
      label: { noun: '클로즈업', clause: '카메라를 독차지한' },
    },
    { emotion: 'irritation', on: 'event', kind: 'laughter', scope: 'targetsSelf', amount: 20 },
  ]),
  bursts: {
    ...withBurstTexts({
      irritation: {
        small: {
          line: '콧수염을 비틀며 혀를 찬다',
          targetLine: '{target:을} 보며 콧수염을 비틀고 혀를 찬다',
        },
        big: {
          line: '망토를 휘날리며 호통친다',
          targetLine: '{target:에게} 망토를 휘날리며 호통친다',
          intenseLine: '주문 대신 욕설을 퍼붓는다! (삐—)',
        },
      },
      excitement: {
        small: { line: '"짠!" 하고 두 팔을 벌리며 웃는다' },
        big: { line: '소매에서 색종이를 터뜨리며 뛰어오른다' },
      },
      anxiety: {
        small: { line: '소매에서 카드를 우수수 떨어뜨린다' },
        big: { line: '"사라져라, 얍!" 하고 직접 뛰어 사라지려 한다' },
      },
      boredom: {
        small: { line: '동전을 튕기다 떨어뜨린다' },
        big: {
          line: '아무도 청하지 않은 카드 마술을 시작한다',
          targetLine: '{target:에게} 다가가 카드를 고르라고 조른다',
        },
      },
    }),
    showmanship: {
      small: {
        action: { pose: 'laugh', emits: [{ kind: 'noise', intensity: 1, target: 'none' }] },
        line: '소매에서 뭔가를 펑 터뜨린다',
      },
      big: {
        action: {
          pose: 'laugh',
          emits: [
            { kind: 'impact', intensity: 2, target: 'nearestPerformer' },
            { kind: 'noise', intensity: 2, target: 'none' },
          ],
        },
        line: '대마술을 하다 소품을 날려 버린다',
        targetLine: '{target:에게} 마술 소품을 날려 버린다',
      },
    },
  },
  habits: [
    ...COMMON_HABITS,
    {
      id: 'mustache',
      line: '콧수염을 매만진다',
      recall: '콧수염을 만지던',
      noun: '콧수염 만지기',
      emote: '🥸',
      pose: 'idle',
      weight: 2,
    },
    {
      id: 'cards',
      line: '카드를 촤르륵 섞는다',
      recall: '카드를 섞던',
      noun: '카드 섞는 소리',
      emote: '🃏',
      pose: 'idle',
      stir: { kind: 'noise', target: 'none' },
      weight: 2,
      boost: { emotion: 'showmanship', factor: 2 },
    },
    {
      id: 'coin',
      line: '귀 뒤에서 동전을 꺼낸다',
      targetLine: '{target}의 귀 뒤에서 동전을 꺼낸다',
      recall: '동전을 꺼내던',
      noun: '동전 마술',
      emote: '🪙',
      pose: 'laugh',
      stir: { kind: 'laughter', target: 'nearestPerformer' },
      weight: 2,
    },
    {
      id: 'potion',
      line: '정체 모를 물약을 홀짝인다',
      recall: '물약을 홀짝이던',
      noun: '물약',
      emote: '🧪',
      pose: 'idle',
      weight: 2,
    },
    {
      id: 'curse',
      line: '손가락을 꼬며 주문을 왼다',
      targetLine: '{target:을} 향해 주문을 왼다',
      recall: '주문을 외던',
      noun: '주문',
      emote: '🪄',
      pose: 'angry',
      stir: { kind: 'anger', target: 'cause' },
      weight: 2,
      respondsTo: { kinds: ['laughter'], chance: 0.6 },
    },
  ],
}
