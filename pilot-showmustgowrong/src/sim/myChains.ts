import type { EmotionId } from '@/content/types'
import { isStir, type PhenomenonEvent } from './phenomena'

/** running: 번지는 중, scored: 송출됨, offAir: 하나도 송출되지 않음, fizzled: 싱겁게 끝남, quiet: 사건이 없음 */
export type ChainState = 'running' | 'scored' | 'offAir' | 'fizzled' | 'quiet'

/** 연쇄의 번짐 하나. 첫 번짐은 지시받은 사람이라 fromId가 null이다. */
export interface ChainLink {
  sourceId: string
  fromId: string | null
  onAir: boolean
}

/** 지시로 바뀐 감정 */
export interface ChainMoodShift {
  actorId: string
  emotion: EmotionId
  from: number
  to: number
}

/** 출연자 지시에서 시작된 연쇄 하나(my-chain spec 2절) */
export interface MyChain {
  id: number
  /** 이 연쇄에 내린 지시 횟수와 마지막으로 지시받은 사람 */
  cue: { count: number; actorId: string }
  state: ChainState
  links: ChainLink[]
  /** 송출되어 늘린 시청자(천 명) */
  viewers: number
  shift: ChainMoodShift | null
}

interface TrackedChain extends MyChain {
  /** 마지막 지시가 헛쳤을 때의 번짐 수. 헛치지 않았으면 null. 그 뒤 더 번지지 않으면 피식이다 */
  fizzledAt: number | null
  hasEvents: boolean
  /** 마지막 지시가 방송 전체에서 몇 번째 지시였는가 */
  lastCueOrder: number
  lastStep: number
  settledStep: number
  /** "원인 id|낸 쪽" → 그 번짐. 같은 원인에 같은 쪽이 낸 사건을 한 번만 세게 한다 */
  linkByCause: Map<string, ChainLink>
}

function goadKey(actorId: string, emotion: EmotionId): string {
  return `${actorId}|${emotion}`
}

/** 내가 일으킨 연쇄를 기록하기만 한다. 판정, 점수, 난수에는 영향을 주지 않는다. */
export class MyChains {
  private readonly settleSteps: number
  /** 연쇄 id는 배열 index + 1이다 */
  private readonly chains: TrackedChain[] = []
  private readonly linkByEvent = new Map<number, ChainLink>()
  private readonly goads = new Map<string, number>()
  private cueOrder = 0

  constructor(settleSteps: number) {
    this.settleSteps = settleSteps
  }

  /** 지시를 기록하고 연쇄 id를 돌려준다. 이을 연쇄(chainId)가 없으면 새로 연다. */
  cue(actorId: string, step: number, chainId?: number): number {
    this.cueOrder += 1
    if (chainId === undefined) return this.open(actorId, step)
    const chain = this.get(chainId)
    chain.cue = { count: chain.cue.count + 1, actorId }
    chain.shift = null
    chain.fizzledAt = null
    chain.lastCueOrder = this.cueOrder
    this.resume(chain, step)
    return chainId
  }

  setShift(chainId: number, shift: ChainMoodShift): void {
    this.get(chainId).shift = shift
  }

  fizzle(chainId: number): void {
    const chain = this.get(chainId)
    chain.fizzledAt = chain.links.length
  }

  rememberGoad(chainId: number, actorId: string, emotion: EmotionId): void {
    this.goads.set(goadKey(actorId, emotion), chainId)
  }

  /** 그 사람의 그 감정을 마지막으로 부추긴 연쇄 */
  goadedBy(actorId: string, emotion: EmotionId): number | undefined {
    return this.goads.get(goadKey(actorId, emotion))
  }

  /** 연쇄에 속한 사건을 기록한다. 속하지 않은 사건과 기척은 건너뛴다. */
  record(event: PhenomenonEvent, cause: PhenomenonEvent | null): void {
    if (event.chainId === undefined || isStir(event)) return
    const chain = this.get(event.chainId)
    const known = this.knownLink(chain, event)
    const link = known ?? this.addLink(chain, event, cause)
    this.linkByEvent.set(event.id, link)
    chain.hasEvents = true
    if (known === null) this.resume(chain, event.step)
    else if (chain.state === 'running') chain.lastStep = event.step
  }

  recordAired(event: PhenomenonEvent, viewers: number): void {
    const link = this.linkByEvent.get(event.id)
    if (event.chainId === undefined || link === undefined) return
    link.onAir = true
    this.get(event.chainId).viewers += viewers
  }

  /** 한동안 번지지 않은 연쇄를 끝낸다. */
  settle(step: number): void {
    for (const chain of this.chains) {
      if (chain.state !== 'running' || step - chain.lastStep < this.settleSteps) continue
      chain.state = settledState(chain)
      chain.settledStep = step
    }
  }

  /** 화면에 보일 연쇄: 진행 중인 것 가운데 가장 최근에 지시한 것, 없으면 마지막에 끝난 것 */
  current(): MyChain | null {
    const running = this.chains.filter((chain) => chain.state === 'running')
    if (running.length > 0) return latest(running, (chain) => chain.lastCueOrder)
    return latest(this.chains, (chain) => chain.settledStep)
  }

  /** 시청자를 가장 많이 늘린 연쇄(같으면 번짐이 많은 것). 늘린 것이 없으면 null */
  best(): MyChain | null {
    const [best] = this.chains
      .filter((chain) => chain.viewers > 0)
      .sort((a, b) => b.viewers - a.viewers || b.links.length - a.links.length)
    return best ?? null
  }

  private open(actorId: string, step: number): number {
    const id = this.chains.length + 1
    this.chains.push({
      id,
      cue: { count: 1, actorId },
      state: 'running',
      links: [{ sourceId: actorId, fromId: null, onAir: false }],
      viewers: 0,
      shift: null,
      fizzledAt: null,
      hasEvents: false,
      lastCueOrder: this.cueOrder,
      lastStep: step,
      settledStep: step,
      linkByCause: new Map(),
    })
    return id
  }

  /** 새 번짐이 아니라 이미 센 번짐에 속한 사건이면 그 번짐 */
  private knownLink(chain: TrackedChain, event: PhenomenonEvent): ChainLink | null {
    const last = chain.links[chain.links.length - 1]
    if (last.sourceId === event.sourceId) return last
    return chain.linkByCause.get(`${event.causeId}|${event.sourceId}`) ?? null
  }

  private addLink(
    chain: TrackedChain,
    event: PhenomenonEvent,
    cause: PhenomenonEvent | null,
  ): ChainLink {
    const last = chain.links[chain.links.length - 1]
    // 부추긴 사람이 연쇄 밖의 사건 때문에 터졌으면 연쇄의 마지막 사람에게서 번진 것으로 본다
    const fromId = cause?.chainId === chain.id ? cause.sourceId : last.sourceId
    const link: ChainLink = { sourceId: event.sourceId, fromId, onAir: false }
    chain.links.push(link)
    chain.linkByCause.set(`${event.causeId}|${event.sourceId}`, link)
    return link
  }

  private resume(chain: TrackedChain, step: number): void {
    chain.state = 'running'
    chain.lastStep = step
  }

  private get(chainId: number): TrackedChain {
    const chain = this.chains[chainId - 1]
    if (chain === undefined) throw new Error(`없는 연쇄입니다: ${chainId}`)
    return chain
  }
}

/** 값이 가장 큰 연쇄. 같으면 나중에 연 것, 없으면 null */
function latest(
  chains: readonly TrackedChain[],
  valueOf: (chain: TrackedChain) => number,
): TrackedChain | null {
  return chains.reduce<TrackedChain | null>(
    (best, chain) => (best === null || valueOf(chain) >= valueOf(best) ? chain : best),
    null,
  )
}

function settledState(chain: TrackedChain): ChainState {
  if (chain.fizzledAt === chain.links.length) return 'fizzled'
  if (!chain.hasEvents) return 'quiet'
  return chain.links.some((link) => link.onAir) ? 'scored' : 'offAir'
}
