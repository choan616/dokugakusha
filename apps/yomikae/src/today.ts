// 날짜마다 한자 하나와 먼저 보일 꼬리를 고르는 순수 함수 — 같은 날에는 같은 한자, 한 바퀴를 다 돌 때까지 겹치지 않는다
import type { KanjiCard, Word } from './dict/types.ts'

/** 기기 시간대의 날짜를 하루에 1씩 느는 수로 바꾼다 */
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

/** 사전 순서대로 내면 비슷한 한자가 이어진다. 글자로 정해지는 값으로 섞어 늘 같은 순서를 쓴다 */
const scatter = (c: KanjiCard) => (Math.imul(c.kanji.codePointAt(0)!, 2654435761) >>> 0) % 1_000_003

export function kanjiOfDay(cards: readonly KanjiCard[], date: Date): KanjiCard {
  const pool = cards.filter((c) => c.splits).sort((a, b) => scatter(a) - scatter(b) || a.kanji.localeCompare(b.kanji))
  return pool[dayNumber(date) % pool.length]
}

/** 이보다 많으면 일부만 먼저 보인다. 넷이면 하나만 숨기게 되므로 다 보인다 */
const ALL_UP_TO = 4
const FIRST = 3
/** 한 번 누를 때 나오는 수. 펼친 꼬리는 두 줄로 놓이므로 가로 한 줄이다 */
const STEP = 2

/** 첫 화면에 먼저 보일 꼬리와, 누를 때마다 더 나올 묶음들. 나눌 때는 쉬운 말을 앞에 둔다 */
export function splitTails(words: readonly Word[]): { first: Word[]; more: Word[][] } {
  const tails = words.filter((w, i) => words.findIndex((x) => x.headword === w.headword) === i)
  if (tails.length <= ALL_UP_TO) return { first: tails, more: [] }
  const easy = [...tails].sort((a, b) => (a.level ?? 9) - (b.level ?? 9))
  const more: Word[][] = []
  for (let at = FIRST; at < easy.length; ) {
    // 하나만 남아 그것 때문에 한 번 더 누르는 일이 없게 한다
    const left = easy.length - at
    const take = left === STEP + 1 ? left : STEP
    more.push(easy.slice(at, at + take))
    at += take
  }
  return { first: easy.slice(0, FIRST), more }
}
