// 두 앱의 기록을 읽어 한자마다 상태를 계산해 둔다. 다른 앱에서 풀고 돌아오면 다시 읽는다
import { useSyncExternalStore } from 'react'
import map from 'virtual:kanji-map'
import { readRows, starredOf, toAnswers } from './readLog.ts'
import { kindOf, stateOf, tally, tallyPairs, type KanjiState, type Records } from './state.ts'
import type { HalfKanji } from './types.ts'

export interface Entry {
  card: HalfKanji
  state: KanjiState
}
export interface Snapshot {
  entries: readonly Entry[]
  records: Records
  /** 그 앱에서 푼 것이 하나라도 있는가 */
  has: { yomenai: boolean; yomikae: boolean }
  /** 지난번에 본 뒤로 온전해진 한자 */
  fresh: readonly string[]
}

const WHOLE_KEY = 'yomiawase:whole'

let snapshot: Snapshot | null = null
let failed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

/** 기본 사전에서 이 한자들이 쓰인 숙어 */
const inBase = new Set(Object.values(map.index).flat())

/** 지난번에 온전했던 한자와 견준다. 처음 여는 것이면 비교할 것이 없다 */
function newlyWhole(entries: readonly Entry[]): string[] {
  const now = entries.filter((e) => kindOf(e.state) === 'whole').map((e) => e.card.kanji)
  try {
    const before = localStorage.getItem(WHOLE_KEY)
    localStorage.setItem(WHOLE_KEY, now.join(''))
    return before === null ? [] : now.filter((k) => !before.includes(k))
  } catch {
    return []
  }
}

export async function load(): Promise<void> {
  try {
    const [yomenaiRows, yomikaeRows] = await Promise.all([readRows('yomenai'), readRows('yomikae')])
    const yomenai = toAnswers(yomenaiRows)
    const yomikae = toAnswers(yomikaeRows)
    const idioms = tally(yomenai)
    // 드문 숙어의 목록은 크다. 담은 숙어 중에 여기 없는 것을 풀었을 때만 받는다
    const rare = [...starredOf(yomenaiRows)].some((id) => idioms.has(id) && !inBase.has(id)) ? [(await import('virtual:rare-index')).default] : []
    const records: Records = { idioms, pairs: tallyPairs(idioms, map.index, ...rare), words: tally(yomikae) }
    const entries = map.cards.map((card) => ({ card, state: stateOf(card, records) }))
    const fresh = newlyWhole(entries)
    snapshot = {
      entries,
      records,
      has: { yomenai: yomenai.length > 0, yomikae: yomikae.length > 0 },
      // 탭을 오가며 다시 읽어도 이번에 알린 것은 남겨 둔다
      fresh: [...new Set([...(snapshot?.fresh ?? []), ...fresh])],
    }
    failed = false
  } catch {
    failed = true
  }
  notify()
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void load()
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useSnapshot = () => useSyncExternalStore(subscribe, () => snapshot)
export const useFailed = () => useSyncExternalStore(subscribe, () => failed)
