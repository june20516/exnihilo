import type { CSSProperties, MouseEvent, PointerEvent, ReactNode, Ref } from 'react'
import type { CameraDef, PerformerDef, ShowDef } from '@/content/types'
import type { BroadcastView } from '@/sim/engine'
import type { CameraAimMode } from '@/sim/engineTypes'
import type { Caption } from '@/script/scriptRunner'
import { CameraFeedCanvas, type FeedHandle } from './CameraFeedCanvas'
import { CaptionBand } from './CaptionBand'
import { PERSON_KEYS } from './hotkeys'
import { KeyCap } from './KeyCap'
import { SWITCHER_KEYS, cameraName } from './labels'

/** 송출 화면의 출연자를 스튜디오처럼 조작하기 위한 DOM 연결(정적 렌더 테스트에서는 없다) */
export interface MonitorBindings {
  ref: Ref<HTMLElement>
  feedRef: Ref<FeedHandle>
  onClick(event: MouseEvent<HTMLElement>): void
  onMouseMove(event: MouseEvent<HTMLElement>): void
  onMouseLeave(): void
}

interface OnAirColumnProps {
  view: BroadcastView
  show: ShowDef
  /** 송출 화면에 띄울 대본 자막 */
  caption: Caption | null
  performers: ReadonlyMap<string, PerformerDef>
  /** 사람 단축키가 붙는 차례 */
  hotkeyIds: readonly string[]
  onSwitch(cameraId: string): void
  /** 추적 카메라 화면을 누르면 스튜디오의 출연자에게 끌어 대상을 바꾸기 시작한다. 없으면 끌 수 없다. */
  onAimDragStart?(cameraId: string, event: PointerEvent<HTMLElement>): void
  monitor?: MonitorBindings
  /** 개입 중인가. 크게 볼 때 송출 화면을 어둡게 하고 고른 출연자만 밝게 남긴다 */
  intervening?: boolean
  focusedActorId?: string | null
  /** 출연자 정보 카드가 송출 화면에 떠 있는가. 나머지를 흐리게 하는 덮개 위로 올린다 */
  monitorRaised?: boolean
  /** 맨 아래 개입·광고 버튼 */
  actions: ReactNode
  /** 미리보기 3칸 방향. 오른쪽 칸이 넓으면(기본 배치) 가로, 260px로 좁으면 세로 */
  previews: 'row' | 'column'
  /** 송출 화면이 칸 높이를 다 채우는가(송출 화면 크게). 아니면 16:9 */
  monitorFills: boolean
  /** 개입 중 모니터·미리보기·안내를 흐리게 하는 필터. 개입·광고 버튼 칸은 흐리지 않는다 */
  dimStyle?: CSSProperties
}

/** 조준 상태가 대상 이름 뒤에 붙이는 설명. 대상을 따라가는 중이면 붙이지 않는다. */
const AIM_NOTES: Record<CameraAimMode, string | null> = {
  tracking: null,
  directed: '지시로 고정 (카메라를 출연자에게 끌면 추적)',
  startled: '스태프가 놀라 휘두름',
  fixed: null,
}

/**
 * 추적 카메라면 "대상 렉스", 지시로 고정됐으면 "대상 렉스 · 지시로 고정 (카메라를 출연자에게 끌면 추적)".
 * 대상이 없으면 null.
 */
function trackingTarget(
  view: Pick<BroadcastView, 'cameraTargets' | 'cameraAimModes'>,
  camera: CameraDef,
  performers: ReadonlyMap<string, PerformerDef>,
): string | null {
  const targetId = view.cameraTargets[camera.id] ?? null
  if (targetId === null) return null
  const target = `대상 ${performers.get(targetId)?.shortName ?? targetId}`
  const note = AIM_NOTES[view.cameraAimModes[camera.id] ?? 'fixed']
  return note === null ? target : `${target} · ${note}`
}

/** 무대에 있는 출연자마다 클로즈업 대상으로 고르는 키 */
function CloseUpKeys({ view, performers, hotkeyIds }: Pick<OnAirColumnProps, 'view' | 'performers' | 'hotkeyIds'>) {
  const present = view.actors.filter((actor) => !actor.walkedOut && !actor.departed)
  return (
    <span data-testid="closeup-keys">
      클로즈업 대상{' '}
      {present.map(({ id }) => (
        <span key={id} className="mr-1.5 inline-block font-bold" style={{ color: performers.get(id)?.color }}>
          <KeyCap>{PERSON_KEYS[hotkeyIds.indexOf(id)]}</KeyCap> {performers.get(id)?.shortName}
        </span>
      ))}
    </span>
  )
}

/** 큐시트에서 건 조건부 지시와 발동 여부 한 줄 */
function StandingOrderLine({ order }: { order: NonNullable<BroadcastView['standingOrder']> }) {
  return (
    <span
      data-testid="standing-order"
      data-fired={order.fired}
      className={`block font-bold break-keep ${order.fired ? 'text-slate-500' : 'text-amber-300'}`}
    >
      조건부 지시 · {order.fired ? '발동함' : '대기 중'} · {order.label}
    </span>
  )
}

/**
 * 송출 쪽 칸들(spec 2절): ON AIR 모니터, 카메라 3대의 미리보기 칸(누르면 그 카메라로 전환), 조작 안내,
 * 개입·광고 버튼. 각 칸은 BroadcastStage grid의 영역(monitor, slots, help, actions)에 놓이고, 배치가
 * 바뀌어도 같은 DOM 노드로 남는다(카메라 화면 캔버스를 다시 만들지 않는다). 미리보기 칸은 송출이나 배치가
 * 바뀌어도 show.cameras 순서(= 숫자 키 순서)로 항상 같은 자리에 있어, 끌기 직후에도 손이 같은 자리로 간다.
 */
export function OnAirColumn({
  view,
  show,
  caption,
  performers,
  hotkeyIds,
  onSwitch,
  onAimDragStart,
  monitor,
  intervening = false,
  focusedActorId = null,
  monitorRaised = false,
  actions,
  previews,
  monitorFills,
  dimStyle,
}: OnAirColumnProps) {
  /** 추적 카메라면 화면을 눌러 끌기를 시작하는 핸들러. 아니면 undefined */
  const aimHandler = (camera: CameraDef) =>
    camera.tracking === true && onAimDragStart !== undefined
      ? (event: PointerEvent<HTMLElement>) => onAimDragStart(camera.id, event)
      : undefined
  const onAir = show.cameras.find((camera) => camera.id === view.onAirCameraId) ?? show.cameras[0]
  const onAirTarget = trackingTarget(view, onAir, performers)
  const stacked = previews === 'column'
  return (
    <>
      <section
        data-testid="program-monitor"
        data-on-air="true"
        aria-label="송출 중인 카메라"
        ref={monitor?.ref}
        onPointerDown={aimHandler(onAir)}
        onClick={monitor?.onClick}
        onMouseMove={monitor?.onMouseMove}
        onMouseLeave={monitor?.onMouseLeave}
        // 크게 볼 때는 고른 출연자를 밝게 남겨야 하므로 칸을 통째로 흐리지 않고 그림 안에서 어둡게 한다
        style={{ gridArea: 'monitor', ...(monitorFills ? undefined : dimStyle) }}
        className={`${monitorRaised ? 'relative z-[13]' : ''} flex min-h-0 min-w-0 flex-col gap-1.5 rounded-xl border-2 border-red-500 bg-slate-900 p-2 text-left shadow-[0_0_14px_rgba(239,68,68,0.35)]`}
      >
        <span className="flex items-center justify-between gap-2">
          <span
            data-testid="on-air-label"
            data-aim-mode={view.cameraAimModes[onAir.id] ?? 'fixed'}
            className="min-w-0 text-sm leading-tight font-bold break-keep text-slate-100"
          >
            {cameraName(show.cameras, onAir)}
            {onAirTarget !== null && ` · ${onAirTarget}`}
          </span>
          <span className="flex shrink-0 items-center gap-1 rounded-full border-2 border-red-400 bg-red-600 px-2 text-[11px] font-black text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            ON AIR
          </span>
        </span>
        <span
          className={`@container relative block w-full overflow-hidden rounded-md border border-slate-700 ${
            monitorFills ? 'min-h-0 flex-1' : 'aspect-video'
          }`}
        >
          <CameraFeedCanvas
            view={view}
            camera={onAir}
            audienceZone={show.audienceZone}
            performers={performers}
            crt={monitorFills}
            intervening={monitorFills && intervening}
            focusedActorId={focusedActorId}
            ref={monitor?.feedRef}
          />
          <CaptionBand caption={caption} performers={performers} />
        </span>
      </section>
      <div
        data-testid="switcher-slots"
        style={{ gridArea: 'slots', ...dimStyle }}
        className={`flex min-w-0 gap-1.5 ${stacked ? 'flex-col' : ''}`}
      >
        {show.cameras.map((camera, index) => {
          const target = trackingTarget(view, camera, performers)
          const isOnAir = camera.id === onAir.id
          return (
            <button
              key={camera.id}
              type="button"
              data-testid={`switcher-slot-${camera.id}`}
              data-slot-index={index}
              data-on-air={isOnAir}
              aria-label={`${cameraName(show.cameras, camera)}${isOnAir ? ' 송출 중' : '로 전환'}`}
              aria-current={isOnAir}
              aria-disabled={isOnAir}
              onClick={isOnAir ? undefined : () => onSwitch(camera.id)}
              onPointerDown={aimHandler(camera)}
              className={`flex min-w-0 flex-1 gap-1 rounded-lg border-2 bg-slate-900 p-0.5 text-left ${
                stacked ? 'flex-row-reverse items-start' : 'flex-col'
              } ${
                isOnAir
                  ? 'border-red-500 shadow-[0_0_8px_rgba(239,68,68,0.35)]'
                  : 'border-slate-700 hover:border-sky-400 active:translate-y-px'
              }`}
            >
              <span
                data-testid="camera-preview"
                className={`block aspect-video shrink-0 overflow-hidden rounded-md ${
                  stacked ? 'w-[112px]' : 'w-full'
                } ${isOnAir ? '' : 'opacity-90'}`}
              >
                <CameraFeedCanvas
                  view={view}
                  camera={camera}
                  audienceZone={show.audienceZone}
                  performers={performers}
                  compact
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-1 px-0.5 text-[11px] font-bold text-slate-200">
                  <KeyCap>{SWITCHER_KEYS[index]}</KeyCap>
                  <span className="truncate">{camera.label}</span>
                </span>
                {isOnAir && (
                  <span className="mx-0.5 rounded-full bg-red-600 text-center text-[10px] font-black text-white">
                    ON AIR
                  </span>
                )}
                {target !== null && (
                  <span
                    data-testid="preview-target"
                    data-aim-mode={view.cameraAimModes[camera.id] ?? 'fixed'}
                    className="px-0.5 text-[10px] leading-tight break-keep text-amber-300"
                  >
                    {target}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      <p
        style={{ gridArea: 'help', ...dimStyle }}
        className="min-h-0 self-end overflow-hidden rounded-lg bg-slate-900/60 px-2 py-1.5 text-[11px] leading-4 text-slate-400"
      >
        {view.standingOrder !== null && <StandingOrderLine order={view.standingOrder} />}
        <CloseUpKeys view={view} performers={performers} hotkeyIds={hotkeyIds} />
        <br />
        1·2·3: 내보낼 카메라. 클로즈업 카메라나 화면을 출연자에게 끌어도 대상이 바뀝니다
        <br />
        출연자·스태프: 올려 두면 정보, 클릭하면 바로 개입(Space: 대상 없이 개입)
      </p>
      <div style={{ gridArea: 'actions' }}>{actions}</div>
    </>
  )
}
