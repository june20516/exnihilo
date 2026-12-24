import {
  AD_BREAK_REAL_SECONDS,
  AUTO_SLOWMO_REAL_SECONDS,
  CHAIN_SPEED,
  INTERVENTION_SPEED,
  INTERVENTION_REAL_SECONDS,
  MAX_STEPS_PER_FRAME,
  STEP_SECONDS,
  TOLERANCE_COUNT,
} from '@/content/balance'
import { LINEUP } from '@/content/lineup'
import { TALK_SHOW } from '@/content/talkShow'
import { Broadcast } from '@/sim/engine'
import type {
  ActorView,
  AutoSlowmo,
  BroadcastInput,
  BroadcastView,
  Phase,
} from '@/sim/engineTypes'
import { BroadcastLoop, type LoopBroadcast, type LoopViewFields } from './loopState'

const FRAME = STEP_SECONDS

function actor(id: string, overrides: Partial<ActorView> = {}): ActorView {
  return {
    id,
    name: id,
    x: 0,
    y: 0,
    z: 0,
    up: { x: 0, y: 1, z: 0 },
    pose: 'idle',
    onAir: false,
    seat: null,
    walkedOut: false,
    departed: false,
    directivesLeft: 3,
    mood: null,
    emotions: [],
    misfireChance: 0,
    takeover: null,
    habit: null,
    ...overrides,
  }
}

/** 스텝마다 받은 입력을 기록하는 가짜 방송. ad 입력을 받으면 광고 phase로 바뀐다(Ruling 4). */
type FakeView = LoopViewFields & Pick<BroadcastView, 'actors'>

class FakeBroadcast implements LoopBroadcast<FakeView> {
  phase: Phase = 'live'
  autoSlowmo: AutoSlowmo | null = null
  myChain: LoopViewFields['myChain'] = null
  actors: ActorView[] = [actor('rex'), actor('priya')]
  readonly steps: BroadcastInput[][] = []
  resumeCount = 0

  step(inputs: readonly BroadcastInput[] = []): void {
    if (this.phase !== 'live') return
    this.steps.push([...inputs])
    if (inputs.some((input) => input.type === 'ad')) this.phase = 'adBreak'
  }

  resumeFromAd(): void {
    this.phase = 'live'
    this.resumeCount += 1
  }

  /** 가짜는 지금 이탈한 출연자를 가리키는 direct·track만 뺀다(묶음 안 이탈은 실제 엔진 테스트에서 본다). */
  dropInvalidQueuedInputs(inputs: readonly BroadcastInput[]): BroadcastInput[] {
    const gone = new Set(
      this.actors.filter((entry) => entry.walkedOut || entry.departed).map((entry) => entry.id),
    )
    return inputs.filter(
      (input) => (input.type !== 'direct' && input.type !== 'track') || !gone.has(input.actorId),
    )
  }

  view(): FakeView {
    return { phase: this.phase, autoSlowmo: this.autoSlowmo,
      myChain: this.myChain, actors: this.actors.map((a) => ({ ...a })) }
  }
}

interface Frameable {
  frame(realSeconds: number): unknown
}

function runFrames(loop: Frameable, count: number, seconds = FRAME): void {
  for (let index = 0; index < count; index++) loop.frame(seconds)
}

function runSeconds(loop: Frameable, seconds: number): void {
  runFrames(loop, Math.round(seconds / FRAME))
}

const SWITCH: BroadcastInput = { type: 'switch', cameraId: 'close' }
const DIRECT: BroadcastInput = { type: 'direct', actorId: 'rex', directiveId: 'stepUp' }

function setup() {
  const broadcast = new FakeBroadcast()
  const loop = new BroadcastLoop(broadcast)
  return { broadcast, loop }
}

describe('BroadcastLoop 속도', () => {
  it('평상시에는 실제 1초에 60스텝을 돈다', () => {
    const { broadcast, loop } = setup()
    runFrames(loop, 60)
    expect(broadcast.steps).toHaveLength(60)
    expect(loop.snapshot().slowmo).toBe('none')
  })

  it('프레임이 크게 끊겨도 한 프레임에 MAX_STEPS_PER_FRAME까지만 돈다', () => {
    const { broadcast, loop } = setup()
    loop.frame(30)
    expect(broadcast.steps).toHaveLength(MAX_STEPS_PER_FRAME)
  })

  it('긴 프레임 하나로 개입 시간이 한꺼번에 끝나지 않는다', () => {
    const { loop } = setup()
    loop.openIntervention()
    loop.frame(30)
    expect(loop.snapshot().interventionOpen).toBe(true)
  })
})

describe('BroadcastLoop 입력', () => {
  it('입력은 다음 스텝에 한 번만 들어간다', () => {
    const { broadcast, loop } = setup()
    loop.send(SWITCH)
    runFrames(loop, 2)
    expect(broadcast.steps).toEqual([[SWITCH], []])
  })

  it('이번 프레임에 스텝이 없으면 입력은 다음 스텝까지 기다린다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    loop.send(SWITCH)
    loop.frame(FRAME)
    expect(broadcast.steps).toHaveLength(0)
    runFrames(loop, Math.ceil(1 / INTERVENTION_SPEED))
    expect(broadcast.steps[0]).toEqual([SWITCH])
  })
})

describe('BroadcastLoop 개입', () => {
  it('개입 중에는 INTERVENTION_SPEED로 느려지고 남은 시간이 줄어든다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    expect(loop.snapshot()).toMatchObject({
      slowmo: 'intervention',
      interventionOpen: true,
      interventionSecondsLeft: INTERVENTION_REAL_SECONDS,
    })
    runSeconds(loop, 1)
    // 실제 1초면 60프레임이다
    expect(broadcast.steps).toHaveLength(Math.round(60 * INTERVENTION_SPEED))
    expect(loop.snapshot().interventionSecondsLeft).toBeCloseTo(INTERVENTION_REAL_SECONDS - 1, 5)
  })

  it('시간이 다 되면 지시 없이 닫히고 개입으로 세지 않는다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    runSeconds(loop, INTERVENTION_REAL_SECONDS + 0.1)
    const snapshot = loop.snapshot()
    expect(snapshot.interventionOpen).toBe(false)
    expect(snapshot.slowmo).toBe('none')
    expect(snapshot.interventionsIssued).toBe(0)
    expect(broadcast.steps.every((inputs) => inputs.length === 0)).toBe(true)
  })

  it('지시를 내리면 개입이 닫히고 개입으로 센다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    loop.send(DIRECT)
    expect(loop.snapshot().interventionOpen).toBe(false)
    runFrames(loop, 1)
    expect(broadcast.steps[0]).toEqual([DIRECT])
    // 실제로 방송에 넘긴 지시만 센다
    expect(loop.snapshot().interventionsIssued).toBe(1)
  })

  it('카메라 전환은 개입을 닫지 않는다', () => {
    const { loop } = setup()
    loop.openIntervention()
    loop.send(SWITCH)
    expect(loop.snapshot().interventionOpen).toBe(true)
  })

  it('다른 사람을 고르면 느린 시간을 처음부터 다시 센다. 개입이 닫혀 있으면 아무 일도 없다', () => {
    const loop = new BroadcastLoop(new FakeBroadcast())
    loop.restartIntervention()
    expect(loop.snapshot().interventionOpen).toBe(false)

    loop.openIntervention()
    runSeconds(loop, 3)
    expect(loop.snapshot().interventionSecondsLeft).toBeLessThan(INTERVENTION_REAL_SECONDS - 2)
    loop.restartIntervention()
    expect(loop.snapshot()).toMatchObject({
      interventionOpen: true,
      interventionSecondsLeft: INTERVENTION_REAL_SECONDS,
    })
  })

  it('이미 열린 개입을 다시 열면(다른 대상 클릭) 남은 시간을 그대로 둔다', () => {
    const { loop } = setup()
    loop.openIntervention()
    runSeconds(loop, 1)
    const left = loop.snapshot().interventionSecondsLeft
    loop.openIntervention()
    expect(loop.snapshot().interventionSecondsLeft).toBe(left)
    expect(left).toBeCloseTo(INTERVENTION_REAL_SECONDS - 1, 5)
  })

  it('직접 닫으면 개입으로 세지 않는다', () => {
    const { loop } = setup()
    loop.openIntervention()
    loop.closeIntervention()
    expect(loop.snapshot()).toMatchObject({ interventionOpen: false, interventionsIssued: 0 })
  })
})

describe('BroadcastLoop 입력 재검증(Ruling 35)', () => {
  it('큐에 쌓인 지시가 그사이 이탈한 출연자를 가리키면 넘기기 전에 버린다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    loop.send(DIRECT)
    loop.send(SWITCH)
    // 지시로 개입이 닫혀 평상 속도이므로 다음 프레임에 한 스텝. 그 사이 렉스가 이탈했다.
    broadcast.actors = [actor('rex', { walkedOut: true }), actor('priya')]
    runFrames(loop, 1)
    expect(broadcast.steps[0]).toEqual([SWITCH])
    // 버린 지시는 개입으로 세지 않는다
    expect(loop.snapshot().interventionsIssued).toBe(0)
  })

  it('물리에서 빠진(departed) 출연자에게 간 지시도 버리고, 무대에 있는 출연자 지시는 그대로 넘긴다', () => {
    const { broadcast, loop } = setup()
    const toPriya: BroadcastInput = { type: 'direct', actorId: 'priya', directiveId: 'laughBig' }
    loop.send(DIRECT)
    loop.send(toPriya)
    broadcast.actors = [actor('rex', { walkedOut: true, departed: true }), actor('priya')]
    runFrames(loop, 1)
    expect(broadcast.steps[0]).toEqual([toPriya])
    expect(loop.snapshot().interventionsIssued).toBe(1)
  })

  it('큐에 쌓인 track의 대상이 그사이 이탈하면 버리고, track은 개입을 닫지도 세지도 않는다', () => {
    const { broadcast, loop } = setup()
    const trackRex: BroadcastInput = { type: 'track', cameraId: 'close', actorId: 'rex' }
    const trackPriya: BroadcastInput = { type: 'track', cameraId: 'close', actorId: 'priya' }
    loop.openIntervention()
    loop.send(trackRex)
    loop.send(trackPriya)
    expect(loop.snapshot().interventionOpen).toBe(true)
    loop.closeIntervention()
    broadcast.actors = [actor('rex', { walkedOut: true }), actor('priya')]
    runFrames(loop, 1)
    expect(broadcast.steps[0]).toEqual([trackPriya])
    expect(loop.snapshot().interventionsIssued).toBe(0)
  })
})

describe('BroadcastLoop 입력 재검증과 실제 엔진', () => {
  it('같은 스텝에 이탈을 부르는 지시와 그 출연자로의 track이 쌓여도 track만 버리고 방송은 이어진다', async () => {
    const broadcast = await Broadcast.create({ show: TALK_SHOW, ...LINEUP, seed: 1 })
    try {
      const loop = new BroadcastLoop(broadcast)
      const rebut: BroadcastInput = { type: 'direct', actorId: 'okafor', directiveId: 'rebut' }
      const track: BroadcastInput = { type: 'track', cameraId: 'close', actorId: 'okafor' }
      // 내성 low(지시 2회)를 넘는 세 번째 지시가 이탈을 부른다
      for (let count = 0; count <= TOLERANCE_COUNT.low; count++) loop.send(rebut)
      loop.send(track)
      expect(() => loop.frame(FRAME)).not.toThrow()

      const okafor = loop.view.actors.find((entry) => entry.id === 'okafor')
      expect(okafor?.walkedOut).toBe(true)
      expect(loop.view.cameraTargets.close).not.toBe('okafor')
      expect(broadcast.inputLog().map(({ input }) => input)).toEqual(
        Array.from({ length: TOLERANCE_COUNT.low + 1 }, () => rebut),
      )
      expect(loop.snapshot().interventionsIssued).toBe(TOLERANCE_COUNT.low + 1)
    } finally {
      broadcast.dispose()
    }
  })
})

describe('BroadcastLoop 내 연쇄', () => {
  const spreading = { state: 'running', links: ['rex', 'okafor'] } as const

  it('내 연쇄가 번지는 동안 CHAIN_SPEED로 돌고 끝나면 정상 속도로 돌아온다', () => {
    const { broadcast, loop } = setup()
    broadcast.myChain = spreading
    loop.frame(FRAME)
    expect(loop.snapshot().slowmo).toBe('chain')
    const before = broadcast.steps.length
    runSeconds(loop, 1)
    expect(broadcast.steps.length - before).toBe(Math.round(60 * CHAIN_SPEED))

    broadcast.myChain = { ...spreading, state: 'scored' }
    runSeconds(loop, 0.1)
    expect(loop.snapshot().slowmo).toBe('none')
  })

  it('아직 아무에게도 번지지 않았으면 느려지지 않는다', () => {
    const { broadcast, loop } = setup()
    broadcast.myChain = { state: 'running', links: ['rex'] }
    loop.frame(FRAME)
    expect(loop.snapshot().slowmo).toBe('none')
  })

  it('번지는 중에 개입을 열면 개입 속도가 앞선다', () => {
    const { broadcast, loop } = setup()
    broadcast.myChain = spreading
    loop.frame(FRAME)
    loop.openIntervention()
    expect(loop.snapshot().slowmo).toBe('intervention')
  })
})

describe('BroadcastLoop 자동 슬로모션', () => {
  it('새 계기(autoSlowmo.step 변화)에만 AUTO_SLOWMO_REAL_SECONDS 동안 느려진다', () => {
    const { broadcast, loop } = setup()
    broadcast.autoSlowmo = { gauge: null, eventId: 1, step: 10 }
    loop.frame(FRAME)
    expect(loop.snapshot().slowmo).toBe('auto')
    runSeconds(loop, AUTO_SLOWMO_REAL_SECONDS + 0.1)
    // 같은 계기를 계속 들고 있어도 다시 느려지지 않는다
    expect(loop.snapshot().slowmo).toBe('none')

    broadcast.autoSlowmo = { gauge: 'violence', eventId: 2, step: 200 }
    loop.frame(FRAME)
    expect(loop.snapshot().slowmo).toBe('auto')
  })

  it('자동 슬로모션 중에는 INTERVENTION_SPEED로 돈다', () => {
    const { broadcast, loop } = setup()
    broadcast.autoSlowmo = { gauge: null, eventId: 1, step: 0 }
    loop.frame(FRAME)
    const before = broadcast.steps.length
    runSeconds(loop, 1)
    expect(broadcast.steps.length - before).toBe(Math.round(60 * INTERVENTION_SPEED))
  })

  it('개입을 열면 표시는 개입이 앞선다', () => {
    const { broadcast, loop } = setup()
    broadcast.autoSlowmo = { gauge: null, eventId: 1, step: 0 }
    loop.frame(FRAME)
    loop.openIntervention()
    expect(loop.snapshot().slowmo).toBe('intervention')
  })
})

describe('BroadcastLoop 광고', () => {
  it('광고 패널은 정상 속도로 돌고 시간 제한이 없다', () => {
    const { broadcast, loop } = setup()
    loop.openAdPanel()
    expect(loop.snapshot()).toMatchObject({ adPanelOpen: true, slowmo: 'none' })
    runSeconds(loop, 10)
    expect(loop.snapshot()).toMatchObject({ adPanelOpen: true, slowmo: 'none' })
    expect(broadcast.steps).toHaveLength(600)
  })

  it('광고 패널은 확정 전에 취소할 수 있다', () => {
    const { broadcast, loop } = setup()
    loop.openAdPanel()
    loop.cancelAdPanel()
    expect(loop.snapshot()).toMatchObject({ adPanelOpen: false, slowmo: 'none' })
    runFrames(loop, 1)
    expect(broadcast.steps).toEqual([[]])
  })

  it('개입 중에는 광고 패널을 열 수 없고 개입과 남은 시간이 그대로다(B2 spec 7절)', () => {
    const { loop } = setup()
    loop.openIntervention()
    runSeconds(loop, 1)
    const before = loop.snapshot()
    loop.openAdPanel()
    expect(loop.snapshot()).toEqual(before)
    expect(loop.snapshot()).toMatchObject({
      interventionOpen: true,
      adPanelOpen: false,
      slowmo: 'intervention',
    })
    expect(loop.snapshot().interventionSecondsLeft).toBeCloseTo(INTERVENTION_REAL_SECONDS - 1, 5)
  })

  it('광고 패널이나 광고 중에는 개입을 열 수 없다', () => {
    const { loop } = setup()
    loop.openAdPanel()
    loop.openIntervention()
    expect(loop.snapshot().interventionOpen).toBe(false)
  })

  it('효과를 확정하면 ad 입력을 보내고 광고 중에는 스텝을 돌리지 않다가 끝나면 resumeFromAd를 부른다', () => {
    const { broadcast, loop } = setup()
    loop.openAdPanel()
    loop.confirmAd(['relief', 'reset'])
    expect(loop.snapshot().adPanelOpen).toBe(false)
    loop.frame(FRAME)
    expect(broadcast.steps).toEqual([[{ type: 'ad', effects: ['relief', 'reset'] }]])
    expect(loop.snapshot()).toMatchObject({
      adBreak: true,
      adBreakSecondsLeft: AD_BREAK_REAL_SECONDS,
    })

    runSeconds(loop, AD_BREAK_REAL_SECONDS - 0.5)
    expect(broadcast.steps).toHaveLength(1)
    expect(loop.snapshot().adBreak).toBe(true)
    loop.openIntervention()
    expect(loop.snapshot().interventionOpen).toBe(false)

    runSeconds(loop, 1)
    expect(broadcast.resumeCount).toBe(1)
    expect(loop.snapshot().adBreak).toBe(false)
    runFrames(loop, 3)
    expect(broadcast.steps.length).toBeGreaterThan(1)
  })

  it('확정한 광고가 들어가기 전에는 광고 패널을 다시 열 수 없다', () => {
    const { loop } = setup()
    loop.confirmAd(['relief', 'reset'])
    loop.openAdPanel()
    expect(loop.snapshot().adPanelOpen).toBe(false)
  })

  it('확정한 광고가 들어가기 전에는 개입을 열 수 없다', () => {
    const { loop } = setup()
    loop.confirmAd(['relief', 'reset'])
    loop.openIntervention()
    expect(loop.snapshot()).toMatchObject({ interventionOpen: false, slowmo: 'none' })
  })
})

describe('BroadcastLoop 종료', () => {
  it('방송이 끝나면 열려 있던 개입을 닫고 더 돌지 않는다', () => {
    const { broadcast, loop } = setup()
    loop.openIntervention()
    broadcast.phase = 'ended'
    loop.frame(FRAME)
    expect(loop.snapshot()).toMatchObject({ interventionOpen: false, ended: true })
    loop.openIntervention()
    expect(loop.snapshot().interventionOpen).toBe(false)
    expect(broadcast.steps).toHaveLength(0)
  })
})

describe('스텝 알림', () => {
  it('onStep은 실제로 돈 스텝마다 한 번 불리고 광고 중에는 불리지 않는다', () => {
    const broadcast = new FakeBroadcast()
    let calls = 0
    const loop = new BroadcastLoop(broadcast, () => {
      calls += 1
    })
    for (let i = 0; i < 10; i++) loop.frame(FRAME)
    expect(broadcast.steps.length).toBeGreaterThan(0)
    expect(calls).toBe(broadcast.steps.length)

    loop.confirmAd(['reset', 'relief'])
    for (let i = 0; i < 3; i++) loop.frame(FRAME)
    expect(loop.snapshot().adBreak).toBe(true)
    const beforeAd = calls
    expect(beforeAd).toBe(broadcast.steps.length)
    for (let i = 0; i < 10; i++) loop.frame(FRAME)
    expect(calls).toBe(beforeAd)
  })
})
