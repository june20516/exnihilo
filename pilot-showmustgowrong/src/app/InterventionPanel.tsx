import type { Ref } from 'react'
import type { CameraDef, PerformerDef, StaffDef } from '@/content/types'
import type { BroadcastInput, BroadcastView } from '@/sim/engine'
import { PERSON_KEYS, useHotkeys } from './hotkeys'
import { interventionTargets, type InterventionTarget } from './interventionTargets'
import { KeyCap } from './KeyCap'
import { TargetCard } from './TargetCard'

interface InterventionPanelProps {
  view: BroadcastView
  performers: ReadonlyMap<string, PerformerDef>
  staff: readonly StaffDef[]
  cameras: readonly CameraDef[]
  /** 사건을 낸 쪽(출연자, 스태프, 장비, 관객)의 짧은 이름 */
  nameOf(id: string): string
  /** 사람 단축키가 붙는 차례 */
  hotkeyIds: readonly string[]
  selected: InterventionTarget | null
  onSelect(target: InterventionTarget): void
  onDirect(input: BroadcastInput): void
  onClose(): void
  cardRef?: Ref<HTMLElement>
}

/**
 * 개입 중 왼쪽 칸(추세 그래프와 로그 자리)을 덮는 판단 카드. 위에 대상 탭(출연자 색 글자), 대상을 고르면
 * 그 아래에 판단 카드. 남은 선택 시간은 스튜디오 위 SLOW 배지에 크게 보인다.
 */
export function InterventionPanel({
  view,
  performers,
  staff,
  cameras,
  nameOf,
  hotkeyIds,
  selected,
  onSelect,
  onDirect,
  onClose,
  cardRef,
}: InterventionPanelProps) {
  const options = interventionTargets(view, performers, staff, cameras, nameOf)
  const current = options.find(
    (option) => option.target.kind === selected?.kind && option.target.id === selected.id,
  )
  useHotkeys(PERSON_KEYS, (index) => {
    const pressed = options.find(({ target }) => target.id === hotkeyIds[index])
    if (pressed !== undefined) onSelect(pressed.target)
  })
  return (
    <section data-testid="intervention-panel" className="flex min-h-0 flex-1 flex-col gap-2">
      <header className="flex items-center justify-between">
        <span className="text-sm font-black text-red-300">개입 · 누구에게?</span>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white"
        >
          닫기 (Esc)
        </button>
      </header>
      <ul className="flex flex-wrap gap-1">
        {options.map((option) => {
          const isSelected = option === current
          return (
            <li key={`${option.target.kind}:${option.target.id}`}>
              <button
                type="button"
                data-testid={`target-${option.target.id}`}
                aria-pressed={isSelected}
                onClick={() => onSelect(option.target)}
                style={{
                  color: option.color ?? '#E2E8F0',
                  borderColor: isSelected ? (option.color ?? '#FCD34D') : undefined,
                }}
                className={`rounded-md border-2 px-2 py-0.5 text-xs font-black ${
                  isSelected
                    ? 'bg-slate-950'
                    : 'border-slate-600 bg-slate-800 hover:border-amber-300'
                }`}
              >
                <KeyCap>{PERSON_KEYS[hotkeyIds.indexOf(option.target.id)]}</KeyCap> {option.shortName}
                {option.toleranceLeft === 0 && (
                  <span className="ml-1 rounded bg-red-700 px-1 font-bold text-white">⚠ 한계</span>
                )}
                {option.toleranceLeft !== null && option.toleranceLeft > 0 && (
                  <span className="ml-1 font-normal opacity-80">내성 {option.toleranceLeft}</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {current === undefined ? (
        <p className="rounded-lg border-2 border-dashed border-slate-700 p-3 text-xs leading-5 text-slate-400">
          화면의 출연자나 스튜디오의 카메라 감독을 누르거나 위에서 고르면(글자 키) 대상 카드가 열립니다.
        </p>
      ) : (
        <TargetCard option={current} onDirect={onDirect} cardRef={cardRef} />
      )}
    </section>
  )
}
