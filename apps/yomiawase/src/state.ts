// 두 앱의 기록으로 한자의 양쪽이 찼는지 판단한다. 기준은 두 앱이 이미 쓰는 것을 그대로 옮겼다
import type { HalfKanji, KunReading, OnReading, PairIndex } from './types.ts'

/** 두 앱의 채점 기록에서 쓰는 칸만. 모양은 두 앱이 같다 (yomikae src/events.ts) */
export interface Answer {
  id: string
  at: number
  /** 요메나이는 숙어 id, yomikae는 단어 key */
  idiomId: string
  correct: boolean
}

export interface Tally {
  seen: number
  wrong: number
  /** 마지막 답이 틀렸는가 */
  missed: boolean
}
export type Tallies = ReadonlyMap<string, Tally>

const add = (map: Map<string, Tally>, key: string, correct: boolean) => {
  const t = map.get(key)
  map.set(key, { seen: (t?.seen ?? 0) + 1, wrong: (t?.wrong ?? 0) + Number(!correct), missed: !correct })
}

const byTime = (a: Answer, b: Answer) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** 숙어마다, 단어마다 센다 */
export function tally(answers: readonly Answer[]): Tallies {
  const out = new Map<string, Tally>()
  for (const a of [...answers].sort(byTime)) add(out, a.idiomId, a.correct)
  return out
}

/** (한자, 음독) 쌍마다 센다 */
export function tallyPairs(items: Tallies, ...indexes: PairIndex[]): Tallies {
  const out = new Map<string, Tally>()
  for (const index of indexes) {
    for (const [pairId, ids] of Object.entries(index)) {
      for (const id of ids) {
        const t = items.get(id)
        if (!t) continue
        const sum = out.get(pairId)
        out.set(pairId, { seen: (sum?.seen ?? 0) + t.seen, wrong: (sum?.wrong ?? 0) + t.wrong, missed: false })
      }
    }
  }
  return out
}

/** 요메나이 src/core/onyomiMap.ts 의 숙달 기준 */
export const ON_MIN_SEEN = 3
export const ON_MAX_WRONG_RATE = 0.2
/** yomikae src/schedule.ts 의 isFamiliar */
export const KUN_MIN_SEEN = 2

export type Side = 'none' | 'learning' | 'known'

const onSide = (t: Tally | undefined): Side =>
  !t ? 'none' : t.seen >= ON_MIN_SEEN && t.wrong / t.seen <= ON_MAX_WRONG_RATE ? 'known' : 'learning'
const wordSide = (t: Tally | undefined): Side => (!t ? 'none' : t.seen >= KUN_MIN_SEEN && !t.missed ? 'known' : 'learning')

/** 꼭 알아야 하는 읽기를 모두 알아야 그쪽이 찬다. 하나라도 풀어 보았으면 배우는 중이다 */
function combine(readings: readonly { main: boolean; side: Side }[]): Side {
  if (readings.filter((r) => r.main).every((r) => r.side === 'known')) return 'known'
  return readings.some((r) => r.side !== 'none') ? 'learning' : 'none'
}

export interface Records {
  /** 숙어 id → 기록 */
  idioms: Tallies
  /** 쌍 id → 기록 */
  pairs: Tallies
  /** yomikae 단어 key → 기록 */
  words: Tallies
}

export interface KanjiState {
  on: Side
  kun: Side
  onReadings: { reading: OnReading; side: Side; tally?: Tally }[]
  kunReadings: { reading: KunReading; side: Side }[]
}

export function stateOf(card: HalfKanji, records: Records): KanjiState {
  const onReadings = card.on.map((reading) => {
    const t = records.pairs.get(reading.pairId)
    return { reading, side: onSide(t), tally: t }
  })
  const kunReadings = card.kun.map((reading) => {
    const sides = reading.words.map((w) => wordSide(records.words.get(w.key)))
    return { reading, side: sides.includes('known') ? ('known' as const) : sides.includes('learning') ? ('learning' as const) : ('none' as const) }
  })
  const flat = <T extends { reading: { main: boolean }; side: Side }>(list: T[]) => list.map((r) => ({ main: r.reading.main, side: r.side }))
  return { on: combine(flat(onReadings)), kun: combine(flat(kunReadings)), onReadings, kunReadings }
}

export type Kind = 'whole' | 'half' | 'empty'
export const kindOf = (s: Pick<KanjiState, 'on' | 'kun'>): Kind => {
  const known = Number(s.on === 'known') + Number(s.kun === 'known')
  return known === 2 ? 'whole' : known === 1 ? 'half' : 'empty'
}
