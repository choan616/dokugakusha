// 복습 일정 — 기록을 처음부터 다시 돌려 단어마다 다음에 볼 날을 계산하고, 오늘의 연습을 짠다
import { createEmptyCard, fsrs, generatorParameters, type Card } from 'ts-fsrs'
import type { Dict, KanjiCard, Word } from './dict/types.ts'
import { firstTries, type CardType, type Log } from './events.ts'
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

/** 문제의 종류마다 일정이 따로다. 읽을 줄 안다고 꼬리를 바르게 적는 것은 아니다 */
export function replay(log: Log, type: CardType = 'reading'): States {
  const out = new Map<string, WordState>()
  for (const e of firstTries(log, type)) {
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

/** 이만큼 거듭 맞힌 말은 활용형으로 묻는다 */
export const isFamiliar = (s: WordState | undefined) => s !== undefined && !s.missed && s.card.reps >= 2

/** `days` 일 뒤 자정까지 */
export function endOfDay(now: number, days = 0): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days + 1).getTime() - 1
}

/** 그날 안에 볼 말. 틀린 말은 기한을 기다리지 않고 다음 연습에 낸다 */
export const isDue = (s: WordState | undefined, until: number) => s !== undefined && (s.missed || s.card.due.getTime() <= until)

export interface Entry {
  card: KanjiCard
  word: Word
  /** 단어장에 담은 말 */
  saved: boolean
}
/** 연습에 낼 말 */
export type Pool = readonly Entry[]

/** 읽기가 갈리는 한자의 말 전부와, 그 밖의 한자에서 단어장에 담은 말 */
export const makePool = (dict: Dict, saved: ReadonlySet<string>): Pool =>
  dict.cards.flatMap((card) => card.words.map((word) => ({ card, word, saved: saved.has(word.key) })).filter((x) => card.splits || x.saved))

export const countDue = (pool: Pool, states: States, until: number) => pool.filter(({ word }) => isDue(states.get(word.key), until)).length

export const KANJI_PER_SESSION = 5
/** 복습이 밀려 있어도 새 한자를 이만큼은 낸다 */
const NEW_KANJI = 1

interface Item extends Entry {
  level: Level
  state?: WordState
}

const dueAt = (x: Item) => (x.state!.missed ? 0 : x.state!.card.due.getTime())

/** 틀린 말과 기한이 된 말, 아직 안 푼 말, 기한이 안 된 말로 가른다 */
function sortOut(pool: Pool, states: States, now: number, random: () => number) {
  const until = endOfDay(now)
  const items: Item[] = shuffle(pool, random).map((x) => ({ ...x, level: levelOf(x.card, x.word), state: states.get(x.word.key) }))
  return {
    due: items.filter((x) => isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b)),
    unseen: items.filter((x) => !x.state),
    ahead: items.filter((x) => x.state && !isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b)),
  }
}

/**
 * 한자를 `size` 개 고르고, 한자마다 읽기가 다른 두 말을 이어 낸다.
 * 순서는 틀린 말, 기한이 된 말, 새 말(단어장의 말, 진단에서 막힌 단계부터), 아직 기한이 안 된 말이다.
 */
export function makeSession(pool: Pool, states: States, start: Level, now: number, random: () => number, size = KANJI_PER_SESSION): Word[] {
  const { due, unseen, ahead } = sortOut(pool, states, now, random)
  const fresh = unseen.filter((x) => x.saved || x.level >= start).sort((a, b) => Number(b.saved) - Number(a.saved) || a.level - b.level)
  const easy = unseen.filter((x) => !x.saved && x.level < start)

  const picked = new Map<string, Item>()
  const take = (list: readonly Item[], upTo: number) => {
    for (const x of list) {
      if (picked.size >= upTo) return
      if (!picked.has(x.card.kanji)) picked.set(x.card.kanji, x)
    }
  }
  take(due, size - NEW_KANJI)
  for (const list of [fresh, due, ahead, easy]) take(list, size)

  const partners = [...due, ...fresh, ...easy, ...ahead]
  return shuffle([...picked.values()], random).flatMap((x) => {
    const other = partners.find((p) => p.card === x.card && p.word.stem !== x.word.stem)
    return shuffle(other ? [x.word, other.word] : [x.word], random)
  })
}

/** 정해 둔 말만으로 짜는 연습. 같은 한자의 말은 이어 낸다 */
export function makeDrill(pool: Pool, states: States, now: number, random: () => number, size = KANJI_PER_SESSION * 2): Word[] {
  const { due, unseen, ahead } = sortOut(pool, states, now, random)
  const fresh = unseen.sort((a, b) => Number(b.saved) - Number(a.saved) || a.level - b.level)
  const words = [...due, ...fresh, ...ahead].slice(0, size).map((x) => x.word)
  const groups = new Map<string, Word[]>()
  for (const w of words) groups.set(w.headword[0], [...(groups.get(w.headword[0]) ?? []), w])
  return [...groups.values()].flat()
}
