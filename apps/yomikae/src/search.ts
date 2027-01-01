// 한자·가나·한국어 뜻으로 카드를 찾는 순수 함수
import type { Dict, KanjiCard, Word } from './dict/types.ts'

export interface Hit {
  card: KanjiCard
  /** 검색에 걸린 단어. 관련이 큰 것이 먼저다 */
  words: Word[]
}

export interface Found {
  hits: Hit[]
  /** 검색어에 있지만 이 사전에 카드가 없는 한자 */
  missing: string[]
}

const KANJI = /[\u3400-\u9fff]/
const MAX_HITS = 40

const toHiragana = (s: string) =>
  s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCodePoint(c.codePointAt(0)! - 0x60))

/** 뜻을 낱낱으로 가르고 괄호 안의 보충 설명을 뗀다 */
const sensesOf = (ko: string) => ko.replace(/\([^)]*\)/g, '').split(',').map((s) => s.trim())

/** 기본형의 끝 글자가 활용하면 바뀌는 글자. る 로 끝나는 말은 글자가 빠지고 바로 이어지기도 한다 (見る → 見た) */
const INFLECTED: Record<string, string> = {
  う: 'わいうえおっ',
  く: 'かきくけこい',
  ぐ: 'がぎぐげごい',
  す: 'さしすせそ',
  つ: 'たちつてとっ',
  ぬ: 'なにぬねのん',
  ぶ: 'ばびぶべぼん',
  む: 'まみむめもん',
  る: 'らりるれろったてなまよ',
  い: 'いかくけさそ',
}

/** text 가 base 나 그 활용형으로 시작하면 겹친 길이, 아니면 0 — 焦った 는 焦る, 焦げた 는 焦げる */
function inflectedMatch(base: string, text: string): number {
  if (text.startsWith(base)) return base.length
  const body = base.slice(0, -1)
  const next = text[body.length]
  return text.startsWith(body) && next !== undefined && INFLECTED[base.at(-1)!]?.includes(next) ? body.length : 0
}

/** 낮을수록 앞에 온다. 걸리지 않으면 null */
type Rank = (w: Word) => number | null

function byKanji(dict: Dict, query: string): Found {
  const hits: Hit[] = []
  const missing: string[] = []
  for (const ch of new Set(query)) {
    if (!KANJI.test(ch)) continue
    const card = dict.cards.find((c) => c.kanji === ch)
    if (!card) {
      missing.push(ch)
      continue
    }
    // 활용형을 붙여 넣어도 꼬리가 맞는 단어가 앞에 온다
    const rest = query.slice(query.indexOf(ch))
    const words = [...card.words].sort((a, b) => inflectedMatch(b.headword, rest) - inflectedMatch(a.headword, rest))
    hits.push({ card, words })
  }
  return { hits, missing }
}

function byRank(dict: Dict, rank: Rank): Found {
  const found: { card: KanjiCard; best: number; words: { w: Word; r: number }[] }[] = []
  for (const card of dict.cards) {
    const words = card.words.flatMap((w) => {
      const r = rank(w)
      return r === null ? [] : [{ w, r }]
    })
    if (words.length === 0) continue
    words.sort((a, b) => a.r - b.r)
    found.push({ card, best: words[0].r, words })
  }
  found.sort((a, b) => a.best - b.best || Number(b.card.splits) - Number(a.card.splits))
  return { hits: found.slice(0, MAX_HITS).map((f) => ({ card: f.card, words: f.words.map((x) => x.w) })), missing: [] }
}

/** koOf 는 이 기기에서 고친 뜻까지 반영한 뜻을 준다 */
export function search(dict: Dict, raw: string, koOf: (w: Word) => string | null = (w) => w.ko): Found {
  const query = toHiragana(raw.replace(/\s+/g, ' ').trim())
  if (query === '') return { hits: [], missing: [] }
  if (KANJI.test(query)) return byKanji(dict, query)
  if (/^[ぁ-んー]+$/.test(query)) {
    return byRank(dict, (w) => {
      if (w.reading === query) return 0
      if (w.reading.startsWith(query)) return 1
      // 가나는 한 글자만 겹치는 말이 너무 많아 두 글자부터 활용형으로 본다
      return inflectedMatch(w.reading, query) >= 2 ? 2 : null
    })
  }
  return byRank(dict, (w) => {
    const ko = koOf(w)
    if (!ko) return null
    const senses = sensesOf(ko)
    if (senses.includes(query)) return 0
    if (senses.some((s) => s.startsWith(query))) return 1
    return ko.includes(query) ? 2 : null
  })
}
