import type { StandingOrderDef } from '@/content/types'
import type { PhenomenonEvent } from './phenomena'

/** 이번 스텝에 일어난 일 */
export interface StandingOrderInput {
  events: readonly PhenomenonEvent[]
  /** 이번 스텝에 바닥에 넘어진 출연자 id */
  falls: readonly string[]
  /** 무대에서 활동 중인 출연자 id */
  activeIds: readonly string[]
  /** 이탈한 사람까지 모든 출연자 id. 박차고 나가는 분노도 출연자의 분노다 */
  performerIds: ReadonlySet<string>
}

/** 조건부 지시 한 장을 지켜본다. 방송마다 하나를 만들고, 한 번 발동하면 끝난다 */
export class StandingOrderWatch {
  readonly def: StandingOrderDef
  private hasFired = false

  constructor(def: StandingOrderDef) {
    this.def = def
  }

  get fired(): boolean {
    return this.hasFired
  }

  /** 발동하면 따라갈 출연자 id(따라가지 않는 카드는 null)를 담아 돌려주고, 아니면 null */
  check(input: StandingOrderInput): { targetId: string | null } | null {
    if (this.hasFired) return null
    const { follow } = this.def
    const causer = this.causers(input).find((id) => !follow || input.activeIds.includes(id))
    if (causer === undefined) return null
    this.hasFired = true
    return { targetId: follow ? causer : null }
  }

  /** 조건을 일으킨 쪽(출연자, 장비, 관객, 방송)의 id를 일어난 순서로 */
  private causers({ events, falls, performerIds }: StandingOrderInput): string[] {
    const { when } = this.def
    if (when.kind === 'fall') return [...falls]
    const kind = when.kind === 'silence' ? 'silence' : when.event
    const performersOnly = when.kind === 'event' && when.by === 'performer'
    return events
      .filter((event) => event.kind === kind && event.intensity >= when.min)
      .map((event) => event.sourceId)
      .filter((id) => !performersOnly || performerIds.has(id))
  }
}
