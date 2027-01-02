// 복습 일정 — 기록을 처음부터 다시 돌려 단어마다 다음에 볼 날을 계산하고, 오늘의 연습을 짠다
import { createEmptyCard, fsrs, generatorParameters, type Card } from 'ts-fsrs'
import type { Dict, KanjiCard, Word } from './dict/types.ts'
import { firstTries, type Log } from './events.ts'
import { levelOf, shuffle, type Level } from './quiz.ts'

/** fuzz 를 켜면 같은 기록이 다른 일정을 낸다. 짧은 간격의 학습 단계는 끄고 날 단위로만 본다 */
const scheduler = fsrs(generatorParameters({ enable_fuzz: false, enable_short_term: false }))

export interface WordState {
  card: Card
  /** 마지막 답이 틀렸는가 */
  missed: boolean
  seen: number
  wrong: number
}
export type States = ReadonlyMap<string, WordState>

export function replay(log: Log): States {
  const out = new Map<string, WordState>()
  for (const e of firstTries(log)) {
    const prev = out.get(e.idiomId)
    const at = new Date(e.at)
    out.set(e.idiomId, {
      card: scheduler.next(prev?.card ?? createEmptyCard(at), at, e.grade).card,
      missed: !e.correct,
      seen: (prev?.seen ?? 0) + 1,
      wrong: (prev?.wrong ?? 0) + Number(!e.correct),
    })
  }
  return out
}

/** `days` 일 뒤 자정까지 */
export function endOfDay(now: number, days = 0): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days + 1).getTime() - 1
}

/** 그날 안에 볼 말. 틀린 말은 기한을 기다리지 않고 다음 연습에 낸다 */
export const isDue = (s: WordState | undefined, until: number) => s !== undefined && (s.missed || s.card.due.getTime() <= until)

const practiceWords = (dict: Dict) => dict.cards.filter((c) => c.splits).flatMap((card) => card.words.map((word) => ({ card, word })))

export const countDue = (dict: Dict, states: States, until: number) =>
  practiceWords(dict).filter(({ word }) => isDue(states.get(word.key), until)).length

export const KANJI_PER_SESSION = 5
/** 복습이 밀려 있어도 새 한자를 이만큼은 낸다 */
const NEW_KANJI = 1

interface Item {
  card: KanjiCard
  word: Word
  level: Level
  state?: WordState
}

/**
 * 한자 다섯을 고르고, 한자마다 읽기가 다른 두 말을 이어 낸다.
 * 순서는 틀린 말, 기한이 된 말, 새 말(진단에서 막힌 단계부터), 아직 기한이 안 된 말이다.
 */
export function makeSession(dict: Dict, states: States, start: Level, now: number, random: () => number): Word[] {
  const until = endOfDay(now)
  const items: Item[] = shuffle(practiceWords(dict), random).map((x) => ({ ...x, level: levelOf(x.card, x.word), state: states.get(x.word.key) }))
  const dueAt = (x: Item) => (x.state!.missed ? 0 : x.state!.card.due.getTime())
  const due = items.filter((x) => isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b))
  const fresh = items.filter((x) => !x.state && x.level >= start).sort((a, b) => a.level - b.level)
  const ahead = items.filter((x) => x.state && !isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b))
  const easy = items.filter((x) => !x.state && x.level < start)

  const picked = new Map<string, Item>()
  const take = (list: readonly Item[], upTo: number) => {
    for (const x of list) {
      if (picked.size >= upTo) return
      if (!picked.has(x.card.kanji)) picked.set(x.card.kanji, x)
    }
  }
  take(due, KANJI_PER_SESSION - NEW_KANJI)
  take(fresh, KANJI_PER_SESSION)
  take(due, KANJI_PER_SESSION)
  take(ahead, KANJI_PER_SESSION)
  take(easy, KANJI_PER_SESSION)

  const partners = [...due, ...fresh, ...easy, ...ahead]
  return shuffle([...picked.values()], random).flatMap((x) => {
    const other = partners.find((p) => p.card === x.card && p.word.stem !== x.word.stem)
    return shuffle(other ? [x.word, other.word] : [x.word], random)
  })
}
