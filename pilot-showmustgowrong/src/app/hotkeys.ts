import { useEffect, useEffectEvent } from 'react'
import { isTextEntry } from '@/kit/tuning'
import type { BroadcastSetup } from '@/sim/engine'

/** 사람 키. 무대, 대기석, 스태프 차례로 붙고 누가 나가도 바뀌지 않는다. 평소에는 클로즈업 대상, 개입 중에는 지시할 사람을 고른다 */
export const PERSON_KEYS: readonly string[] = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I']

/** 개입 중 판단 카드의 지시 키. 위에서부터 차례로 붙는다 */
export const DIRECTIVE_KEYS: readonly string[] = ['A', 'S', 'D', 'F']

/** 도움말을 여닫는 키 */
export const HELP_KEYS: readonly string[] = ['H']

/** 사람 키가 붙는 차례 */
export function hotkeyPersonIds({ performers, bench, staff }: Pick<BroadcastSetup, 'performers' | 'bench' | 'staff'>): string[] {
  return [...performers, ...bench, ...staff].map(({ id }) => id)
}

/** 누른 키가 keys의 몇 번째인가. 없으면 null. 한글 자판에서도 되도록 글자가 아니라 키 자리로 본다 */
export function keyIndex(event: KeyboardEvent, keys: readonly string[]): number | null {
  const index = keys.findIndex((key) => event.code === `Key${key}`)
  return index === -1 ? null : index
}

/** keys 중 하나를 누르면 몇 번째인지 알린다. 꾹 누르기, Ctrl·Meta·Alt 조합, 입력 칸에 치는 글자는 무시한다 */
export function useHotkeys(keys: readonly string[], onPress: (index: number) => void): void {
  const handle = useEffectEvent((event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (isTextEntry(event.target)) return
    const index = keyIndex(event, keys)
    if (index !== null) onPress(index)
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => handle(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
