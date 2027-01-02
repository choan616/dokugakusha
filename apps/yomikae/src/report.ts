// 리포트에 낼 값을 기록에서 계산한다
import type { Dict, KanjiCard, Word } from './dict/types.ts'
import { firstTries, type Log, type ReviewEvent } from './events.ts'
import { classify, type Mistake } from './mistakes.ts'
import { LEVELS, levelOf, type LevelScore } from './quiz.ts'
import type { States } from './schedule.ts'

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
  /** 한 번이라도 맞힌 말. 줄지 않는다 */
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

export function buildReport(dict: Dict, log: Log, states: States, now: number): Report {
  const cards = dict.cards.filter((c) => c.splits)
  const byKey = new Map(cards.flatMap((card) => card.words.map((word) => [word.key, { card, word }])))
  const answers = firstTries(log).flatMap((e: ReviewEvent) => {
    const hit = byKey.get(e.idiomId)
    return hit ? [{ ...hit, e }] : []
  })

  const levels = LEVELS.map((level) => {
    const recent = answers.filter((a) => levelOf(a.card, a.word) === level).slice(-WINDOW)
    return { level, seen: recent.length, correct: recent.filter((a) => a.e.correct).length }
  })

  const groups = new Map<Mistake, MistakeGroup>()
  for (const { card, word, e } of answers) {
    if (e.correct) continue
    const type = classify(card, word, e.answer)
    groups.set(type, { type, count: (groups.get(type)?.count ?? 0) + 1, word, answer: e.answer })
  }

  const weak = [...byKey.values()]
    .map((x) => ({ ...x, state: states.get(x.word.key) }))
    .filter((x) => x.state?.missed)
    .map(({ card, word, state }) => ({ card, word, wrong: state!.wrong }))
    .sort((a, b) => b.wrong - a.wrong)

  return {
    everRight: new Set(answers.filter((a) => a.e.correct).map((a) => a.word.key)).size,
    total: byKey.size,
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
