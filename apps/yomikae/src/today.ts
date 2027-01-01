// 날짜마다 한자 하나를 고르는 순수 함수 — 같은 날에는 같은 한자, 한 바퀴를 다 돌 때까지 겹치지 않는다
import type { KanjiCard } from './dict/types.ts'

/** 기기 시간대의 날짜를 하루에 1씩 느는 수로 바꾼다 */
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

/** 사전 순서대로 내면 비슷한 한자가 이어진다. 글자로 정해지는 값으로 섞어 늘 같은 순서를 쓴다 */
const scatter = (c: KanjiCard) => (Math.imul(c.kanji.codePointAt(0)!, 2654435761) >>> 0) % 1_000_003

export function kanjiOfDay(cards: readonly KanjiCard[], date: Date): KanjiCard {
  const pool = cards.filter((c) => c.splits).sort((a, b) => scatter(a) - scatter(b) || a.kanji.localeCompare(b.kanji))
  return pool[dayNumber(date) % pool.length]
}
