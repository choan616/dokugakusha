// Drive 에서 가져온 기록을 이 앱의 IndexedDB 에 남긴다. 다음에 열 때 로그인하지 않아도 지도가 그대로다
import type { Pulled } from './remote.ts'

export interface Saved extends Pulled {
  /** 가져온 때 */
  at: number
}

const STORE = 'kv'
const KEY = 'drive'

async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('yomiawase', 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = ask(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export const readSaved = async (): Promise<Saved | null> => ((await run('readonly', (s) => s.get(KEY))) as Saved | undefined) ?? null
export const writeSaved = async (x: Saved): Promise<void> => void (await run('readwrite', (s) => s.put(x, KEY)))
