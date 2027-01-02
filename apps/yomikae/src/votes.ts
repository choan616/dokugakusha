// 뜻 검수 판정의 저장소
import type { Vote, Votes } from './review.ts'
import { createStore } from './store.ts'

const store = createStore<Votes>('yomikae:votes:v1', {})

/** null 은 판정 취소 */
export function setVotes(changes: Record<string, Vote | null>) {
  const at = Date.now()
  store.update((now) => {
    const next: Record<string, Vote> = { ...now }
    for (const [key, v] of Object.entries(changes)) {
      if (v) next[key] = { ...v, at }
      else delete next[key]
    }
    return next
  })
}

/** 나중에 남긴 판정을 고른다. 때가 같거나 없으면 이 기기의 것을 지킨다. 바뀐 수를 돌려준다 */
export function mergeVotes(theirs: Votes): number {
  const mine = store.get()
  const newer = Object.entries(theirs).filter(([k, v]) => !mine[k] || (v.at ?? 0) > (mine[k].at ?? 0))
  if (newer.length > 0) store.update((now) => ({ ...now, ...Object.fromEntries(newer) }))
  return newer.length
}

export const getVotes = store.get
export const useVotes = store.use
export const useVotesSaved = store.useSaved
