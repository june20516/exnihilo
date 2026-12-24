import type { Graphics } from 'pixi.js'
import type { ChainShow, ShownLink } from './chainShow'
import { COLORS } from './colors'
import { emotionStyle } from './emotionBadge'
import type { Point } from './geometry'

/** "PD 큐!"가 머리 위에 떠 있는 시간(실제 초) */
export const CUE_LABEL_SECONDS = 0.9
const CUE_FLASH_SECONDS = 0.45
const CUE_FLASH_GROWTH_PX = 40
const LINK_DRAW_SECONDS = 0.1
const LINK_SHOW_SECONDS = 1.2
const LINK_WIDTH = 12
const LINK_OUTLINE_WIDTH = 5
/** 선이 위로 휘는 높이 / 두 끝 사이 거리 */
const LINK_BEND_RATIO = 0.25
const BURST_POINTS = 9
const BURST_RADIUS = 30
const SHIFT_FILL_SECONDS = 0.5
const SHIFT_SHOW_SECONDS = 1.8
const SHIFT_RING_WIDTH = 7
const FULL_EMOTION = 100

export interface ChainAnchors {
  /** 출연자·장비·관객의 화면 자리. 화면에 없으면 null */
  positionOf(id: string): Point | null
  /** 그 출연자 둘레에 두르는 고리의 반지름 */
  ringRadius(actorId: string): number
  /** 선과 표시의 배율. 스튜디오가 작게 보이는 배치에서 출연자를 덮지 않게 줄인다 */
  markScale: number
}

/** 내 연쇄를 스튜디오 위에 그린다: 누른 사람의 번쩍임, 바뀐 감정 고리, 번짐마다 튀는 굵은 선 */
export function drawChainMarks(marks: Graphics, show: ChainShow, anchors: ChainAnchors): void {
  drawCueFlash(marks, show, anchors)
  drawShiftRing(marks, show, anchors)
  for (const link of show.links) drawLink(marks, link, anchors)
}

function drawCueFlash(marks: Graphics, show: ChainShow, anchors: ChainAnchors): void {
  const center = anchors.positionOf(show.cueActorId)
  if (center === null || show.cueAge >= CUE_FLASH_SECONDS) return
  const progress = show.cueAge / CUE_FLASH_SECONDS
  const radius = anchors.ringRadius(show.cueActorId) + CUE_FLASH_GROWTH_PX * anchors.markScale * progress
  marks
    .circle(center.x, center.y, radius)
    .fill({ color: COLORS.chainGold, alpha: 0.45 * (1 - progress) })
    .stroke({ color: COLORS.chainGold, width: 6, alpha: 1 - progress })
}

/** 지시로 바뀐 감정이 앞의 값에서 바뀐 값까지 움직이는 고리 */
function drawShiftRing(marks: Graphics, show: ChainShow, anchors: ChainAnchors): void {
  const { shift, cueAge } = show
  if (shift === null || cueAge >= SHIFT_SHOW_SECONDS) return
  const center = anchors.positionOf(shift.actorId)
  if (center === null) return
  const progress = Math.min(1, cueAge / SHIFT_FILL_SECONDS)
  const value = shift.from + (shift.to - shift.from) * progress
  const radius = anchors.ringRadius(shift.actorId)
  const ringWidth = SHIFT_RING_WIDTH * anchors.markScale
  const start = -Math.PI / 2
  const end = start + (Math.PI * 2 * value) / FULL_EMOTION
  marks
    .circle(center.x, center.y, radius)
    .stroke({ color: COLORS.badgeDisc, width: ringWidth + 4 * anchors.markScale, alpha: 0.7 })
    .moveTo(center.x + Math.cos(start) * radius, center.y + Math.sin(start) * radius)
    .arc(center.x, center.y, radius, start, end)
    .stroke({ color: emotionStyle(shift.emotion).color, width: ringWidth })
}

function drawLink(marks: Graphics, link: ShownLink, anchors: ChainAnchors): void {
  if (link.fromId === null || link.age >= LINK_SHOW_SECONDS) return
  const from = anchors.positionOf(link.fromId)
  const to = anchors.positionOf(link.sourceId)
  if (from === null || to === null) return
  const color = link.onAir ? COLORS.chainGold : COLORS.chainOffAir
  const alpha = 1 - link.age / LINK_SHOW_SECONDS
  const bend = Math.hypot(to.x - from.x, to.y - from.y) * LINK_BEND_RATIO
  const control = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - bend }
  const drawn = Math.min(1, link.age / LINK_DRAW_SECONDS)
  const head = curvePoint(from, control, to, drawn)
  const headControl = { x: from.x + (control.x - from.x) * drawn, y: from.y + (control.y - from.y) * drawn }
  const width = LINK_WIDTH * anchors.markScale * (0.5 + alpha / 2)
  for (const stroke of [
    { color: COLORS.badgeDisc, width: width + LINK_OUTLINE_WIDTH * anchors.markScale, alpha },
    { color, width, alpha },
  ]) {
    marks.moveTo(from.x, from.y).quadraticCurveTo(headControl.x, headControl.y, head.x, head.y).stroke(stroke)
  }
  if (drawn < 1) return
  const burstRadius = BURST_RADIUS * anchors.markScale
  marks
    .star(to.x, to.y, BURST_POINTS, burstRadius * (1 + link.age), burstRadius * 0.6)
    .stroke({ color, width: 5 * anchors.markScale, alpha: alpha ** 2 })
}

/** 2차 베지어 곡선 위의 점 */
function curvePoint(from: Point, control: Point, to: Point, t: number): Point {
  const blend = (a: number, b: number, c: number): number =>
    (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c
  return { x: blend(from.x, control.x, to.x), y: blend(from.y, control.y, to.y) }
}
