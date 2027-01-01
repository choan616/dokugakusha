// 읽기 문제의 채점과 답 기록 — 진단과 연습이 함께 쓴다. 저장은 logStore.ts 가 한다
import type { Dict, KanjiCard, Word } from './dict/types.ts'

/**
 * 답 하나. 지우거나 고치지 않고 쌓기만 한다 — 복습 일정과 오답 분석을 나중에 이 기록에서 계산한다.
 * localStorage 에 많이 쌓이므로 이름을 짧게 쓴다
 */
export interface Answer {
  /** 단어 key */
  k: string
  /** 낸 답. 모르겠다고 했으면 빈 글자 */
  a: string
  ok: boolean
  at: number
  /** d 진단, p 연습, r 연습에서 틀려 한 번 더 낸 것 */
  by: 'd' | 'p' | 'r'
}
export type Log = readonly Answer[]

/** other 는 그 표기의 다른 읽기를 댄 것이다. 틀린 것으로 세지 않고 다시 묻는다 */
export type Grade = 'right' | 'other' | 'wrong'

/** 답은 한자의 읽기만 써도 되고 꼬리까지 써도 된다 */
export function gradeOf(word: Word, siblings: readonly Word[], answer: string): Grade {
  const fits = (reading: string) => answer === reading || answer + word.tail === reading
  if (fits(word.reading)) return 'right'
  const others = [...(word.also ?? []), ...siblings.filter((w) => w.headword === word.headword).map((w) => w.reading)]
  return others.some(fits) ? 'other' : 'wrong'
}

export interface Last {
  missed: boolean
  at: number
}
/** 단어마다 마지막 답. 방금 답을 보고 다시 푼 것은 안다고 보지 않는다 */
export function lastAnswers(log: Log): Map<string, Last> {
  const out = new Map<string, Last>()
  for (const x of log) if (x.by !== 'r') out.set(x.k, { missed: !x.ok, at: x.at })
  return out
}

/** 두 기기의 기록을 때 순서로 합친다. 같은 답은 한 번만 남긴다 */
export function mergeLog(mine: Log, theirs: Log): Log {
  const seen = new Map([...mine, ...theirs].map((x) => [`${x.at} ${x.k} ${x.by}`, x]))
  return [...seen.values()].sort((a, b) => a.at - b.at)
}

/* ── 단계 */

export type Level = 1 | 2 | 3 | 4
export const LEVELS: readonly Level[] = [1, 2, 3, 4]
export const LEVEL_NAME: Record<Level, string> = {
  1: '초등 1~3학년 한자',
  2: '초등 4~6학년 한자',
  3: '중학교 한자',
  4: '드물게 쓰는 말',
}

/** 흔한 말은 한자를 배우는 학년으로, 사전이 흔하다고 표시하지 않은 말은 따로 가른다 */
export function levelOf(card: KanjiCard, word: Word): Level {
  if (!word.common) return 4
  return card.grade === null || card.grade > 6 ? 3 : card.grade > 3 ? 2 : 1
}

export const shuffle = <T>(list: readonly T[], random: () => number): T[] =>
  list.map((v) => ({ v, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.v)

/* ── 연습 */

export const KANJI_PER_SESSION = 5

/** 몰랐던 말, 아직 안 푼 말(쉬운 단계부터), 오래전에 푼 말 순서로 고르고, 말마다 같은 한자의 다른 읽기를 이어 붙인다 */
export function makeSession(dict: Dict, log: Log, start: Level, random: () => number): Word[] {
  const last = lastAnswers(log)
  const pool = shuffle(
    dict.cards.filter((c) => c.splits).flatMap((card) => card.words.map((word) => ({ card, word, level: levelOf(card, word), last: last.get(word.key) }))),
    random,
  )
  type Item = (typeof pool)[number]
  const need = (x: Item) => (x.last?.missed ? 0 : x.level < start ? 3 : x.last ? 2 : 1)
  const byNeed = (a: Item, b: Item) =>
    need(a) - need(b) || (need(a) === 1 ? a.level - b.level : 0) || (a.last?.at ?? 0) - (b.last?.at ?? 0)
  pool.sort(byNeed)
  const firsts = [...new Map(pool.toReversed().map((x) => [x.card.kanji, x])).values()].sort(byNeed).slice(0, KANJI_PER_SESSION)
  return shuffle(firsts, random).flatMap((first) => {
    const other = pool.find((x) => x.card === first.card && x.word.stem !== first.word.stem)
    return shuffle(other ? [first.word, other.word] : [first.word], random)
  })
}

/* ── 진단. 요메나이의 진입 진단과 같은 방식이다: 단계마다 결론이 서면 멈추고, 흔들리는 단계에서 끝낸다 */

export const PER_LEVEL = 12

/** 표기가 같고 읽기가 다른 말은 뜻만으로 못 가르므로 진단에는 내지 않는다 */
export function diagnosisWords(dict: Dict, level: Level, random: () => number): Word[] {
  const cards = shuffle(dict.cards.filter((c) => c.splits), random)
  const of = (c: KanjiCard) =>
    shuffle(c.words.filter((w) => levelOf(c, w) === level && !c.words.some((o) => o !== w && o.headword === w.headword)), random)
  if (level === 4) return cards.flatMap((c) => of(c).slice(0, 1)).slice(0, PER_LEVEL)
  return cards
    .flatMap((c) => {
      const words = of(c)
      const other = words.find((w) => w.stem !== words[0].stem)
      return other ? [words[0], other] : []
    })
    .slice(0, PER_LEVEL)
}

export interface LevelScore {
  level: Level
  seen: number
  correct: number
}

const WRONG_STOP = 3
const MIN_SEEN = 8
const OK_RATE = 0.8

export function verdict({ seen, correct }: Pick<LevelScore, 'seen' | 'correct'>): 'more' | 'pass' | 'stop' {
  if (seen - correct >= WRONG_STOP) return 'stop'
  if (seen >= PER_LEVEL || (seen >= MIN_SEEN && correct / seen >= OK_RATE)) return 'pass'
  return 'more'
}

/** 흔들리는 첫 단계. 모두 안정되었으면 null */
export const firstShaky = (scores: readonly LevelScore[]): Level | null =>
  scores.find((s) => verdict(s) === 'stop' || s.correct / s.seen < OK_RATE)?.level ?? null
