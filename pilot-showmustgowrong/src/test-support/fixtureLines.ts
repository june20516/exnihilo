import type { PersonLines } from '@/content/types'

/** 시험용 대사. 종류마다 문구가 달라 어떤 멘트가 나왔는지 알 수 있다 */
export const FIXTURE_LINES: PersonLines = {
  speech: 'polite',
  corners: {},
  recover: {
    noise: ['소음 수습'],
    impact: ['충돌 수습'],
    laughter: ['웃음 수습'],
    anger: ['분노 수습'],
    darkness: ['어둠 수습'],
    exposure: ['노출 수습'],
  },
  recoverSelf: ['내 탓 수습'],
  resume: ['복귀'],
  stall: ['버벅임 하나', '버벅임 둘', '버벅임 셋'],
}
