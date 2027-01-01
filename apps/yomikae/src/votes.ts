// 뜻 검수 판정의 저장소
import type { Vote, Votes } from './review.ts'
import { createStore } from './store.ts'

const store = createStore<Votes>('yomikae:votes:v1', {})

/** null 은 판정 취소 */
export function setVotes(changes: Record<string, Vote | null>) {
  store.update((now) => {
    const next: Record<string, Vote> = { ...now }
    for (const [key, v] of Object.entries(changes)) {
      if (v) next[key] = v
      else delete next[key]
    }
    return next
  })
}

export const useVotes = store.use
export const useVotesSaved = store.useSaved
