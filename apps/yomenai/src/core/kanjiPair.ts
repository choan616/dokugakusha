// 세션 중간 쉬어 가는 카드의 재료 — 한 한자를 다르게 읽는, 이미 풀어 본 말 2~3개를 고르는 순수 함수 (PLAN §11 S4, 2026-12-25)
//
// 객관식 환기 퀴즈(같은 소리의 다른 표기를 뜻으로 고르기)를 걷어 내고 이 카드로 바꿨다. 쉬어 가는 자리라
// **입력·채점·기록이 없다** — 읽기를 가려 두고 누르면 드러난다. 그래서 고르는 쪽도 「시험이 될 만한가」가
// 아니라 「한 한자의 읽기 갈래를 한눈에 보여 주는가」를 본다.
//
// 읽기는 구성 쌍(`pairIds`, 例 `生:on:せい`)의 **기본형**으로 가른다. 연탁·촉음은 같은 읽기의 표면형이라
// 一生(いっしょう)의 一 은 いち 와 같은 읽기로 친다 — 짝은 소리 변화가 아니라 읽기 자체가 갈리는 말끼리다.
// 훈독도 쓴다(生意気 의 なま). 다만 재료는 풀(`studyPool`)에 든 말뿐이라 훈독 숙어는 설정이 넣을 때만 온다.
import { parsePairId } from '../lib/onyomi.ts'
import { stripLongVowels, toHiragana, unvoiceAll } from '../lib/readings.ts'

/** 재료로 쓰는 사전 항목의 최소 모양. `RuntimeIdiom` 은 그대로 넘기면 된다 */
export interface PairIdiom {
  idiomId: string
  headword: string
  reading: string
  pairIds: readonly string[]
}

export interface PairWord {
  idiomId: string
  headword: string
  reading: string
  /** 이 말에서 그 한자의 기본 읽기 */
  base: string
  kind: 'on' | 'kun'
}

export interface KanjiPair {
  kanji: string
  /** 첫 줄이 기준 말이고 나머지는 적게 쓰이는 읽기부터. 읽기는 서로 다르고 표기도 겹치지 않는다 */
  words: PairWord[]
}

/** 한 카드에 놓는 말의 최대 수 — 작은 화면에서 줄이 넘치지 않고 한눈에 들어오는 만큼 */
export const PAIR_MAX_WORDS = 3

/** 한자 → 읽기 키(`on:せい`) → 그 읽기를 쓰는 말 수 */
export type ReadingCounts = ReadonlyMap<string, ReadonlyMap<string, number>>

/** 틀린 답에서 한 한자 자리에 쓴 조각 (`repeatWrong.wrongPiece` 의 결과 꼴) */
export interface CrossedPiece {
  kanji: string
  answerPiece: string
}

const keyOf = (kind: string, base: string) => `${kind}:${base}`

/**
 * 풀 전체에서 한자별 읽기마다 말 수를 센다 — 어느 읽기가 적게 쓰이는지 가리는 기준이다.
 * 生 은 せい 가 압도적이고 しょう·なま 가 드물다. 한국 한자음(생)으로 짐작되는 쪽은 대개 많이 쓰이는
 * 읽기라, 적게 쓰이는 읽기를 먼저 넣어야 카드가 「몰랐던 갈래」를 보여 준다
 */
export function countKanjiReadings(idioms: Iterable<PairIdiom>): ReadingCounts {
  const out = new Map<string, Map<string, number>>()
  for (const it of idioms) {
    for (const id of new Set(it.pairIds)) {
      const p = parsePairId(id)
      if (p === null) continue
      let m = out.get(p.kanji)
      if (m === undefined) out.set(p.kanji, (m = new Map()))
      const k = keyOf(p.kind, p.base)
      m.set(k, (m.get(k) ?? 0) + 1)
    }
  }
  return out
}

/** 탁음·장음·촉음 차이를 지운 키 — 틀린 조각(표면형)을 다른 읽기의 기본형과 견줄 때 쓴다 */
function looseKey(s: string): string {
  return unvoiceAll(stripLongVowels(toHiragana(s).replace(/っ/gu, '')))
}

/**
 * 쉬어 가는 카드 한 장의 재료를 고른다. 못 고르면 null.
 *
 * `candidates` 는 **이미 풀어 본 말**의 id 를 쓸 순서대로 준 것이다(세션에서 지나온 카드 → 예전에 푼 말).
 * 기준 말도 짝도 이 안에서만 나온다 — 처음 보는 말을 보여 주면 쉬어 가기가 아니라 소개가 된다.
 * 노출 방지(뒤에 나올 카드의 말)는 부르는 쪽이 이 목록에서 미리 뺀다.
 *
 * 순서:
 * 1. **엇갈린 기록** — 기준 말을 예전에 틀릴 때 그 한자 자리에 쓴 조각이 다른 말의 그 한자 읽기와 같으면
 *    (一生 을 いっせい 로 → 生活 의 せい) 그 읽기를 첫 짝으로 넣는다. `crossed` 를 안 주면 건너뛴다
 * 2. 그 밖에는 앞쪽 말부터, 그 말의 한자 가운데 다른 읽기를 쓰는 풀어 본 말이 있는 첫 한자
 *
 * 짝 읽기는 적게 쓰이는 것부터(`counts`) 최대 `PAIR_MAX_WORDS - 1` 개, 읽기마다 앞쪽 말 하나다.
 * 표기가 같은 말(早々 はやばや·そうそう)은 한 카드에 같이 안 둔다 — 그건 「읽기 둘」 카드가 맡는다.
 */
export function pickKanjiPair(input: {
  candidates: readonly string[]
  byId: (idiomId: string) => PairIdiom | undefined
  counts: ReadingCounts
  crossed?: (idiomId: string) => readonly CrossedPiece[]
}): KanjiPair | null {
  const { candidates, byId, counts, crossed } = input

  // 한자 → 읽기 키 → 그 읽기를 쓰는 후보(앞쪽부터)
  const usable = new Map<string, Map<string, PairIdiom[]>>()
  const order: PairIdiom[] = []
  const seen = new Set<string>()
  for (const id of candidates) {
    if (seen.has(id)) continue
    seen.add(id)
    const it = byId(id)
    if (it === undefined) continue
    order.push(it)
    for (const pid of new Set(it.pairIds)) {
      const p = parsePairId(pid)
      if (p === null) continue
      let m = usable.get(p.kanji)
      if (m === undefined) usable.set(p.kanji, (m = new Map()))
      const k = keyOf(p.kind, p.base)
      let list = m.get(k)
      if (list === undefined) m.set(k, (list = []))
      list.push(it)
    }
  }

  /** 그 말에서 한자 `kanji` 의 읽기 (같은 한자가 두 번 나오면 앞의 것) */
  const readingIn = (it: PairIdiom, kanji: string) => {
    for (const pid of it.pairIds) {
      const p = parsePairId(pid)
      if (p !== null && p.kanji === kanji) return p
    }
    return null
  }

  const toWord = (it: PairIdiom, kanji: string): PairWord | null => {
    const p = readingIn(it, kanji)
    return p === null
      ? null
      : { idiomId: it.idiomId, headword: it.headword, reading: it.reading, base: p.base, kind: p.kind }
  }

  const build = (anchor: PairIdiom, kanji: string, first?: string): KanjiPair | null => {
    const own = readingIn(anchor, kanji)
    const byKey = usable.get(kanji)
    if (own === null || byKey === undefined) return null
    const ownKey = keyOf(own.kind, own.base)
    const count = (k: string) => counts.get(kanji)?.get(k) ?? 0
    const keys = [...byKey.keys()]
      .filter((k) => k !== ownKey)
      .sort((a, b) => {
        if (a === first) return -1
        if (b === first) return 1
        return count(a) - count(b) || (a < b ? -1 : a > b ? 1 : 0)
      })
    const anchorWord = toWord(anchor, kanji)
    if (anchorWord === null) return null
    const words: PairWord[] = [anchorWord]
    const headwords = new Set([anchor.headword])
    for (const k of keys) {
      if (words.length >= PAIR_MAX_WORDS) break
      const partner = byKey.get(k)!.find((it) => !headwords.has(it.headword))
      if (partner === undefined) continue
      const w = toWord(partner, kanji)
      if (w === null) continue
      words.push(w)
      headwords.add(partner.headword)
    }
    return words.length >= 2 ? { kanji, words } : null
  }

  // 1. 엇갈린 기록
  if (crossed !== undefined) {
    for (const anchor of order) {
      for (const piece of crossed(anchor.idiomId)) {
        const own = readingIn(anchor, piece.kanji)
        const byKey = usable.get(piece.kanji)
        if (own === null || byKey === undefined) continue
        const ownKey = keyOf(own.kind, own.base)
        const want = looseKey(piece.answerPiece)
        for (const k of byKey.keys()) {
          if (k === ownKey) continue
          const base = k.slice(k.indexOf(':') + 1)
          if (looseKey(base) !== want) continue
          const card = build(anchor, piece.kanji, k)
          if (card !== null && card.words[1]!.base === base) return card
        }
      }
    }
  }

  // 2. 앞쪽 말부터
  for (const anchor of order) {
    for (const pid of anchor.pairIds) {
      const p = parsePairId(pid)
      if (p === null) continue
      const card = build(anchor, p.kanji)
      if (card !== null) return card
    }
  }
  return null
}
