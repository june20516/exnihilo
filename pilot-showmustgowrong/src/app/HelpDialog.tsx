import { useEffect, type ReactNode } from 'react'
import { isTextEntry } from '@/kit/tuning'
import type { BroadcastSetup } from '@/sim/engine'
import { DIRECTIVE_KEYS, HELP_KEYS, hotkeyPersonIds, keyIndex, PERSON_KEYS } from './hotkeys'
import { KeyCap } from './KeyCap'
import { SWITCHER_KEYS } from './labels'

interface HelpDialogProps {
  setup: BroadcastSetup
  onClose(): void
}

/** 방송 중 단축키와 마우스 조작을 모아 보여 주는 창. 열려 있는 동안 누른 키는 게임으로 넘기지 않는다 */
export function HelpDialog({ setup, onClose }: HelpDialogProps) {
  useEffect(() => {
    // 캡처 단계에서 받아 전파를 멈추므로, 창을 닫은 Esc가 개입·광고 패널까지 닫지 않는다
    const listener = (event: KeyboardEvent): void => {
      if (isTextEntry(event.target)) return
      event.stopPropagation()
      if (event.key === 'Escape' || keyIndex(event, HELP_KEYS) !== null) onClose()
    }
    window.addEventListener('keydown', listener, { capture: true })
    return () => window.removeEventListener('keydown', listener, { capture: true })
  }, [onClose])

  const { performers, bench, staff, show } = setup
  const people = new Map([...performers, ...bench, ...staff].map((person) => [person.id, person.shortName]))
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 text-slate-200">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="도움말"
        className="w-[680px] rounded-2xl border-[3px] border-amber-300 bg-slate-900 p-5 shadow-[6px_6px_0_#000]"
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-black text-amber-300">
            도움말 <span className="text-sm font-bold text-slate-400">방송이 잠시 멈춰 있습니다</span>
          </h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-lg border-2 border-slate-600 px-3 py-1 text-sm font-bold hover:border-amber-300"
          >
            닫기 (Esc)
          </button>
        </header>
        <dl className="flex flex-col gap-3 text-sm leading-7">
          <HelpRow title="내보낼 카메라" testId="help-cameras">
            {show.cameras.map((camera, index) => (
              <KeyHint key={camera.id} hotkey={SWITCHER_KEYS[index]}>
                {camera.label}
              </KeyHint>
            ))}
          </HelpRow>
          <HelpRow title="사람 고르기" testId="help-people">
            {hotkeyPersonIds(setup).map((id, index) => (
              <KeyHint key={id} hotkey={PERSON_KEYS[index]}>
                {people.get(id)}
              </KeyHint>
            ))}
            <Note>평소에는 클로즈업 카메라가 비출 출연자를, 개입 중에는 지시할 사람을 고릅니다.</Note>
          </HelpRow>
          <HelpRow title="개입">
            <KeyHint hotkey="Space">열기·닫기</KeyHint>
            <KeyHint hotkey="Esc">닫기</KeyHint>
            <span className="mr-4 inline-block">
              {DIRECTIVE_KEYS.map((key) => (
                <span key={key} className="mr-1">
                  <KeyCap>{key}</KeyCap>
                </span>
              ))}
              고른 사람에게 지시(카드의 위에서부터)
            </span>
          </HelpRow>
          <HelpRow title="화면">
            <KeyHint hotkey="L">화면 배치 바꾸기</KeyHint>
            <KeyHint hotkey="H">도움말</KeyHint>
            <KeyHint hotkey="`">수치 조정</KeyHint>
          </HelpRow>
          <HelpRow title="마우스">
            <Note>스튜디오나 송출 화면의 출연자에 올리면 정보를 보고, 누르면 바로 개입합니다.</Note>
            <Note>클로즈업 카메라나 그 화면을 출연자에게 끌어 놓으면 비출 대상이 바뀝니다.</Note>
          </HelpRow>
        </dl>
      </div>
    </div>
  )
}

function HelpRow({ title, testId, children }: { title: string; testId?: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 border-t border-slate-700 pt-3">
      <dt className="w-24 shrink-0 font-black text-slate-50">{title}</dt>
      <dd data-testid={testId} className="min-w-0">
        {children}
      </dd>
    </div>
  )
}

function KeyHint({ hotkey, children }: { hotkey: string; children: ReactNode }) {
  return (
    <span className="mr-4 inline-block">
      <KeyCap>{hotkey}</KeyCap> {children}
    </span>
  )
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-6 text-slate-400">{children}</p>
}
