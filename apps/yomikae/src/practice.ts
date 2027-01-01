// 읽기 연습의 규칙 — 무엇을 낼지 고르고 답을 기록한다. 저장은 practiceStore.ts 가 한다
import type { KanjiCard, Word } from './dict/types.ts'

export interface Answer {
  /** 마지막 연습에서 몰랐는가. 다음 연습에 먼저 나온다 */
  missed: boolean
  /** 마지막으로 답한 때 */
  at: number
}

/** 단어 key 마다 마지막 답 하나 */
export type Answers = Readonly<Record<string, Answer>>

export interface Question {
  word: Word
  /** 몰라서 한 번 더 내는 문제. 답해도 기록은 바꾸지 않는다 */
  again: boolean
}

/** 한 번에 내는 한자 수. 한자마다 두 문제라 연습 하나는 열 문제다 */
export const KANJI_PER_SESSION = 5

/** 문제에 예문을 낼 수 있는가. 가나로만 적힌 예문은 답이 그대로 보인다 */
export const canShowExample = (w: Word) => w.example !== null && !w.example.kanaOnly

const shuffle = <T>(list: readonly T[], random: () => number): T[] =>
  list.map((v) => ({ v, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.v)

/** 몰랐던 것, 오래 안 본 것 순서. 같으면 들어온 순서다 */
const byNeed = (rec: Answers) => (a: Word, b: Word) =>
  Number(rec[b.key]?.missed ?? false) - Number(rec[a.key]?.missed ?? false) || (rec[a.key]?.at ?? 0) - (rec[b.key]?.at ?? 0)

/** 읽기가 갈리는 한자를 골라, 한자마다 읽기가 다른 두 말을 이어서 낸다 */
export function makeSession(cards: readonly KanjiCard[], rec: Answers, random: () => number): Question[] {
  const missed = (c: KanjiCard) => c.words.some((w) => rec[w.key]?.missed)
  const last = (c: KanjiCard) => Math.max(...c.words.map((w) => rec[w.key]?.at ?? 0))
  const picked = shuffle(cards.filter((c) => c.splits), random)
    .sort((a, b) => Number(missed(b)) - Number(missed(a)) || last(a) - last(b))
    .slice(0, KANJI_PER_SESSION)
  return shuffle(picked, random).flatMap((c) => {
    const words = shuffle(c.words, random).sort(byNeed(rec))
    const other = words.find((w) => w.stem !== words[0].stem)
    return shuffle(other ? [words[0], other] : [words[0]], random).map((word) => ({ word, again: false }))
  })
}

export const answer = (rec: Answers, key: string, knew: boolean, now: number): Answers => ({ ...rec, [key]: { missed: !knew, at: now } })

/** 몰랐던 문제는 맨 뒤에 한 번만 더 붙인다 */
export const nextQueue = (queue: readonly Question[], q: Question, knew: boolean): readonly Question[] =>
  knew || q.again ? queue : [...queue, { word: q.word, again: true }]

/** 단어마다 나중에 답한 쪽을 남긴다 */
export function mergeAnswers(mine: Answers, theirs: Answers): Answers {
  const out: Record<string, Answer> = { ...mine }
  for (const [key, a] of Object.entries(theirs)) {
    if (!out[key] || out[key].at < a.at) out[key] = a
  }
  return out
}
