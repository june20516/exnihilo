import { useState } from 'react'
import { openerOf, startSummaryOf } from '@/content/cornerSummary'
import type { CueSheet } from '@/content/cueSheet'
import type { CornerDef, PerformerDef, ShowTemplate, StandingOrderDef } from '@/content/types'
import { performerArtUrl } from '@/render/performerArt'
import { completeCueSheet, toggleCorner, type CueSheetDraft } from './cueSheetDraft'

interface CueSheetScreenProps {
  template: ShowTemplate
  orders: readonly StandingOrderDef[]
  performers: readonly PerformerDef[]
  initial: CueSheetDraft
  notice: string | null
  onStart(sheet: CueSheet): void
  /** 섭외 화면으로 돌아간다. 고르던 큐시트를 함께 넘긴다 */
  onBack(draft: CueSheetDraft): void
}

/** 오프닝이 방송의 첫 코너라, 고르는 칸의 순서 번호는 2부터다 */
const FIRST_SLOT_ORDER = 2

/** 방송 전에 코너 두 개와 조건부 지시 한 장을 고르는 화면(큐시트 spec 5.1) */
export function CueSheetScreen({ template, orders, performers, initial, notice, onStart, onBack }: CueSheetScreenProps) {
  const [draft, setDraft] = useState(initial)
  const sheet = completeCueSheet(draft)
  const slotsFull = draft.corners.every((id) => id !== null)
  const toggle = (cornerId: string) => setDraft((current) => toggleCorner(current, cornerId))

  return (
    <main
      data-testid="cue-sheet"
      className="flex h-screen items-center justify-center overflow-hidden bg-slate-950 text-slate-100"
    >
      <div className="flex h-[690px] w-[1220px] flex-col gap-3">
        <header className="flex items-end gap-3">
          <h1 className="text-2xl font-black text-amber-300">오늘의 큐시트</h1>
          <p className="pb-0.5 text-sm text-slate-400">
            {template.name} · 코너 두 개와 조건부 지시 한 장을 고르세요. 고른 코너를 누르면 빠집니다
          </p>
          {notice !== null && (
            <p role="status" className="ml-auto rounded-full bg-sky-900 px-3 py-1 text-sm font-bold text-sky-200">
              {notice} · 한 번 더 시작을 누르세요
            </p>
          )}
        </header>

        <ol className="grid grid-cols-3 gap-3">
          <li
            data-testid="cue-slot-opening"
            className="flex h-[76px] items-center gap-3 rounded-xl border-2 border-slate-700 bg-slate-900 px-4"
          >
            <OrderBadge order={1} />
            <span>
              <span className="block text-lg font-black text-slate-300">{template.opening.label}</span>
              <span className="block text-xs text-slate-500">고정 · {startSummaryOf(template.opening, performers)}</span>
            </span>
          </li>
          {draft.corners.map((cornerId, index) => (
            <li key={index}>
              <CueSlot
                index={index}
                corner={template.cornerPool.find(({ id }) => id === cornerId)}
                performers={performers}
                onRemove={toggle}
              />
            </li>
          ))}
        </ol>

        <section aria-label="코너 후보" className="grid min-h-0 flex-1 grid-cols-5 gap-3">
          {template.cornerPool.map((corner) => {
            const slot = draft.corners.indexOf(corner.id)
            return (
              <CornerCard
                key={corner.id}
                corner={corner}
                performers={performers}
                order={slot < 0 ? null : slot + FIRST_SLOT_ORDER}
                blocked={slot < 0 && slotsFull}
                onToggle={() => toggle(corner.id)}
              />
            )
          })}
        </section>

        <section aria-label="조건부 지시">
          <h2 className="mb-1.5 text-sm font-bold text-slate-300">
            조건부 지시 <span className="font-normal text-slate-500">처음 그 일이 생기면 카메라가 한 번 알아서 움직입니다</span>
          </h2>
          <div className="grid grid-cols-5 gap-3">
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                selected={order.id === draft.standingOrderId}
                onSelect={() => setDraft((current) => ({ ...current, standingOrderId: order.id }))}
              />
            ))}
          </div>
        </section>

        <div className="grid grid-cols-[260px_1fr] gap-3">
          <button
            type="button"
            data-testid="back-to-casting"
            onClick={() => onBack(draft)}
            className="h-14 rounded-xl border-2 border-slate-600 bg-slate-900 text-lg font-bold text-slate-200 hover:border-sky-400 active:translate-y-px"
          >
            섭외로 돌아가기
          </button>
          <button
            type="button"
            data-testid="start-broadcast"
            disabled={sheet === null}
            onClick={() => sheet !== null && onStart(sheet)}
            className="h-14 rounded-xl border-2 border-red-400 bg-red-600 text-xl font-black text-white hover:bg-red-500 active:translate-y-px disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-500"
          >
            {sheet === null ? '코너 두 개를 채우세요' : '방송 시작'}
          </button>
        </div>
      </div>
    </main>
  )
}

function OrderBadge({ order }: { order: number }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-300 text-base font-black text-slate-950">
      {order}
    </span>
  )
}

interface CueSlotProps {
  index: number
  corner: CornerDef | undefined
  performers: readonly PerformerDef[]
  onRemove(cornerId: string): void
}

function CueSlot({ index, corner, performers, onRemove }: CueSlotProps) {
  const frame = 'flex h-[76px] w-full items-center gap-3 rounded-xl border-2 px-4 text-left'
  const testId = `cue-slot-${index + 1}`
  if (corner === undefined) {
    return (
      <div data-testid={testId} className={`${frame} border-dashed border-slate-600 text-slate-500`}>
        <span className="text-base font-bold">{index + FIRST_SLOT_ORDER}번째 코너를 아래에서 고르세요</span>
      </div>
    )
  }
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => onRemove(corner.id)}
      className={`${frame} border-amber-300 bg-slate-800 hover:border-red-400`}
    >
      <OrderBadge order={index + FIRST_SLOT_ORDER} />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-black">{corner.label}</span>
        <span className="block truncate text-xs text-slate-400">{startSummaryOf(corner, performers)}</span>
      </span>
      <span className="text-xs text-slate-500">누르면 뺌</span>
    </button>
  )
}

interface CornerCardProps {
  corner: CornerDef
  performers: readonly PerformerDef[]
  /** 고른 카드면 방송에서의 순서, 아니면 null */
  order: number | null
  /** 빈칸이 없어 고를 수 없는가 */
  blocked: boolean
  onToggle(): void
}

function CornerCard({ corner, performers, order, blocked, onToggle }: CornerCardProps) {
  const opener = openerOf(corner, performers)
  return (
    <button
      type="button"
      data-testid={`corner-card-${corner.id}`}
      data-order={order ?? undefined}
      aria-pressed={order !== null}
      disabled={blocked}
      onClick={onToggle}
      className={`relative flex min-h-0 flex-col gap-2 rounded-xl border-2 p-3 text-left disabled:opacity-45 ${
        order === null
          ? 'border-slate-700 bg-slate-900 enabled:hover:border-sky-400'
          : 'border-amber-300 bg-slate-800'
      }`}
    >
      {order !== null && (
        <span className="absolute top-2 right-2">
          <OrderBadge order={order} />
        </span>
      )}
      <span className="flex min-h-0 flex-1 items-end justify-center">
        {opener === undefined ? (
          <span className="pb-6 text-5xl">👏</span>
        ) : (
          <img src={performerArtUrl(opener.id, 'idle')} alt="" className="h-full min-h-0 object-contain" />
        )}
      </span>
      <span className="text-lg leading-tight font-black">{corner.label}</span>
      <CardFact label="여는 사람" color={opener?.color}>
        {opener?.shortName ?? '관객'}
      </CardFact>
      <CardFact label="시작할 때">{startSummaryOf(corner, performers)}</CardFact>
      <CardFact label="코너 내내">{corner.effectSummary ?? '특별한 효과 없음'}</CardFact>
    </button>
  )
}

function CardFact({ label, color, children }: { label: string; color?: string; children: string }) {
  return (
    <span className="block text-[13px] leading-snug break-keep">
      <span className="mr-1.5 text-[11px] text-slate-500">{label}</span>
      <span style={{ color }} className="font-bold">
        {children}
      </span>
    </span>
  )
}

interface OrderCardProps {
  order: StandingOrderDef
  selected: boolean
  onSelect(): void
}

function OrderCard({ order, selected, onSelect }: OrderCardProps) {
  return (
    <button
      type="button"
      data-testid={`order-card-${order.id}`}
      aria-pressed={selected}
      onClick={onSelect}
      className={`h-16 rounded-xl border-2 px-3 text-left text-sm leading-snug font-bold break-keep ${
        selected ? 'border-amber-300 bg-slate-800' : 'border-slate-700 bg-slate-900 hover:border-sky-400'
      }`}
    >
      {order.label}
    </button>
  )
}
