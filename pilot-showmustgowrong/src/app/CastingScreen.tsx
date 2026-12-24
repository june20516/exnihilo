import { useState, type DragEvent } from 'react'
import { TOLERANCE_COUNT } from '@/content/balance'
import { SEAT_DEFS } from '@/content/seats'
import { SEATS, type PersonDef, type Seat } from '@/content/types'
import { performerArtUrl } from '@/render/performerArt'
import { benchOf, placeAt, seatedAll, seatTakenBy, toggleSeated, type Casting } from './casting'
import { WEIGHT_LABELS } from './labels'

interface CastingScreenProps {
  people: readonly PersonDef[]
  casting: Casting
  onChange(casting: Casting): void
  onRedraw(): void
  /** 네 자리가 다 찼을 때만 불린다 */
  onDone(): void
}

const startDragging = (id: string) => (event: DragEvent) => {
  event.dataTransfer.setData('text/plain', id)
  event.dataTransfer.effectAllowed = 'move'
}

/** 후보 여섯 명 중 넷을 자리에 앉히는 화면(섭외 spec 4절). 누구와 잘 맞는지는 알려 주지 않는다 */
export function CastingScreen({ people, casting, onChange, onRedraw, onDone }: CastingScreenProps) {
  const personOf = (id: string | null) => people.find((person) => person.id === id)
  const complete = seatedAll(casting) !== null
  const bench = benchOf(casting)
  const toggle = (id: string) => onChange(toggleSeated(casting, id))

  return (
    <main
      data-testid="casting"
      className="flex h-screen items-center justify-center overflow-hidden bg-slate-950 text-slate-100"
    >
      <div className="flex h-[690px] w-[1220px] flex-col gap-3">
        <header className="flex items-end gap-3">
          <h1 className="text-2xl font-black text-amber-300">오늘의 섭외</h1>
          <p className="pb-0.5 text-sm text-slate-400">
            후보를 눌러 앉히거나 원하는 자리로 끌어 놓으세요. 앉은 사람을 누르면 빠지고, 끌면 자리를 맞바꿉니다
          </p>
        </header>

        <section aria-label="자리" className="grid h-[210px] grid-cols-4 gap-3">
          {SEATS.map((seat) => (
            <SeatSlot
              key={seat}
              seat={seat}
              person={personOf(casting.seats[seat])}
              onRemove={toggle}
              onDropPerson={(id) => onChange(placeAt(casting, id, seat))}
            />
          ))}
        </section>

        <section aria-label="후보" className="grid min-h-0 flex-1 grid-cols-6 gap-3">
          {casting.candidates.map((id) => {
            const person = personOf(id)
            if (person === undefined) return null
            return (
              <CandidateCard
                key={id}
                person={person}
                seat={seatTakenBy(casting, id)}
                benchOrder={complete ? bench.indexOf(id) + 1 : 0}
                onToggle={() => toggle(id)}
              />
            )
          })}
        </section>

        <div className="grid grid-cols-[260px_1fr] gap-3">
          <button
            type="button"
            data-testid="redraw"
            onClick={onRedraw}
            className="h-14 rounded-xl border-2 border-slate-600 bg-slate-900 text-lg font-bold text-slate-200 hover:border-sky-400 active:translate-y-px"
          >
            후보 다시 뽑기
          </button>
          <button
            type="button"
            data-testid="plan-cue-sheet"
            disabled={!complete}
            onClick={onDone}
            className="h-14 rounded-xl border-2 border-amber-300 bg-amber-400 text-xl font-black text-slate-950 hover:bg-amber-300 active:translate-y-px disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-500"
          >
            {complete ? '큐시트 짜기' : '네 자리를 모두 채우세요'}
          </button>
        </div>
      </div>
    </main>
  )
}

interface SeatSlotProps {
  seat: Seat
  person: PersonDef | undefined
  onRemove(id: string): void
  onDropPerson(id: string): void
}

function SeatSlot({ seat, person, onRemove, onDropPerson }: SeatSlotProps) {
  const [hovered, setHovered] = useState(false)
  const { name, trait } = SEAT_DEFS[seat]
  const dropHandlers = {
    // 기본 동작을 막아야 놓을 수 있는 곳이 된다
    onDragOver: (event: DragEvent) => {
      event.preventDefault()
      setHovered(true)
    },
    onDragLeave: () => setHovered(false),
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      setHovered(false)
      onDropPerson(event.dataTransfer.getData('text/plain'))
    },
  }
  const frame = `flex h-full w-full rounded-xl border-2 ${hovered ? 'border-sky-300 bg-slate-700' : ''}`

  if (person === undefined) {
    return (
      <div
        data-testid={`seat-${seat}`}
        {...dropHandlers}
        className={`${frame} flex-col items-center justify-center gap-1 border-dashed border-slate-600 text-slate-500`}
      >
        <span className="text-2xl font-black text-slate-300">{name}</span>
        <span className="text-sm">비어 있음</span>
        <span className="text-sm text-slate-300">{trait}</span>
      </div>
    )
  }
  return (
    <button
      type="button"
      data-testid={`seat-${seat}`}
      data-person={person.id}
      draggable
      onDragStart={startDragging(person.id)}
      onClick={() => onRemove(person.id)}
      {...dropHandlers}
      className={`${frame} cursor-grab items-end gap-2 overflow-hidden bg-slate-800 px-3 pt-2 text-left`}
      style={{ borderColor: hovered ? undefined : person.color }}
    >
      <img
        src={performerArtUrl(person.id, 'idle')}
        alt=""
        draggable={false}
        className="h-full w-[120px] shrink-0 object-contain object-bottom"
      />
      <span className="mb-4 min-w-0 flex-1">
        <span className="block text-xl font-black text-amber-300">{name}</span>
        <span className="block text-lg leading-tight font-black" style={{ color: person.color }}>
          {person.shortName}
        </span>
        <span className="mt-2 block text-xs leading-snug break-keep text-slate-300">{trait}</span>
        <span className="mt-1 block text-xs text-slate-500">누르면 뺌</span>
      </span>
    </button>
  )
}

interface CandidateCardProps {
  person: PersonDef
  seat: Seat | null
  /** 대기석 투입 순서(1부터). 아직 정해지지 않았거나 자리에 앉았으면 0 */
  benchOrder: number
  onToggle(): void
}

function CandidateCard({ person, seat, benchOrder, onToggle }: CandidateCardProps) {
  const status = seat !== null ? SEAT_DEFS[seat].name : benchOrder > 0 ? `대기 ${benchOrder}` : null
  return (
    <button
      type="button"
      data-testid={`candidate-${person.id}`}
      aria-pressed={seat !== null}
      draggable
      onDragStart={startDragging(person.id)}
      onClick={onToggle}
      className={`relative flex min-h-0 cursor-grab flex-col gap-1.5 overflow-hidden rounded-xl border-2 p-3 text-left ${
        seat === null ? 'border-slate-700 bg-slate-900 hover:border-sky-400' : 'border-amber-300 bg-slate-800'
      }`}
    >
      {status !== null && (
        <span
          className={`absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-sm font-black ${
            seat === null ? 'bg-slate-700 text-slate-200' : 'bg-amber-300 text-slate-950'
          }`}
        >
          {status}
        </span>
      )}
      <span className="flex min-h-0 flex-1 items-end justify-center">
        <img
          src={performerArtUrl(person.id, 'idle')}
          alt=""
          draggable={false}
          className="h-full min-h-0 object-contain object-bottom"
        />
      </span>
      <span className="text-[15px] leading-tight font-black break-keep" style={{ color: person.color }}>
        {person.name}
      </span>
      <span className="text-xs leading-snug font-bold break-keep text-slate-200">{person.bio}</span>
      <span className="text-[11px] leading-snug break-keep text-slate-400">{person.tendency}</span>
      <span className="flex gap-3 text-xs text-slate-300">
        <span>내성 {TOLERANCE_COUNT[person.tolerance]}</span>
        <span>체급 {WEIGHT_LABELS[person.weight]}</span>
      </span>
    </button>
  )
}
