import { useCallback, useEffect, useEffectEvent, useRef, type RefObject } from 'react'
import type { StudioRenderer } from '@/render/StudioRenderer'
import { clientToCanvas } from '@/render/geometry'
import type { BroadcastInput, BroadcastView } from '@/sim/engine'
import type { FeedHandle } from './CameraFeedCanvas'
import { aimDropInput, type StudioClickState } from './studioClick'

/** 이만큼(px) 움직여야 끌기로 본다. 그보다 짧으면 그냥 클릭이다(미리보기 버튼의 카메라 전환 등). */
const DRAG_THRESHOLD_PX = 4

interface AimDrag {
  cameraId: string
  startX: number
  startY: number
  moved: boolean
}

interface AimDragDeps {
  rendererRef: RefObject<StudioRenderer | null>
  hostRef: RefObject<HTMLDivElement | null>
  /** 송출 화면에 그려진 출연자. 스튜디오처럼 그 위에 놓을 수 있다 */
  feedRef: RefObject<FeedHandle | null>
  view: BroadcastView | null
  clickState: StudioClickState
  send(input: BroadcastInput): void
  /** 끌기가 실제로 시작될 때(호버 설명을 닫는 등) */
  onDragStart(): void
}

export interface AimDragControls {
  /** 카메라에서 끌기를 시작한다(포인터를 누른 자리, client 좌표). */
  start(cameraId: string, clientX: number, clientY: number): void
  /** 끌기가 진행 중인가(호버를 띄우지 않는다) */
  isDragging(): boolean
  /** 끌기를 놓은 직후의 click이면 true를 돌려주고 한 번만 소비한다. */
  consumeClick(): boolean
}

/** 끄는 동안의 커서(index.css). 어느 화면 위에서든 같다 */
function showAimCursor(state: 'dragging' | 'onTarget' | null): void {
  if (state === null) delete document.documentElement.dataset.aim
  else document.documentElement.dataset.aim = state
}

/**
 * 카메라를 스튜디오나 송출 화면의 출연자 위에 놓아 추적 대상을 바꾼다(spec 3.1의 공짜 조작). 끄는 동안 스튜디오에
 * 그 카메라가 커서(출연자 위면 그 출연자)를 향한 시야를 미리 그린다. 놓은 곳이 출연자가 아니면 취소.
 */
export function useAimDrag({
  rendererRef,
  hostRef,
  feedRef,
  view,
  clickState,
  send,
  onDragStart,
}: AimDragDeps): AimDragControls {
  const dragRef = useRef<AimDrag | null>(null)
  const suppressClickRef = useRef(false)

  /** client 좌표가 스튜디오 위면 캔버스 좌표와 그 아래 대상, 아니면 null */
  const studioPointAt = useCallback(
    (clientX: number, clientY: number) => {
      const renderer = rendererRef.current
      const host = hostRef.current
      if (renderer === null || host === null) return null
      const rect = host.getBoundingClientRect()
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      if (!inside) return null
      const point = clientToCanvas(clientX, clientY, rect, renderer.size)
      return { point, hit: renderer.hitTest(point.x, point.y) }
    },
    [rendererRef, hostRef],
  )

  /** client 좌표 아래의 놓을 수 있는 출연자 id(스튜디오나 송출 화면) */
  const actorIdAt = (clientX: number, clientY: number): string | null => {
    const hit = studioPointAt(clientX, clientY)?.hit ?? null
    const id = hit?.kind === 'actor' ? hit.id : (feedRef.current?.actorAt(clientX, clientY)?.id ?? null)
    return id !== null && clickState.activeActorIds.has(id) ? id : null
  }

  const onPointerMove = useEffectEvent((event: PointerEvent): void => {
    const drag = dragRef.current
    const renderer = rendererRef.current
    if (drag === null || renderer === null) return
    if (!drag.moved) {
      const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY)
      if (distance < DRAG_THRESHOLD_PX) return
      drag.moved = true
      onDragStart()
    }
    const actorId = actorIdAt(event.clientX, event.clientY)
    showAimCursor(actorId === null ? 'dragging' : 'onTarget')
    const actor = view?.actors.find((candidate) => candidate.id === actorId)
    const found = studioPointAt(event.clientX, event.clientY)
    // 출연자 위면 그 출연자에 맞춰 보여 준다(놓으면 실제로 그쪽을 따라간다).
    const floorPoint = actor ?? (found === null ? null : renderer.floorAt(found.point.x, found.point.y))
    if (floorPoint === null) {
      renderer.setAimPreview(null)
      return
    }
    renderer.setAimPreview({ cameraId: drag.cameraId, floorPoint: { x: floorPoint.x, z: floorPoint.z } })
  })

  const onPointerUp = useEffectEvent((event: PointerEvent): void => {
    const drag = dragRef.current
    if (drag === null) return
    dragRef.current = null
    rendererRef.current?.setAimPreview(null)
    showAimCursor(null)
    if (!drag.moved) return
    suppressClickRef.current = true
    const id = actorIdAt(event.clientX, event.clientY)
    const input = aimDropInput(id === null ? null : { kind: 'actor', id }, clickState, drag.cameraId)
    if (input !== null) send(input)
  })

  useEffect(() => {
    const move = (event: PointerEvent): void => onPointerMove(event)
    const up = (event: PointerEvent): void => onPointerUp(event)
    // 끌기 뒤에 click이 따라오지 않았을 수 있으므로 새로 누를 때마다 푼다
    const down = (): void => {
      suppressClickRef.current = false
    }
    window.addEventListener('pointerdown', down, { capture: true })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      showAimCursor(null)
      window.removeEventListener('pointerdown', down, { capture: true })
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  return {
    start: useCallback((cameraId, clientX, clientY) => {
      dragRef.current = { cameraId, startX: clientX, startY: clientY, moved: false }
    }, []),
    isDragging: useCallback(() => dragRef.current?.moved === true, []),
    consumeClick: useCallback(() => {
      const suppressed = suppressClickRef.current
      suppressClickRef.current = false
      return suppressed
    }, []),
  }
}
