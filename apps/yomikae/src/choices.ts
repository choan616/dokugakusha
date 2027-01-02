// 고르는 문제의 보기를 만든다 — 꼬리 고르기와 소리가 같은 말 가르기
import { parseRuby, slicePieces, type Piece } from './ruby.ts'
import type { Dict, KanjiCard, Word } from './dict/types.ts'
import { shuffle } from './quiz.ts'
import type { Entry, Pool } from './schedule.ts'

const MAX_OPTIONS = 4

const senses = (ko: string) => ko.split(',').map((s) => s.trim())
/** 뜻이 겹치면 어느 쪽도 맞을 수 있어 보기로 함께 놓지 않는다 */
const overlaps = (a: string | null, b: string | null) => a === null || b === null || senses(a).some((s) => senses(b).includes(s))

type KoOf = (w: Word) => string | null

/**
 * 꼬리의 보기. 자동사와 타동사의 짝, 읽기가 같은 이웃, 그 밖의 이웃, 경계를 잘못 끊은 꼬리의 순서로 채운다.
 * 바른 꼬리도 들어 있다. 보기가 하나뿐이면 문제가 되지 않는다
 */
export function tailOptions(card: KanjiCard, word: Word, koOf: KoOf, random: () => number): string[] {
  const near = (w: Word) => (word.voice && w.voice && w.voice !== word.voice ? 0 : w.stem === word.stem ? 1 : 2)
  const others = card.words.filter((w) => w.headword !== word.headword && !overlaps(koOf(w), koOf(word))).sort((a, b) => near(a) - near(b))
  // 이웃이 많아도 잘못 끊은 꼬리를 하나는 섞는다
  const wrong = (word.wrongTails ?? []).filter((t) => !card.words.some((w) => w.tail === t))
  const siblings = [...new Set(others.map((w) => w.tail))].slice(0, MAX_OPTIONS - 1 - Math.min(1, wrong.length))
  return shuffle([word.tail, ...siblings, ...wrong].slice(0, MAX_OPTIONS), random)
}

export const tailPool = (pool: Pool, koOf: KoOf): Pool =>
  pool.filter(({ card, word }) => koOf(word) !== null && tailOptions(card, word, koOf, () => 0).length > 1)

/** 소리가 같고 한자가 다른 말. 뜻이 겹치거나 한국어 뜻이 없는 것은 뺀다 */
export function soundOptions(groups: ReadonlyMap<string, readonly Entry[]>, word: Word, koOf: KoOf, random: () => number): Word[] {
  const others = (groups.get(word.reading) ?? []).map((x) => x.word).filter((w) => w.headword !== word.headword && !overlaps(koOf(w), koOf(word)))
  return shuffle([word, ...shuffle(others, random).slice(0, MAX_OPTIONS - 1)], random)
}

export function soundGroups(dict: Dict): ReadonlyMap<string, readonly Entry[]> {
  const out = new Map<string, Entry[]>()
  for (const card of dict.cards) {
    for (const word of card.words) {
      if (!word.common) continue
      out.set(word.reading, [...(out.get(word.reading) ?? []), { card, word, saved: false }])
    }
  }
  return out
}

export const soundPool = (groups: ReadonlyMap<string, readonly Entry[]>, koOf: KoOf): Pool =>
  [...groups.values()].flat().filter(({ word }) => koOf(word) !== null && soundOptions(groups, word, koOf, () => 0).length > 1)

/** 예문에서 그 말의 한자를 비운다. 한자가 여러 번 나오거나 가나뿐이면 null */
export function blanked(word: Word): { before: Piece[]; after: Piece[] } | null {
  const e = word.example
  const parts = e && !e.kanaOnly ? e.text.split(word.headword[0]) : []
  if (!e || parts.length !== 2) return null
  const pieces = e.ruby ? parseRuby(e.ruby) : [{ text: e.text }]
  return { before: slicePieces(pieces, 0, parts[0].length), after: slicePieces(pieces, parts[0].length + 1) }
}
