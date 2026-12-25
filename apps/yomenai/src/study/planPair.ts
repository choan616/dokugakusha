// 세션의 어느 자리에 쉬어 가는 짝 카드를 둘지 정하는 순수 함수 — 우선순위가 가장 낮은 문제 카드 한 장을 빼고 그 자리에 둔다 (PLAN §11 S4)
import { QUICK_SESSION_LIMIT } from '../app/settings.ts'
import { pickKanjiPair, type CrossedPiece, type KanjiPair, type PairIdiom, type ReadingCounts } from '../core/kanjiPair.ts'
import type { SessionCard } from '../core/session.ts'
import type { SessionKind } from './useStudySession.ts'

export interface PairPlan {
  /** 짝 카드 자리를 만들려고 카드 한 장을 뺀 결과. 짝이 없으면 입력 그대로다 */
  cards: SessionCard[]
  /** 짝 카드는 `cards[at]` **앞에** 들어간다. 진행 분모 = `cards.length + (pair ? 1 : 0)` */
  pair: { at: number; card: KanjiPair } | null
}

/**
 * 세션 중간에 쉬어 가는 짝 카드 한 장을 넣을 자리를 정한다. 기록은 안 남긴다.
 *
 * 자리 규칙은 2026-10-24 환기 퀴즈의 것을 그대로 잇는다 —
 * **세션을 길게 만들지 않는다**(「복습 한 장 양보」). 뺄 카드는 **선택 우선순위가 가장 낮은 문제 카드**
 * (`rank` 최대) — 설정 장수가 하나 적었다면 뽑히지 않았을 카드다. 대개 기한을 가장 조금 넘긴 복습이고,
 * 기한(FSRS)은 그대로라 다음 세션에 나온다. 소개 카드는 안 뺀다(문제 수에 안 든다). 첫 장도 안 뺀다 —
 * 홈이 내민 카드(`leadWith`)다. 같은 숙어의 카드가 둘(읽기·뜻)이면 **단독인 카드를 먼저** 고르고,
 * 단독이 없을 때만 둘짜리의 한 장을 뺀다.
 *
 * **재료**는 ① 짝 카드 앞에 지나온 세션 카드(가까운 것부터), 이어 ② `learned`(예전에 푼 표현, 최근에 푼
 * 것부터)다 — 모두 이미 풀어 본 말이다. 짝 카드는 읽기를 보여 주므로 **뺀 숙어와 짝 카드 뒤에 카드가 남은
 * 숙어는 표기 단위로** 재료에서 빠진다(동형이독 早々 는 숙어가 둘이라 id 로만 가리면 짝이 샌다).
 *
 * 못 내는 경우(보통 세션이 아니거나, 짧은 세션이거나, 뺄 카드·재료가 없을 때)는 `cards` 를 그대로
 * 돌려주고 `pair` 는 null 이다.
 */
export function planPair(input: {
  cards: readonly SessionCard[]
  introIds: ReadonlySet<string>
  kind: SessionKind
  /** 설정의 세션 장수(문제 수) */
  questionLimit: number
  byId: (idiomId: string) => PairIdiom | undefined
  counts: ReadingCounts
  /** 이 세션 **이전에** 채점받은 적 있는 숙어 id, 최근에 푼 것부터 */
  learned?: readonly string[]
  /** 예전 오답에서 한자 자리에 쓴 조각 — 엇갈린 읽기를 먼저 보여 주는 데 쓴다 */
  crossed?: (idiomId: string) => readonly CrossedPiece[]
}): PairPlan {
  const { cards, introIds, kind, questionLimit, byId, counts, learned, crossed } = input
  const none: PairPlan = { cards: [...cards], pair: null }
  if (kind !== 'normal' || questionLimit <= QUICK_SESSION_LIMIT) return none

  const perIdiom = new Map<string, number>()
  for (const c of cards) perIdiom.set(c.idiomId, (perIdiom.get(c.idiomId) ?? 0) + 1)

  // 우선순위가 가장 낮은(rank 최대) 문제 카드. 단독 카드가 먼저, 동순위면 뒤쪽 자리.
  // rank 가 없는 카드는 -1 로 보아 자리 순서만 따른다
  let removeAt = -1
  let bestSingle = false
  let bestRank = -1
  for (let i = cards.length - 1; i >= 1; i--) {
    const c = cards[i]!
    if (introIds.has(c.idiomId)) continue
    const single = perIdiom.get(c.idiomId) === 1
    const rank = c.rank ?? -1
    if (removeAt < 0 || (single && !bestSingle) || (single === bestSingle && rank > bestRank)) {
      removeAt = i
      bestSingle = single
      bestRank = rank
    }
  }
  if (removeAt < 0) return none
  const removedId = cards[removeAt]!.idiomId
  const rest = cards.filter((_, i) => i !== removeAt)

  // 남은 문제 카드(소개 제외)의 절반(올림) 다음. 문제가 한 장뿐이면 끝자리가 되어 「중간」이 아니다
  const total = rest.reduce((n, c) => n + (introIds.has(c.idiomId) ? 0 : 1), 0)
  if (total < 2) return none
  const half = Math.ceil(total / 2)
  let at = 0
  for (let seen = 0; at < rest.length && seen < half; at++) {
    if (!introIds.has(rest[at]!.idiomId)) seen++
  }

  // 뺀 숙어와 짝 카드 뒤에 카드가 남은 숙어 — 표기 단위로 가린다
  const hiddenHeadwords = new Set<string>()
  const hiddenIds = new Set<string>([removedId])
  for (const c of rest.slice(at)) hiddenIds.add(c.idiomId)
  for (const id of hiddenIds) {
    const hw = byId(id)?.headword
    if (hw !== undefined) hiddenHeadwords.add(hw)
  }
  const usable = (id: string) => {
    if (hiddenIds.has(id)) return false
    const hw = byId(id)?.headword
    return hw === undefined || !hiddenHeadwords.has(hw)
  }

  const candidates: string[] = []
  const seenIds = new Set<string>()
  // ① 이미 지나온 숙어, 가까운 것부터 (소개 숙어도 읽기를 이미 보여 준 것이라 쓴다)
  for (let i = at - 1; i >= 0; i--) {
    const id = rest[i]!.idiomId
    if (seenIds.has(id) || !usable(id)) continue
    seenIds.add(id)
    candidates.push(id)
  }
  // ② 예전에 푼 표현 — 세션에 카드가 있는 숙어는 위 ①이 이미 다뤘거나(앞) 가려졌다(뒤)
  if (learned !== undefined) {
    const inSession = new Set(cards.map((c) => c.idiomId))
    for (const id of learned) {
      if (seenIds.has(id) || inSession.has(id) || !usable(id)) continue
      seenIds.add(id)
      candidates.push(id)
    }
  }

  const card = pickKanjiPair({ candidates, byId, counts, crossed })
  if (card === null) return none
  return { cards: rest, pair: { at, card } }
}
