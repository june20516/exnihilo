/** 같은 탭 안에만 남기는 저장소. 쓸 수 없으면 조용히 넘기고 저장하지 않은 것처럼 군다 */

/** 브라우저의 탭 저장소. 없거나 접근만 해도 예외를 던지면 null */
export function tabStorage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function readItem(storage: Storage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

export function writeItem(storage: Storage | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value)
  } catch {
    // 저장하지 못해도 이번 방송은 그대로 할 수 있다
  }
}

/** 저장된 JSON 값. 없거나 깨졌으면 null */
export function readJson(storage: Storage | null, key: string): unknown {
  const stored = readItem(storage, key)
  if (stored === null) return null
  try {
    return JSON.parse(stored)
  } catch {
    return null
  }
}
