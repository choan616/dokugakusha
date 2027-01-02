// 리포트에 낼 값을 기록에서 계산한다
import type { Dict, KanjiCard, Word } from './dict/types.ts'
import { firstTries, type Log, type ReviewEvent } from './events.ts'
import { mistakeOf, type Mistake } from './mistakes.ts'
import { LEVELS, levelOf, type LevelScore } from './quiz.ts'
import type { Pool, States } from './schedule.ts'

/** 단계마다 최근 이만큼의 답만 본다. 실력이 늘면 판정도 따라간다 */
const WINDOW = 30
/** 이보다 적으면 판정하지 않는다 */
export const ENOUGH = 8

export interface MistakeGroup {
  type: Mistake
  count: number
  /** 가장 최근의 것 */
  word: Word
  answer: string
}

export interface KanjiProgress {
  card: KanjiCard
  /** 마지막 답이 맞은 말 */
  known: number
  seen: number
}

export interface Report {
  /** 읽기가 갈리는 한자의 말 가운데 한 번이라도 맞힌 것. 줄지 않는다 */
  everRight: number
  total: number
  levels: LevelScore[]
  mistakes: MistakeGroup[]
  weak: { card: KanjiCard; word: Word; wrong: number }[]
  map: KanjiProgress[]
  /** 오늘까지 다섯 주, 일요일부터. 앞으로 올 날은 null */
  days: { date: Date; count: number | null }[]
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

function studyDays(log: Log, now: number): Report['days'] {
  const counts = new Map<string, number>()
  for (const e of log) {
    const k = dayKey(new Date(e.at))
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const today = new Date(now)
  return Array.from({ length: 35 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - 28 + i)
    return { date, count: date > today ? null : (counts.get(dayKey(date)) ?? 0) }
  })
}

interface Answered {
  card: KanjiCard
  word: Word
  e: ReviewEvent
}

/** 사전에서 사라진 말의 기록은 건너뛴다 */
function answersIn(dict: Dict, log: Log): Answered[] {
  const byKey = new Map(dict.cards.flatMap((card) => card.words.map((word) => [word.key, { card, word }])))
  return firstTries(log).flatMap((e) => {
    const hit = byKey.get(e.idiomId)
    return hit ? [{ ...hit, e }] : []
  })
}

const BROWSE_MAX = 20

/** 많이 틀린 말부터, 낸 오답과 함께. 유형을 주면 그 오답만 센다 */
export function wrongWords(dict: Dict, log: Log, type?: Mistake): { card: KanjiCard; word: Word; wrong: number; answers: string[] }[] {
  const out = new Map<string, { card: KanjiCard; word: Word; wrong: number; answers: string[]; last: number }>()
  for (const { card, word, e } of answersIn(dict, log)) {
    if (e.correct || (type && mistakeOf(card, word, e) !== type)) continue
    const x = out.get(word.key) ?? { card, word, wrong: 0, answers: [], last: 0 }
    const answers = e.answer === '' || x.answers.includes(e.answer) ? x.answers : [...x.answers, e.answer]
    out.set(word.key, { ...x, wrong: x.wrong + 1, answers, last: e.at })
  }
  return [...out.values()].sort((a, b) => b.wrong - a.wrong || b.last - a.last).slice(0, BROWSE_MAX)
}

export function buildReport(dict: Dict, pool: Pool, log: Log, states: States, now: number): Report {
  const cards = dict.cards.filter((c) => c.splits)
  const answers = answersIn(dict, log)
  /** 단계와 맞힌 말은 읽기 문제로만 잰다 */
  const readings = answers.filter((a) => a.e.cardType === 'reading')

  const levels = LEVELS.map((level) => {
    const recent = readings.filter((a) => levelOf(a.card, a.word) === level).slice(-WINDOW)
    return { level, seen: recent.length, correct: recent.filter((a) => a.e.correct).length }
  })

  const groups = new Map<Mistake, MistakeGroup>()
  for (const { card, word, e } of answers) {
    if (e.correct) continue
    const type = mistakeOf(card, word, e)
    groups.set(type, { type, count: (groups.get(type)?.count ?? 0) + 1, word, answer: e.answer })
  }

  const weak = pool
    .map((x) => ({ ...x, state: states.get(x.word.key) }))
    .filter((x) => x.state?.missed)
    .map(({ card, word, state }) => ({ card, word, wrong: state!.wrong }))
    .sort((a, b) => b.wrong - a.wrong)

  return {
    everRight: new Set(readings.filter((a) => a.e.correct && a.card.splits).map((a) => a.word.key)).size,
    total: cards.flatMap((c) => c.words).length,
    levels,
    mistakes: [...groups.values()].sort((a, b) => b.count - a.count),
    weak,
    map: cards.map((card) => {
      const seen = card.words.map((w) => states.get(w.key)).filter((s) => s !== undefined)
      return { card, seen: seen.length, known: seen.filter((s) => !s.missed).length }
    }),
    days: studyDays(log, now),
  }
}
