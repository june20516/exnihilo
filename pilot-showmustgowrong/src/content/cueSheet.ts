import type { CornerDef, ShowDef, ShowTemplate } from './types'

/** 방송 전에 PD가 짜는 것(큐시트 spec 2~3절) */
export interface CueSheet {
  /** 오프닝 뒤 두 칸의 코너 id */
  corners: [string, string]
  standingOrderId: string
}

export const DEFAULT_CUE_SHEET: CueSheet = {
  corners: ['guestTalk', 'armWrestling'],
  standingOrderId: 'fallClose',
}

function findCorner(template: ShowTemplate, id: string): CornerDef {
  const corner = template.cornerPool.find((candidate) => candidate.id === id)
  if (corner === undefined) throw new Error(`코너 후보에 없는 코너입니다: ${id}`)
  return corner
}

/** 고른 코너 두 개를 오프닝 뒤에 놓아 방송할 쇼를 확정한다 */
export function stageShow(template: ShowTemplate, corners: CueSheet['corners']): ShowDef {
  const [second, third] = corners
  if (second === third) throw new Error(`같은 코너를 두 번 넣을 수 없습니다: ${second}`)
  const { opening, cornerPool: _cornerPool, ...common } = template
  return {
    ...common,
    corners: [opening, findCorner(template, second), findCorner(template, third)],
  }
}
