import type { DirectiveEffect } from '@/content/types'

/** 행동만 보는 시험용 지시의 효과. 마음이 없는 MC만 가리키므로 감정은 바뀌지 않는다 */
export const ACTION_ONLY: DirectiveEffect = { kind: 'goad', target: { tag: 'host' }, emotion: 'boredom' }
