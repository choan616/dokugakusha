// 읽기가 같은 표현을 묶는 색인 — 오답 피드백의 「짝」(D4, repeatWrong.ts)이 쓴다
import { toHiragana } from '../lib/readings.ts'
import type { RuntimeIdiom } from '../dict/load.ts'

/** 색인 재료로 쓰는 사전 항목의 최소 모양. `RuntimeIdiom` 은 그대로 넘기면 된다 */
export type HomophoneIdiom = Pick<RuntimeIdiom, 'idiomId' | 'headword' | 'reading'>

/** 읽기로 묶은 색인. 세션을 짤 때 한 번 만들어 재사용한다 */
export interface HomophoneIndex<T extends HomophoneIdiom = HomophoneIdiom> {
  /** 읽기(히라가나) → 그 읽기가 대표 읽기인 항목. 같은 표기는 한 줄만 남긴다 */
  byReading: Map<string, T[]>
  byId: Map<string, T>
}

export function buildHomophoneIndex<T extends HomophoneIdiom>(idioms: readonly T[]): HomophoneIndex<T> {
  const byReading = new Map<string, T[]>()
  const byId = new Map<string, T>()
  for (const it of idioms) {
    byId.set(it.idiomId, it)
    const key = toHiragana(it.reading)
    if (key === '') continue
    let list = byReading.get(key)
    if (list === undefined) byReading.set(key, (list = []))
    // JMdict 는 읽기마다 항목을 따로 둬서 같은 표기가 겹칠 수 있다 — 첫 줄만 남긴다
    if (!list.some((o) => o.headword === it.headword)) list.push(it)
  }
  return { byReading, byId }
}
