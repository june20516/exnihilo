import type { MindDef } from '@/content/types'

/** 지시로만 감정이 움직이는 마음: 사건·상황에 흔들리지 않는다. 버릇은 그대로 한다 */
export function unshakenMind(mind: MindDef): MindDef {
  return { ...mind, baseline: {}, sensitivities: [] }
}
