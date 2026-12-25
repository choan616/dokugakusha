// 쉬어 가는 짝 카드의 자리 배정(planPair)을 검증한다 (PLAN §11 S4)
import { describe, expect, it } from 'vitest'
import { QUICK_SESSION_LIMIT } from '../app/settings.ts'
import { countKanjiReadings, type PairIdiom } from '../core/kanjiPair.ts'
import type { SessionCard } from '../core/session.ts'
import { leadWith } from '../core/homeCard.ts'
import { foldHomographs } from './homograph.ts'
import { INTRO_MIN_READINGS, planIntros } from './planIntros.ts'
import { planPair } from './planPair.ts'

const card = (
  idiomId: string,
  due: boolean,
  cardType: 'reading' | 'meaning' = 'reading',
  rank?: number,
): SessionCard => ({
  idiomId,
  cardType,
  mode: due ? 'correction' : 'expansion',
  due,
  needsClassReview: false,
  ...(rank === undefined ? {} : { rank }),
})

/**
 * 시험용 사전. `d*` 는 한자 K 를 あ 로, `n*`·`i*` 는 い 로 읽는다 — 서로 다른 읽기라 앞쪽에
 * 둘이 섞여 있으면 짝이 선다. 그 밖의 id 는 자기만의 한자라 짝이 없다.
 * `x` 로 시작하는 id 는 표기를 `X` 하나로 같이 쓴다(동형이독).
 */
function idiomOf(id: string): PairIdiom {
  const own = `${id}字:on:お`
  const shared = id.startsWith('d') ? ['K:on:あ'] : id.startsWith('n') || id.startsWith('i') || id.startsWith('l') ? ['K:on:い'] : []
  const headword = id.startsWith('x') ? 'X' : `${id}#`
  const kx = id.startsWith('x') ? [id === 'xa' ? 'K:on:あ' : 'K:on:う'] : []
  return { idiomId: id, headword, reading: id, pairIds: [...shared, ...kx, own] }
}

const NONE = new Set<string>()
const LIMIT = QUICK_SESSION_LIMIT + 5

function plan(
  cards: SessionCard[],
  opts: Partial<{
    introIds: Set<string>
    kind: 'normal' | 'rematch' | 'focus'
    limit: number
    learned: string[]
    known: (id: string) => boolean
  }> = {},
) {
  const ids = new Set([...cards.map((c) => c.idiomId), ...(opts.learned ?? [])])
  const known = opts.known ?? (() => true)
  const dict = [...ids].filter(known).map(idiomOf)
  const m = new Map(dict.map((x) => [x.idiomId, x]))
  return planPair({
    cards,
    introIds: opts.introIds ?? NONE,
    kind: opts.kind ?? 'normal',
    questionLimit: opts.limit ?? LIMIT,
    byId: (id) => m.get(id),
    counts: countKanjiReadings(dict),
    learned: opts.learned,
  })
}

const base = () => [
  card('d1', true),
  card('n1', false),
  card('d2', true),
  card('n2', false),
  card('d3', true),
  card('n3', false),
  card('d4', true),
  card('n4', false),
]

const shownIds = (p: ReturnType<typeof plan>) => p.pair?.card.words.map((w) => w.idiomId) ?? []

describe('planPair — 자리', () => {
  it('rank 가 없으면 맨 뒤 단독 카드를 빼고 그 자리에 짝 카드가 선다 — 진행 분모는 그대로다', () => {
    const cards = base()
    const p = plan(cards)
    expect(p.pair).not.toBeNull()
    expect(p.cards.length + 1).toBe(cards.length)
    expect(p.cards.map((c) => c.idiomId)).not.toContain('n4')
    // 남은 7장의 절반(올림) 4장 다음
    expect(p.pair!.at).toBe(4)
  })

  it('at 은 소개 카드를 문제 수에 세지 않는다', () => {
    const p = plan([card('i1', false), ...base()], { introIds: new Set(['i1']) })
    expect(p.pair!.at).toBe(5)
  })

  it('신규가 전부 소개이고 나머지가 복습이어도 짝 카드가 서고, rank 최대인 복습이 빠진다', () => {
    const cards = [
      card('d1', true, 'reading', 3),
      card('i1', false, 'reading', 20),
      card('d2', true, 'reading', 0),
      card('d3', true, 'reading', 9),
      card('i2', false, 'reading', 21),
      card('d4', true, 'reading', 5),
      card('d5', true, 'reading', 1),
      card('d6', true, 'reading', 2),
    ]
    const p = plan(cards, { introIds: new Set(['i1', 'i2']) })
    expect(p.pair).not.toBeNull()
    expect(p.cards.map((c) => c.idiomId)).toEqual(['d1', 'i1', 'd2', 'i2', 'd4', 'd5', 'd6'])
  })

  it('소개 카드는 rank 가 가장 커도 빼지 않는다', () => {
    const cards = [
      card('d1', true, 'reading', 0),
      card('n1', true, 'reading', 1),
      card('i1', false, 'reading', 99),
      card('d3', true, 'reading', 2),
      card('d4', true, 'reading', 3),
      card('d5', true, 'reading', 4),
    ]
    const p = plan(cards, { introIds: new Set(['i1']) })
    expect(p.pair).not.toBeNull()
    expect(p.cards.map((c) => c.idiomId)).toEqual(['d1', 'n1', 'i1', 'd3', 'd4'])
  })

  it('소개 카드뿐이면(첫 장 제외) 뺄 카드가 없어 짝 카드 없이 cards 그대로다', () => {
    const cards = [card('d1', true, 'reading', 0), card('i1', false, 'reading', 1), card('i2', false, 'reading', 2)]
    const p = plan(cards, { introIds: new Set(['i1', 'i2']) })
    expect(p.pair).toBeNull()
    expect(p.cards).toEqual(cards)
  })

  it('첫 장은 rank 가 가장 커도 빼지 않는다 — 홈이 내민 카드다', () => {
    const cards = base().map((c, i) => ({ ...c, rank: i === 0 ? 99 : i }))
    const p = plan(cards)
    expect(p.cards[0]!.idiomId).toBe('d1')
    expect(p.cards.map((c) => c.idiomId)).not.toContain('n4')
  })

  it('단독 카드가 둘짜리보다 먼저 빠진다 — 둘짜리의 rank 가 더 커도', () => {
    const cards = [
      card('d1', true, 'reading', 0),
      card('n1', false, 'reading', 1),
      card('d2', true, 'reading', 2),
      card('n2', false, 'reading', 8),
      card('d3', true, 'reading', 3),
      card('n2', false, 'meaning', 9),
    ]
    const p = plan(cards)
    expect(p.pair).not.toBeNull()
    expect(p.cards.map((c) => c.idiomId)).not.toContain('d3')
    expect(p.cards.filter((c) => c.idiomId === 'n2')).toHaveLength(2)
  })

  it('normal 이 아닌 세션(rematch·focus)은 짝 카드가 없다', () => {
    for (const kind of ['rematch', 'focus'] as const) {
      const cards = base()
      const p = plan(cards, { kind })
      expect(p.pair).toBeNull()
      expect(p.cards).toEqual(cards)
    }
  })

  it('빠른 세션 장수 이하에서는 짝 카드가 없다', () => {
    expect(plan(base(), { limit: QUICK_SESSION_LIMIT }).pair).toBeNull()
    expect(plan(base(), { limit: QUICK_SESSION_LIMIT + 1 }).pair).not.toBeNull()
  })

  it('문제 카드가 한 장 남으면 끝자리가 되므로 짝 카드를 안 낸다', () => {
    expect(plan([card('d1', true), card('n1', false)]).pair).toBeNull()
  })

  it('leadWith·foldHomographs·planIntros 를 지나도 rank 가 카드를 따라간다', () => {
    const raw = ['a', 'b', 'c', 'd', 'e', 'new'].map((id, i) => card(id, id !== 'new', 'reading', i))
    const headword = (id: string) => `${id}#`
    const led = leadWith(raw, headword, 'c#')
    const folded = foldHomographs(led, headword)
    const p = planIntros(folded, () => false, () => false, INTRO_MIN_READINGS, 20)
    const rankOf = Object.fromEntries(p.cards.map((c) => [c.idiomId, c.rank]))
    expect(rankOf).toEqual({ a: 0, b: 1, c: 2, d: 3, e: 4, new: 5 })
  })
})

describe('planPair — 재료', () => {
  it('재료가 없으면(짝이 안 서면) 아무 카드도 안 빠진다', () => {
    const cards = base()
    const p = plan(cards, { known: () => false })
    expect(p.pair).toBeNull()
    expect(p.cards).toEqual(cards)
  })

  it('짝 카드 앞에 지나온 숙어를 가까운 것부터 쓴다', () => {
    // rest = d1 n1 d2 n2 | d3 n3 d4, at 4 → 바로 앞 n2 가 기준, 짝은 d2
    expect(shownIds(plan(base()))).toEqual(['n2', 'd2'])
  })

  it('뒤에 카드가 남은 숙어와 뺀 카드의 숙어는 짝에 안 나온다', () => {
    const p = plan(base())
    for (const id of ['d3', 'n3', 'd4', 'n4']) expect(shownIds(p)).not.toContain(id)
  })

  it('앞쪽 숙어라도 뒤에 짝 카드(뜻 카드)가 남으면 빠진다', () => {
    const cards = [
      card('d1', true, 'reading', 0),
      card('n1', true, 'reading', 1),
      card('d2', true, 'reading', 2),
      card('x0', true, 'reading', 3),
      card('n1', true, 'meaning', 4),
      card('d9', true, 'reading', 9),
    ]
    // d9 가 빠지고 rest 5장 → at 3. 앞쪽 d2 n1 d1 중 n1 은 뒤에 뜻 카드가 남아 빠진다
    const p = plan(cards)
    expect(shownIds(p)).not.toContain('n1')
  })

  it('동형이독은 표기 단위로 가린다 — 뒤에 남은 「읽기 둘」 카드의 짝 표기가 미리 드러나지 않게', () => {
    // xa·xb 는 표기 X 를 같이 쓴다. xb 카드가 뒤에 남으니 앞의 xa 도 못 쓴다
    const cards = [
      card('d1', true, 'reading', 0),
      card('xa', true, 'reading', 1),
      card('d2', true, 'reading', 2),
      card('xb', true, 'reading', 3),
      card('d3', true, 'reading', 4),
      card('d9', true, 'reading', 9),
    ]
    const p = plan(cards)
    expect(shownIds(p)).not.toContain('xa')
    expect(shownIds(p)).not.toContain('xb')
  })

  describe('learned — 예전에 푼 표현', () => {
    it('세션 카드로 짝이 안 서면 learned 로 채운다', () => {
      // 앞쪽은 d 뿐(모두 あ) — learned 의 l1(い)이 짝이 된다
      const cards = [card('d1', true), card('d2', true), card('d3', true), card('d4', true), card('d5', true)]
      const p = plan(cards, { learned: ['l1'] })
      expect(shownIds(p)).toContain('l1')
    })

    it('learned 가 없으면 세션 카드만 쓴다', () => {
      const cards = [card('d1', true), card('d2', true), card('d3', true), card('d4', true), card('d5', true)]
      expect(plan(cards).pair).toBeNull()
    })

    it('세션에 카드가 있는 숙어는 learned 에 있어도 짝에 안 나온다', () => {
      const cards = [card('d1', true), card('d2', true), card('d3', true), card('n1', true), card('d5', true)]
      // n1 은 짝 카드 뒤에 남는다 — learned 에 있어도 못 쓴다
      const p = plan(cards, { learned: ['n1'] })
      expect(p.pair).toBeNull()
    })
  })
})
