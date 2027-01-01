// 뜻 검수 판정을 이 기기에 저장하고 화면에 알리는 저장소
import { useSyncExternalStore } from 'react'
import type { Vote, Votes } from './review.ts'

/** 요메나이와 같은 도메인이라 저장소를 함께 쓴다. 이름에 앱 이름을 붙인다 */
const KEY = 'okurigana:votes:v1'

function load(): Votes {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Votes
  } catch {
    return {}
  }
}

let votes: Votes = load()
/** 저장에 실패하면 화면이 알려야 한다 — 판정이 남은 줄 알고 창을 닫으면 잃는다 */
let saved = true
const listeners = new Set<() => void>()

/** null 은 판정 취소 */
export function setVotes(changes: Record<string, Vote | null>) {
  // 다른 탭에서 남긴 판정을 덮지 않게 저장된 것에서 다시 시작한다
  const next: Record<string, Vote> = { ...(saved ? load() : votes) }
  for (const [key, v] of Object.entries(changes)) {
    if (v) next[key] = v
    else delete next[key]
  }
  votes = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
    saved = true
  } catch {
    saved = false
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    votes = load()
    listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export const useVotes = (): Votes => useSyncExternalStore(subscribe, () => votes)
export const useVotesSaved = (): boolean => useSyncExternalStore(subscribe, () => saved)
