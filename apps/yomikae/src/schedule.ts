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
  const items: Item[] = shuffle(pool, random).map((x) => ({ ...x, level: levelOf(x.word), state: states.get(x.word.key) }))
  return {
    due: items.filter((x) => isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b)),
    unseen: items.filter((x) => !x.state),
    ahead: items.filter((x) => x.state && !isDue(x.state, until)).sort((a, b) => dueAt(a) - dueAt(b)),
  }
}

/** 짝은 한 코스 위까지만 붙인다. 集まる 를 풀다가 갑자기 集る 가 나오지 않게 한다 */
const PARTNER_STEP = 1

/**
 * `size` 의 두 배만큼 문제를 고른다. 한자마다 읽기가 다른 두 말을 이어 내고, 알맞은 짝이 없으면 하나만 낸다.
 * 순서는 틀린 말, 기한이 된 말, 새 말(단어장의 말, 진단에서 막힌 코스부터), 아직 기한이 안 된 말이다.
 */
export function makeSession(pool: Pool, states: States, start: Level, now: number, random: () => number, size = KANJI_PER_SESSION): Word[] {
  const { due, unseen, ahead } = sortOut(pool, states, now, random)
  const fresh = unseen.filter((x) => x.saved || x.level >= start).sort((a, b) => Number(b.saved) - Number(a.saved) || a.level - b.level)
  const easy = unseen.filter((x) => !x.saved && x.level < start)

  const partners = [...due, ...fresh, ...easy, ...ahead]
  const partnerOf = new Map(
    partners.map((x) => [
      x,
      partners.find((p) => p.card === x.card && p.word.stem !== x.word.stem && (p.state || p.saved || p.level <= Math.max(x.level, start) + PARTNER_STEP)),
    ]),
  )
  // 코스가 같으면 짝이 있는 말을 먼저 낸다
  fresh.sort((a, b) => Number(b.saved) - Number(a.saved) || a.level - b.level || Number(!partnerOf.get(a)) - Number(!partnerOf.get(b)))

  const picked = new Map<string, Word[]>()
  let count = 0
  const take = (list: readonly Item[], upTo: number) => {
    for (const x of list) {
      if (count >= upTo) return
      if (picked.has(x.card.kanji)) continue
      const other = partnerOf.get(x)
      const words = other && upTo - count > 1 ? shuffle([x.word, other.word], random) : [x.word]
      picked.set(x.card.kanji, words)
      count += words.length
    }
  }
  take(due, (size - NEW_KANJI) * 2)
  for (const list of [fresh, due, ahead, easy]) take(list, size * 2)
  return shuffle([...picked.values()], random).flat()
}

export interface Step {
  /** meet 은 처음 보는 말을 먼저 보이는 것, ask 는 문제다 */
  kind: 'meet' | 'ask'
  word: Word
}

/**
 * 처음 보는 말은 문제보다 먼저 보인다. 보자마자 물으면 외워 둔 것을 그대로 옮겨 적게 되므로
 * 다음 한자 하나를 사이에 두고 묻는다. 같은 한자의 문제는 나뉘지 않는다
 */
export function withMeetings(words: readonly Word[], isNew: (w: Word) => boolean): Step[] {
  const groups: Word[][] = []
  for (const w of words) {
    const last = groups.at(-1)
    if (last?.[0].headword[0] === w.headword[0]) last.push(w)
    else groups.push([w])
  }
  const steps: Step[] = []
  const ask = (group: readonly Word[]) => steps.push(...group.map((word) => ({ kind: 'ask' as const, word })))
  let waiting: Word[] = []
  for (const g of groups) {
    const fresh = g.filter(isNew)
    if (fresh.length > 0) steps.push(...fresh.map((word) => ({ kind: 'meet' as const, word })))
    else ask(g)
    ask(waiting)
    waiting = fresh.length > 0 ? g : []
  }
  ask(waiting)
  return steps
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
