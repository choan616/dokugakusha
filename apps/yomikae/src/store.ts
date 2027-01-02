// 이 기기에 값 하나를 저장하고 바뀌면 화면에 알리는 저장소 — 뜻 판정과 단어장이 함께 쓴다
import { useSyncExternalStore } from 'react'

export interface Store<T> {
  /** 저장된 최신 값에서 시작해 바꾼다. 다른 탭에서 남긴 것을 덮지 않는다 */
  update: (change: (now: T) => T) => void
  get: () => T
  use: () => T
  /** 저장에 실패하면 false. 남은 줄 알고 창을 닫으면 잃으므로 화면이 알려야 한다 */
  useSaved: () => boolean
}

/** 이름에는 앱 이름을 붙인다 — 요메나이와 같은 도메인이라 저장소를 함께 쓴다 */
export function createStore<T>(key: `yomikae:${string}`, empty: T): Store<T> {
  const load = (): T => {
    try {
      return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? empty
    } catch {
      return empty
    }
  }
  let value = load()
  let saved = true
  const listeners = new Set<() => void>()

  const subscribe = (listener: () => void) => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return
      value = load()
      listener()
    }
    listeners.add(listener)
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  return {
    update(change) {
      value = change(saved ? load() : value)
      try {
        localStorage.setItem(key, JSON.stringify(value))
        saved = true
      } catch {
        saved = false
      }
      listeners.forEach((l) => l())
    },
    get: () => value,
    use: () => useSyncExternalStore(subscribe, () => value),
    useSaved: () => useSyncExternalStore(subscribe, () => saved),
  }
}
