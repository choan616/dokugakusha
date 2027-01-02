// 요메나이의 숙어와 yomikae의 단어를 한자마다 묶는 순수 함수
import type { HalfKanji, Idiom, KanjiMap, KunReading, OnReading, PairIndex } from '../../src/types.ts'

export interface RawIdiom {
  id: string
  headword: string
  reading: string
  band: number
  koMeaning?: { definition: string } | null
  pairIds: string[]
}
export type RawPairs = Record<string, { kanji: string; base: string; kind: string }>
export interface RawCard {
  kanji: string
  splits: boolean
  grade: number | null
  words: { key: string; headword: string; reading: string; stem: string; ko: string | null; verified: boolean; common: boolean }[]
}
/** 한자 → { 단어의 읽기: 뜻이 통하는 숙어 } */
export type RawLinks = Record<string, Record<string, string>>

/** 숙어가 이만큼 있어야 요메나이에서 숙달로 볼 만큼 만날 수 있다 */
const MAIN_MIN_IDIOMS = 3
const SHOW_MAIN = 6
const SHOW_MINOR = 3

const toIdiom = (i: RawIdiom): Idiom => ({ id: i.id, headword: i.headword, reading: i.reading, ko: i.koMeaning?.definition ?? null })

/** 쌍 id → 숙어. 한 숙어에 같은 쌍이 두 번 나오면(遅々) 한 번만 담는다 */
function groupByPair(idioms: readonly RawIdiom[]): Map<string, RawIdiom[]> {
  const out = new Map<string, RawIdiom[]>()
  for (const i of idioms) {
    for (const p of new Set(i.pairIds)) out.set(p, [...(out.get(p) ?? []), i])
  }
  return out
}

/** 읽기가 갈리는 한자 가운데 요메나이에도 음독이 있는 것만 담는다 */
export function buildMap(base: readonly RawIdiom[], pairs: RawPairs, cards: readonly RawCard[], links: RawLinks): KanjiMap {
  const byPair = groupByPair(base)
  const pairsOf = new Map<string, string[]>()
  for (const id of byPair.keys()) {
    const p = pairs[id]
    if (p?.kind === 'on') pairsOf.set(p.kanji, [...(pairsOf.get(p.kanji) ?? []), id])
  }

  const out: HalfKanji[] = []
  const index: PairIndex = {}
  for (const card of cards) {
    const ids = pairsOf.get(card.kanji)
    if (!card.splits || card.grade === null || !ids) continue
    const linked = links[card.kanji] ?? {}
    const wanted = new Set(Object.values(linked))
    const most = Math.max(...ids.map((id) => byPair.get(id)!.length))
    const on = ids
      .map((pairId): OnReading => {
        const all = byPair.get(pairId)!
        const main = most >= MAIN_MIN_IDIOMS ? all.length >= MAIN_MIN_IDIOMS : all.length === most
        const common = all.filter((i) => i.headword.length <= 4).sort((a, b) => a.band - b.band || a.headword.length - b.headword.length)
        const shown = [...common.filter((i) => wanted.has(i.headword)), ...common.filter((i) => !wanted.has(i.headword))].slice(
          0,
          Math.max(main ? SHOW_MAIN : SHOW_MINOR, common.filter((i) => wanted.has(i.headword)).length),
        )
        index[pairId] = all.map((i) => i.id)
        return { pairId, reading: pairs[pairId].base, count: all.length, main, idioms: shown.map(toIdiom) }
      })
      .sort((a, b) => b.count - a.count)

    const stems = [...new Set(card.words.map((w) => w.stem))]
    const isCommon = (stem: string) => card.words.some((w) => w.stem === stem && w.common)
    const anyCommon = stems.some(isCommon)
    const kun = stems.map(
      (stem): KunReading => ({
        stem,
        main: !anyCommon || isCommon(stem),
        words: card.words.filter((w) => w.stem === stem).map(({ key, headword, reading, ko, verified }) => ({ key, headword, reading, ko, verified })),
      }),
    )

    out.push({
      kanji: card.kanji,
      grade: card.grade,
      on,
      kun,
      // 사전이 바뀌어 한쪽이 없어진 이음은 조용히 뺀다. 빠진 것은 테스트가 알려 준다
      links: Object.entries(linked).flatMap(([reading, headword]): [string, string][] => {
        const word = card.words.find((w) => w.reading === reading)
        const idiom = on.flatMap((r) => r.idioms).find((i) => i.headword === headword)
        return word && idiom ? [[idiom.id, word.key]] : []
      }),
    })
  }
  return { cards: out, index }
}

/** 기본 사전에 없는 드문 숙어(밴드 4). 요메나이에서 담아 공부한 기록만 여기서 찾는다 */
export function buildRareIndex(band4: readonly RawIdiom[], index: PairIndex): PairIndex {
  const byPair = groupByPair(band4)
  return Object.fromEntries(Object.keys(index).flatMap((p) => (byPair.has(p) ? [[p, byPair.get(p)!.map((i) => i.id)]] : [])))
}
