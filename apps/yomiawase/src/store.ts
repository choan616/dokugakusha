// 두 앱의 기록을 읽어 한자마다 상태를 계산해 둔다. 다른 앱에서 풀고 돌아오면 다시 읽는다
import { useSyncExternalStore } from 'react'
import map from 'virtual:kanji-map'
import { readRows, starredOf, toAnswers } from './readLog.ts'
import { mergeRows } from './remote.ts'
import { readSaved } from './saved.ts'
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
  /** Drive 에서 가져온 때. 가져온 적이 없으면 null */
  pulledAt: number | null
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

/** 지난번에 온전했던 한자와 견준다. 기록이 처음 들어온 때에는 비교할 것이 없다 */
function newlyWhole(entries: readonly Entry[]): string[] {
  const now = entries.filter((e) => kindOf(e.state) === 'whole').map((e) => e.card.kanji)
  try {
    const before = localStorage.getItem(WHOLE_KEY)
    // 온전한 것이 없어도 비우지 않는다. 빈 값은 기록이 들어오기 전이라는 뜻이다
    localStorage.setItem(WHOLE_KEY, now.join('') || '-')
    return !before ? [] : now.filter((k) => !before.includes(k))
  } catch {
    return []
  }
}

export async function load(): Promise<void> {
  try {
    // 이 브라우저의 기록과 Drive 에서 가져온 것을 합친다. 가져온 것을 못 읽어도 나머지는 보인다
    const [localYomenai, localYomikae, saved] = await Promise.all([readRows('yomenai'), readRows('yomikae'), readSaved().catch(() => null)])
    const yomenaiRows = mergeRows(localYomenai, saved?.yomenai ?? [])
    const yomikaeRows = mergeRows(localYomikae, saved?.yomikae ?? [])
    const yomenai = toAnswers(yomenaiRows)
    const yomikae = toAnswers(yomikaeRows)
    const idioms = tally(yomenai)
    // 드문 숙어의 목록은 크다. 담은 숙어 중에 여기 없는 것을 풀었을 때만 받는다
    const rare = [...starredOf(yomenaiRows)].some((id) => idioms.has(id) && !inBase.has(id)) ? [(await import('virtual:rare-index')).default] : []
    const records: Records = { idioms, pairs: tallyPairs(idioms, map.index, ...rare), words: tally(yomikae) }
    const entries = map.cards.map((card) => ({ card, state: stateOf(card, records) }))
    const fresh = yomenai.length + yomikae.length > 0 ? newlyWhole(entries) : []
    snapshot = {
      entries,
      records,
      has: { yomenai: yomenai.length > 0, yomikae: yomikae.length > 0 },
      pulledAt: saved?.at ?? null,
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
