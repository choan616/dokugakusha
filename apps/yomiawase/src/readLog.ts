// 두 앱의 IndexedDB 를 읽기만 한다. 같은 주소에 있어 같은 브라우저라면 바로 열린다
import type { Answer } from './state.ts'

const USER_ID = 'local'

export interface Row extends Answer {
  userId: string
  type: string
  cardType: string
  deletedAt: number | null
  source?: string
}

/** 화면에 쓸 수 있는 답만 남긴다. 틀려서 바로 다시 낸 것(retry)은 yomikae가 실력으로 세지 않는다 */
export const toAnswers = (rows: readonly Row[]): Answer[] =>
  rows
    .filter((r) => r.userId === USER_ID && r.type === 'review' && r.cardType === 'reading' && r.deletedAt === null && r.source !== 'retry')
    .map(({ id, at, idiomId, correct }) => ({ id, at, idiomId, correct }))

/**
 * 요메나이에서 담은 숙어. 기본 사전 밖의 드문 숙어는 담아야만 문제로 나온다 (요메나이 src/dict/pool.ts)
 */
export const starredOf = (rows: readonly Row[]): Set<string> => new Set(rows.filter((r) => r.userId === USER_ID && r.type === 'star').map((r) => r.idiomId))

/** 저장소가 아직 없으면 만들지 않고 물러난다. 빈 저장소를 남기면 그 앱이 처음 열릴 때 표를 만들지 못한다 */
function openExisting(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name)
    let missing = false
    request.onupgradeneeded = () => {
      missing = true
      request.transaction!.abort()
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = (e) => {
      e.preventDefault()
      if (missing) resolve(null)
      else reject(request.error)
    }
  })
}

/** 그 앱을 연 적이 없으면 빈 기록이다 */
export async function readRows(name: 'yomenai' | 'yomikae'): Promise<Row[]> {
  // 이름만 물어볼 수 있으면 먼저 묻는다
  const names = await indexedDB.databases?.().catch(() => null)
  if (names && !names.some((d) => d.name === name)) return []
  const db = await openExisting(name)
  if (!db) return []
  // 그 앱이 표를 고치려 할 때 길을 막지 않는다
  db.onversionchange = () => db.close()
  try {
    if (!db.objectStoreNames.contains('events')) return []
    return await new Promise<Row[]>((resolve, reject) => {
      const all = db.transaction('events', 'readonly').objectStore('events').getAll()
      all.onsuccess = () => resolve(all.result as Row[])
      all.onerror = () => reject(all.error)
    })
  } finally {
    db.close()
  }
}
