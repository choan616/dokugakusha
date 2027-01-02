// 날짜마다 한자 하나를 고르고 그 꼬리를 장으로 나누는 순수 함수 — 같은 날에는 같은 한자, 한 바퀴를 다 돌 때까지 겹치지 않는다
import type { KanjiCard, Word } from './dict/types.ts'

/** 기기 시간대의 날짜를 하루에 1씩 느는 수로 바꾼다 */
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

/** 주소에 `?day=2027-01-10` 을 붙이면 그날의 한자를 미리 본다. 날짜가 아니면 오늘이다 */
export function dayFrom(search: string, today: Date): Date {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(search).get('day') ?? '')?.map(Number) ?? []
  const day = new Date(y, m - 1, d)
  return day.getMonth() === m - 1 ? day : today
}

/** 사전 순서대로 내면 비슷한 한자가 이어진다. 글자로 정해지는 값으로 섞어 늘 같은 순서를 쓴다 */
const scatter = (c: KanjiCard) => (Math.imul(c.kanji.codePointAt(0)!, 2654435761) >>> 0) % 1_000_003

export function kanjiOfDay(cards: readonly KanjiCard[], date: Date): KanjiCard {
  const pool = cards.filter((c) => c.splits).sort((a, b) => scatter(a) - scatter(b) || a.kanji.localeCompare(b.kanji))
  return pool[dayNumber(date) % pool.length]
}

/** 여기까지는 넘기지 않고 한 장에 다 보인다 */
const ONE_PAGE = 4
const PER_PAGE = 3

/** 첫 화면에서 옆으로 넘겨 볼 꼬리를 장으로 나눈다. 나눌 때는 쉬운 말을 앞에 둔다 */
export function tailPages(words: readonly Word[]): Word[][] {
  const tails = words.filter((w, i) => words.findIndex((x) => x.headword === w.headword) === i)
  if (tails.length <= ONE_PAGE) return [tails]
  const easy = [...tails].sort((a, b) => (a.level ?? 9) - (b.level ?? 9))
  const pages: Word[][] = []
  for (let at = 0; at < easy.length; ) {
    // 넷이 남으면 둘씩 나눈다. 셋을 먼저 놓으면 마지막 장에 하나만 남는다
    const take = easy.length - at === PER_PAGE + 1 ? 2 : PER_PAGE
    pages.push(easy.slice(at, at + take))
    at += take
  }
  return pages
}
