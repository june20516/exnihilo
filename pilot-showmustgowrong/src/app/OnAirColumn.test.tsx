// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest'
import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import { Broadcast, type BroadcastView } from '@/sim/engine'
import { OnAirColumn } from './OnAirColumn'
import { SWITCHER_KEYS } from './labels'

const PERFORMERS = new Map(LINEUP.performers.map((performer) => [performer.id, performer]))
const CAMERA_IDS = TALK_SHOW.cameras.map((camera) => camera.id)

describe('OnAirColumn 카메라 칸', () => {
  let baseView: BroadcastView
  let getContextSpy: MockInstance<HTMLCanvasElement['getContext']>

  beforeAll(async () => {
    // 캔버스 2D 컨텍스트가 없는 jsdom에서도 그리기를 건너뛰게 한다.
    getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, seed: 1 })
    baseView = broadcast.view()
    broadcast.dispose()
  })

  afterEach(cleanup)
  afterAll(() => getContextSpy.mockRestore())

  function renderColumn(
    onAirCameraId: string,
    handlers: { onSwitch?: (id: string) => void; onAimDragStart?: (id: string) => void } = {},
    standingOrder: BroadcastView['standingOrder'] = null,
  ) {
    return render(
      <OnAirColumn
        view={{ ...baseView, onAirCameraId, standingOrder }}
        caption={{ kind: 'script', speakerId: 'rex', text: '안녕하십니까' }}
        show={TALK_SHOW}
        performers={PERFORMERS}
        hotkeyIds={[...PERFORMERS.keys()]}
        onSwitch={handlers.onSwitch ?? vi.fn()}
        onAimDragStart={handlers.onAimDragStart}
        actions={null}
        previews="row"
        monitorFills={false}
      />,
    )
  }

  const slotOrder = () =>
    CAMERA_IDS.map((id) => screen.getByTestId(`switcher-slot-${id}`)).sort(
      (a, b) => Number(a.dataset.slotIndex) - Number(b.dataset.slotIndex),
    )

  it('송출 카메라가 바뀌어도 칸 순서는 show.cameras 순서 그대로다', () => {
    for (const onAirCameraId of ['wide', 'close', 'audienceCam']) {
      renderColumn(onAirCameraId)
      const slots = Array.from(screen.getByTestId('switcher-slots').children)
      expect(slots.map((slot) => slot.getAttribute('data-testid'))).toEqual(
        CAMERA_IDS.map((id) => `switcher-slot-${id}`),
      )
      expect(slotOrder().map((slot) => slot.dataset.slotIndex)).toEqual(['0', '1', '2'])
      expect(screen.getByTestId('program-monitor').dataset.onAir).toBe('true')
      cleanup()
    }
  })

  it('송출 중인 칸만 data-on-air가 true이고, 누르면 전환하지 않는다', () => {
    const onSwitch = vi.fn()
    renderColumn('close', { onSwitch })
    expect(slotOrder().map((slot) => slot.dataset.onAir)).toEqual(['false', 'true', 'false'])
    expect(slotOrder().map((slot) => slot.getAttribute('aria-disabled'))).toEqual([
      'false',
      'true',
      'false',
    ])
    fireEvent.click(screen.getByTestId('switcher-slot-close'))
    expect(onSwitch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('switcher-slot-audienceCam'))
    expect(onSwitch).toHaveBeenCalledWith('audienceCam')
  })

  it('추적 카메라 칸은 송출 중이든 아니든 누르면 끌기를 시작한다', () => {
    for (const onAirCameraId of ['wide', 'close']) {
      const onAimDragStart = vi.fn()
      renderColumn(onAirCameraId, { onAimDragStart })
      fireEvent.pointerDown(screen.getByTestId('switcher-slot-close'))
      expect(onAimDragStart).toHaveBeenCalledWith('close', expect.anything())
      cleanup()
    }
  })

  it('자막은 송출 화면에만 있고 미리보기 칸에는 없다', () => {
    renderColumn('close')
    const captions = screen.getAllByTestId('caption')
    expect(captions).toHaveLength(1)
    expect(screen.getByTestId('program-monitor').contains(captions[0])).toBe(true)
  })

  it('조건부 지시 문장과 대기 중/발동함이 보인다', () => {
    const label = '큰 소리가 나면 → 관객석'
    for (const [fired, state] of [
      [false, '대기 중'],
      [true, '발동함'],
    ] as const) {
      renderColumn('wide', {}, { label, fired })
      const order = screen.getByTestId('standing-order')
      expect(order.dataset.fired).toBe(String(fired))
      expect(order.textContent).toContain(label)
      expect(order.textContent).toContain(state)
      cleanup()
    }
    renderColumn('wide')
    expect(screen.queryByTestId('standing-order')).toBeNull()
  })

  it('칸 아래 키 표시가 1·2·3 순서와 같다', () => {
    renderColumn('wide')
    const keys = slotOrder().map((slot) => slot.querySelector('kbd')?.textContent)
    expect(keys).toEqual([...SWITCHER_KEYS])
  })
})
