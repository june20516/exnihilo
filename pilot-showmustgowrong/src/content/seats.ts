import { addSensitivities } from './commonMind'
import { tuned } from './tuning'
import {
  SEATS,
  type DirectiveDef,
  type PerformerDef,
  type PersonDef,
  type Seat,
  type SensitivityDef,
} from './types'

interface SeatDef {
  /** 화면에 보이는 자리 이름 */
  name: string
  /** 누가 앉든 그 자리가 주는 지시. 다른 자리와의 관계를 건드린다 */
  directive: DirectiveDef
  /** 그 자리에 앉으면 어떻게 되는지 한 줄(섭외 화면) */
  trait: string
  /** 누가 앉든 방송 내내 더 쌓이는 감정. 그 사람의 규칙에 더한다 */
  feelings: SensitivityDef[]
}

export const SEAT_DEFS: Record<Seat, SeatDef> = {
  host: {
    name: 'MC',
    directive: {
      id: 'pressGuest',
      label: '게스트를 몰아붙이세요',
      expect: '게스트에게 쏘아붙여 짜증을 돋운다',
      effect: {
        kind: 'goad',
        target: { tag: 'guest' },
        emotion: 'irritation',
        action: { pose: 'angry', emits: [{ kind: 'anger', intensity: 1, target: { tag: 'guest' } }] },
      },
    },
    trait: '진행이 밋밋하면 불안해진다',
    feelings: [
      {
        emotion: 'anxiety',
        on: 'situation',
        situation: { kind: 'silence' },
        perShowMinute: tuned('seat.host.anxiety.silence.perShowMinute'),
        label: { noun: '진행 부담', clause: '밋밋한 진행에 속이 타는' },
      },
    ],
  },
  panel: {
    name: '패널',
    directive: {
      id: 'cutHost',
      label: 'MC 한 번 끊어 주세요',
      expect: 'MC의 말을 웃음으로 끊어 짜증을 돋운다',
      effect: {
        kind: 'goad',
        target: { tag: 'host' },
        emotion: 'irritation',
        action: { pose: 'laugh', emits: [{ kind: 'laughter', intensity: 1, target: { tag: 'host' } }] },
      },
    },
    trait: '누가 웃으면 덩달아 들뜬다',
    feelings: [
      {
        emotion: 'excitement',
        on: 'event',
        kind: 'laughter',
        scope: 'perceived',
        amount: tuned('seat.panel.excitement.laughter.amount'),
      },
    ],
  },
  guest: {
    name: '게스트',
    directive: {
      id: 'confrontPanel',
      label: '패널에게 따지세요',
      expect: '패널에게 따져 짜증을 돋운다',
      effect: {
        kind: 'goad',
        target: { tag: 'panel' },
        emotion: 'irritation',
        action: { pose: 'angry', emits: [{ kind: 'anger', intensity: 1, target: { tag: 'panel' } }] },
      },
    },
    trait: '자기를 비웃거나 몰아세우면 더 욱한다',
    feelings: (['anger', 'laughter'] as const).map((kind) => ({
      emotion: 'irritation',
      on: 'event',
      kind,
      scope: 'targetsSelf',
      amount: tuned('seat.guest.irritation.targeted.amount'),
    })),
  },
  challenger: {
    name: '도전자',
    directive: {
      id: 'approachHost',
      label: 'MC한테 가 보세요',
      expect: 'MC에게 돌진해 겁을 준다(충돌 위험)',
      effect: {
        kind: 'goad',
        target: { tag: 'host' },
        emotion: 'anxiety',
        action: { pose: 'idle', move: { type: 'dash', toward: { tag: 'host' }, speed: 6 }, emits: [] },
      },
    },
    trait: '시끄럽거나 부딪히면 달아오른다',
    feelings: [
      {
        emotion: 'excitement',
        on: 'event',
        kind: 'noise',
        scope: 'perceived',
        amount: tuned('seat.challenger.excitement.noise.amount'),
      },
      {
        emotion: 'excitement',
        on: 'event',
        kind: 'impact',
        scope: 'targetsSelf',
        amount: tuned('seat.challenger.excitement.impact.amount'),
      },
    ],
  },
}

const NO_SEAT_ROLE = '자리 없음'

/** 그 자리 사람을 부추기는 지시인가. 자기가 그 자리에 앉으면 상대가 자기 자신이 된다 */
function goadsSeat({ effect }: DirectiveDef, seat: Seat): boolean {
  return effect.kind === 'goad' && effect.target.tag === seat
}

/** 사람을 자리에 앉혀 방송용 출연자로 만든다. 자리 지시는 그 사람의 첫 지시 다음에 오고, 자리의 감정은 그 사람의 감정 규칙에 더한다 */
export function takeSeat(person: PersonDef, seat: Seat): PerformerDef {
  const { name, directive, feelings } = SEAT_DEFS[seat]
  const { mind } = person
  const [first, ...rest] = person.directives.filter((own) => !goadsSeat(own, seat))
  return {
    ...person,
    role: name,
    tags: [...person.tags, seat],
    directives: first === undefined ? [directive] : [first, directive, ...rest],
    ...(mind !== undefined && { mind: { ...mind, sensitivities: addSensitivities(mind.sensitivities, feelings) } }),
  }
}

export function waitOnBench(person: PersonDef): PerformerDef {
  return { ...person, role: NO_SEAT_ROLE }
}

/** 앉은 자리. 자리가 없으면 null */
export function seatOf({ tags }: Pick<PerformerDef, 'tags'>): Seat | null {
  return SEATS.find((seat) => tags.includes(seat)) ?? null
}

/** 자리 순서대로 무대에 서는 출연자와 대기석. 무대에 선 순서가 home spot 순서다 */
export function castLineup(
  seats: Record<Seat, PersonDef>,
  bench: readonly PersonDef[],
): { performers: PerformerDef[]; bench: PerformerDef[] } {
  const everyone = [...SEATS.map((seat) => seats[seat]), ...bench]
  const repeated = everyone.find((person, index) => everyone.some((other, at) => at < index && other.id === person.id))
  if (repeated !== undefined) throw new Error(`같은 사람을 두 번 섭외할 수 없습니다: ${repeated.name}`)
  return {
    performers: SEATS.map((seat) => takeSeat(seats[seat], seat)),
    bench: bench.map(waitOnBench),
  }
}
