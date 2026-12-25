// 세션에 낼 카드를 고른다 — 신규 최소 몫을 먼저 떼고 복습은 기억 확률순, 신규는 밴드와 미숙 음독 가중으로 (PLAN §6)
import type { Band } from '../lib/bands.ts'
import { activeCardTypes } from './mode.ts'
import { isDue, retrievability } from './scheduler.ts'
import type { ReplayState } from './replay.ts'
import { cardKey, type CardType, type StudyMode } from './types.ts'

export interface SessionCandidate {
  idiomId: string
  band: Band
  mode: StudyMode
  /** 구성 (한자, 음독) 쌍 id. 미숙 음독 가중에 쓴다 */
  pairIds: string[]
  /**
   * 음독 쌍이 하나도 없는 숙어 (浜辺 はまべ·荒木 あらき). `kunShare` 정원이 쓴다.
   * 안 주면 false — 훈독을 모르는 호출부는 예전과 똑같이 돈다
   */
  kun?: boolean
}

export interface SessionItem {
  idiomId: string
  cardType: CardType
  mode: StudyMode
  /** 복습 기한이 지난 카드인지. false 면 신규 도입 */
  due: boolean
  /**
   * 뽑힌 순서 — 0 이 가장 먼저 뽑힌 카드(우선순위 가장 높음), 클수록 낮다 (2026-10-24).
   * `selectSession` 만 채우고 섞은 뒤에도 따라간다. 제시 순서는 `seed` 로 섞여 우선순위가 아니라서,
   * 쉬어 가는 짝 카드(`planPair`)가 「한 장 적었다면 뽑히지 않았을 카드」를 찾을 방법이 이것뿐이다.
   * 메모리에만 있다 — 이벤트 로그·IndexedDB 에 저장되지 않는다.
   */
  rank?: number
}

export interface SelectOptions {
  now: number
  /** 세션 길이 (카드 장수) */
  limit: number
  /** 모드별 배분. 기본 7:3 (PLAN §6) */
  ratio?: { correction: number; expansion: number }
  /** 신규 도입 밴드 범위. 기본은 밴드 0 건너뛰기 (PLAN §4) */
  minBand?: Band
  maxBand?: Band
  /**
   * 신규 최소 몫(`FRESH_MIN_SHARE`)을 셀 기준 장수. 호출부가 소개 여유분을 얹어
   * `limit` 을 부풀려 부르므로(`useStudySession`), 그걸로 세면 몫이 같이 부푼다.
   * 안 주면 `limit` 으로 센다
   */
  questionLimit?: number
  /**
   * 주면 뽑은 카드의 *제시 순서*를 이 시드로 섞는다 (숙어 단위 — 읽기·뜻은 붙어 이동).
   * *어떤* 카드를 뽑을지는 안 바뀐다(진단 가치 유지). 실제 세션은 매번 다른 시드를 준다.
   * 안 주면 우선순위 순서 그대로 — 테스트·시뮬레이션의 결정론을 유지한다 (2026-09-07).
   */
  seed?: number
  /**
   * 세션에서 훈독 숙어가 차지할 몫 (0~1, 기본 0). 설정의 레인지가 준다 (2026-09-22).
   *
   * **후보 풀에 섞는 것으로는 이 비율이 안 나온다.** `byIntroOrder` 가 밴드 다음으로
   * 미숙 음독 가중(`weak`)을 보는데 훈독 숙어는 음독 쌍이 없어 늘 바닥이라 줄 맨 뒤로
   * 밀린다 — 풀의 8.9% 를 넣어도 출제는 1% 였다 (200장 실측). 그래서 **정원으로 떼어낸다.**
   *
   * 1 이면 훈독만 낸다. 정원을 못 채우면 남은 자리는 반대쪽이 가져간다
   */
  kunShare?: number
}

/** mulberry32 — diagnostic.ts 와 같은 계열의 재현 가능한 난수 */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 숙어 단위로 섞는다 — 같은 숙어의 [읽기, 뜻] 카드는 붙어서 함께 이동하고 내부 순서는 유지.
 * 우선순위(due 먼저 등)는 흐트러지지만, 진단은 "어떤 카드"가 나오냐로 하지 순서로 안 한다.
 *
 * **신규 최소 몫(`head`)은 앞자리를 지킨다** (2026-09-21 담은 것 → 2026-12-06 신규 몫). 호출부가
 * 소개 여유분을 얹어 더 만든 뒤 `planIntros` 가 앞에서부터 세어 자르기 때문에, 섞어서 뒤로
 * 밀리면 보장한 신규가 통째로 잘려 나간다. 앞자리 안에서는 그대로 섞는다.
 */
function shuffleByIdiom(items: SessionItem[], seed: number, head: Set<string>): SessionItem[] {
  const groups: SessionItem[][] = []
  const idx = new Map<string, number>()
  for (const it of items) {
    const g = idx.get(it.idiomId)
    if (g === undefined) {
      idx.set(it.idiomId, groups.length)
      groups.push([it])
    } else {
      groups[g].push(it)
    }
  }
  const rand = rng(seed)
  const shuffle = (g: SessionItem[][]): SessionItem[][] => {
    for (let i = g.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[g[i], g[j]] = [g[j], g[i]]
    }
    return g
  }
  const front = groups.filter((g) => head.has(g[0].idiomId))
  const rest = groups.filter((g) => !head.has(g[0].idiomId))
  return [...shuffle(front), ...shuffle(rest)].flat()
}

const DEFAULT_RATIO = { correction: 7, expansion: 3 }

/**
 * 세션마다 먼저 떼는 신규 몫 (B1', 2026-12-06). 전에는 기한 지난 카드를 다 뽑은 뒤에야
 * 신규를 뽑아, 적체가 상시인 동안 신규가 0 이었다(첫 만남 주 400 → 20). 신규가 모자라면
 * 남은 자리는 복습이 채운다.
 */
export const FRESH_MIN_SHARE = 1 / 5

/**
 * 담은 지 이만큼 지난 말만 낸다 (B1, 2026-12-06). 6시간 안에 물으면 첫 정답률이 8~12%p
 * 부풀고 다음 만남에서 차이가 사라진다 — 단기 기억이 상태를 가린다(제안서 B1 근거).
 */
export const STAR_REST_MS = 864e5

/** 아직 한 번도 안 나온 음독의 가중치. 확실히 미숙한 것(오답률 1)보다는 낮게 둔다 */
const UNSEEN_PAIR_WEIGHT = 0.5

/**
 * 미숙도 — 구성 음독의 오답률 평균. 높을수록 먼저 낸다.
 * 음독은 학습 대상이 아니라 출제 순서를 정하는 진단 지표다 (PLAN §6).
 */
export function weakness(pairIds: string[], state: ReplayState): number {
  if (pairIds.length === 0) return 0
  let sum = 0
  for (const id of pairIds) {
    const stat = state.onyomi.get(id)
    sum += stat === undefined || stat.seen === 0 ? UNSEEN_PAIR_WEIGHT : stat.wrong / stat.seen
  }
  return sum / pairIds.length
}

interface Slot extends SessionItem {
  /** due 면 기한 초과 ms, 신규면 0 */
  overdue: number
  /** due 면 지금의 FSRS 기억 확률, 신규면 0 */
  r: number
  /** 담은 지 하루 지난 신규인가 — 신규 몫의 한 자리(B1'')가 찾는다 */
  star: boolean
  band: Band
  weak: number
  /** 음독 쌍이 없는 숙어인가. 어느 갈래 정원에 넣을지 가른다 */
  kun: boolean
}

/** 한 갈래(음독 / 훈독)의 대기열. 모드별로 기한 지난 것과 신규를 따로 쌓는다 */
interface Group {
  due: Record<StudyMode, Slot[]>
  fresh: Record<StudyMode, Slot[]>
}
const emptyGroup = (): Group => ({
  due: { correction: [], expansion: [] },
  fresh: { correction: [], expansion: [] },
})

/**
 * 세션 구성 (2026-12-06 책 중심 B1·B1'·B1''·B2).
 * 1. 신규 최소 몫(`FRESH_MIN_SHARE`)을 먼저 뗀다. 담은 지 하루 지난 말이 있으면 그중 한 장이 첫 자리다
 * 2. 남은 자리를 모드별 비율로 나눠 기한이 지난 카드를 **기억 확률 높은 순**으로 채운다
 * 3. 남으면 신규를 밴드 오름차순 · 미숙 음독 가중 내림차순으로 채운다
 * 4. 한쪽 모드가 정원을 못 채우면 남은 자리를 다른 모드가 가져간다 (세션이 짧아지지 않게)
 *
 * 담은 말은 그 밖에서 따로 대우하지 않는다 — 신규는 코스 신규와 한 줄(밴드 면제만 유지),
 * 복습은 코스와 같은 줄이다.
 *
 * 무작위를 쓰지 않는다. 같은 입력이면 같은 세션이 나와야 재현 가능한 진단이 된다.
 */
export function selectSession(
  candidates: SessionCandidate[],
  state: ReplayState,
  options: SelectOptions,
): SessionItem[] {
  const ratio = options.ratio ?? DEFAULT_RATIO
  const minBand = options.minBand ?? 1
  const maxBand = options.maxBand ?? 4

  /** 음독·혼독 / 훈독을 따로 쌓는다 — 정원을 갈래별로 떼려면 대기열도 갈라야 한다 */
  const on = emptyGroup()
  const kunG = emptyGroup()
  const groupOf = (kun: boolean) => (kun ? kunG : on)

  for (const c of candidates) {
    const kun = c.kun ?? false
    for (const cardType of activeCardTypes(c.mode)) {
      const st = state.cards.get(cardKey(c.idiomId, cardType))
      if (st === undefined) {
        // 담은 것은 밴드 제한을 면제한다 — 안 그러면 밴드 0(3,976개)은 담아도 안 나온다.
        // 담은 지 하루가 안 됐으면 아직 안 낸다 (`STAR_REST_MS`)
        const starred = state.starred.has(c.idiomId)
        const star = starred && options.now - (state.wordlist.get(c.idiomId)?.at ?? 0) >= STAR_REST_MS
        if (starred && !star) continue
        if (!star && (c.band < minBand || c.band > maxBand)) continue
        groupOf(kun).fresh[c.mode].push({
          idiomId: c.idiomId, cardType, mode: c.mode, due: false,
          overdue: 0, r: 0, star, band: c.band, weak: weakness(c.pairIds, state), kun,
        })
      } else if (isDue(st.card, options.now)) {
        groupOf(kun).due[c.mode].push({
          idiomId: c.idiomId, cardType, mode: c.mode, due: true,
          overdue: options.now - st.card.due.getTime(), r: retrievability(st.card, options.now),
          star: false, band: c.band, weak: weakness(c.pairIds, state), kun,
        })
      }
    }
  }

  for (const g of [on, kunG]) {
    for (const mode of ['correction', 'expansion'] as const) {
      g.due[mode].sort(byRetrievability)
      g.fresh[mode].sort(byIntroOrder)
    }
  }

  const picked: SessionItem[] = []
  const push = (s: Slot) =>
    picked.push({ idiomId: s.idiomId, cardType: s.cardType, mode: s.mode, due: s.due })
  const total = ratio.correction + ratio.expansion

  const take = (g: Group, mode: StudyMode, n: number, freshOnly: boolean): number => {
    let left = n
    for (const pool of freshOnly ? [g.fresh[mode]] : [g.due[mode], g.fresh[mode]]) {
      while (left > 0 && pool.length > 0) {
        push(pool.shift()!)
        left--
      }
    }
    return n - left // 실제로 채운 수
  }

  /** 한 갈래에서 n 장을 교정:확장 비율대로 채우고, 실제로 채운 수를 돌려준다 */
  const fill = (g: Group, n: number, freshOnly: boolean): number => {
    if (n <= 0) return 0
    const corr = total === 0 ? n : Math.round((n * ratio.correction) / total)
    let placed = take(g, 'correction', corr, freshOnly) + take(g, 'expansion', n - corr, freshOnly)
    // 한쪽 모드가 정원을 못 채우면 남은 자리를 다른 모드가 가져간다 (세션이 짧아지지 않게)
    let rest = n - placed
    if (rest > 0) {
      const got = take(g, 'correction', rest, freshOnly)
      placed += got
      rest -= got
    }
    if (rest > 0) placed += take(g, 'expansion', rest, freshOnly)
    return placed
  }

  const kunShare = Math.min(1, Math.max(0, options.kunShare ?? 0))
  /** n 자리를 훈독·음독 갈래로 나눠 채운다 */
  const fillRoom = (n: number, freshOnly: boolean): void => {
    // 훈독 몫을 **먼저** 뗀다. 후보 풀에 섞는 것으로는 이 비율이 안 나온다 (`kunShare` 주석)
    const kunPlaced = fill(kunG, Math.round(n * kunShare), freshOnly)
    const onPlaced = fill(on, n - kunPlaced, freshOnly)
    // 음독 쪽이 모자라면 남은 자리를 훈독이 마저 가져간다 (그 반대는 위 줄이 이미 처리했다)
    fill(kunG, n - kunPlaced - onPlaced, freshOnly)
  }

  // 1. 신규 최소 몫. 담은 지 하루 지난 말이 있으면 그 몫의 한 장을 먼저 그 말로 (B1'')
  const freshQuota = Math.min(
    options.limit,
    Math.round((options.questionLimit ?? options.limit) * FRESH_MIN_SHARE),
  )
  if (freshQuota > 0) {
    let best: { queue: Slot[]; at: number } | undefined
    for (const g of [on, kunG]) {
      for (const queue of [g.fresh.correction, g.fresh.expansion]) {
        const at = queue.findIndex((x) => x.star)
        if (at >= 0 && (best === undefined || byIntroOrder(queue[at]!, best.queue[best.at]!) < 0)) {
          best = { queue, at }
        }
      }
    }
    if (best) push(best.queue.splice(best.at, 1)[0]!)
  }
  fillRoom(freshQuota - picked.length, true)
  // 섞어도 앞자리를 지킬 숙어 — 신규 몫으로 뽑은 것
  const head = new Set(picked.map((it) => it.idiomId))

  // 2·3. 남은 자리 — 기한 지난 카드 먼저, 모자라면 신규
  fillRoom(options.limit - picked.length, false)

  readingFirst(picked)
  // 순번은 같은 숙어의 읽기·뜻을 맞바꾼 **뒤** 자리 기준이다 — 「뽑힌 자리」가 우선순위다
  const ranked = picked.map((it, rank) => ({ ...it, rank }))
  return options.seed === undefined ? ranked : shuffleByIdiom(ranked, options.seed, head)
}

/**
 * 같은 숙어의 두 카드는 **읽기가 앞 자리를 갖는다** (2026-10-12).
 *
 * `CARD_ORDER` 는 정렬 키의 맨 끝이라 기한 초과가 다르거나(뜻만 더 밀렸다) 한쪽이 신규면
 * 안 닿는다 — 뜻 카드가 먼저 뽑히고, `shuffleByIdiom` 이 둘을 붙여 놓아 **뜻 카드가 읽기를
 * 보여 준 직후 같은 읽기를 묻는** 일이 났다. 뽑힌 자리는 그대로 두고 둘의 위치만 맞바꾼다.
 */
function readingFirst(picked: SessionItem[]): void {
  const reading = new Map<string, number>()
  const meaning = new Map<string, number>()
  picked.forEach((it, i) => (it.cardType === 'reading' ? reading : meaning).set(it.idiomId, i))
  for (const [id, r] of reading) {
    const m = meaning.get(id)
    if (m !== undefined && m < r) [picked[m], picked[r]] = [picked[r], picked[m]]
  }
}

/** 같은 숙어면 읽기 카드가 뜻 카드보다 먼저다 — 뜻 카드는 읽기를 보여주므로,
    읽기를 먼저 안 물으면 답이 새 버린다 (2026-09-06) */
const CARD_ORDER: Record<CardType, number> = { reading: 0, meaning: 1 }

/** 기한 지난 카드 — 기억 확률 높은 순, 같으면 초과가 작은 쪽 (B2, 2026-12-06).
    적체가 상시라 오래 잊은 카드부터 내면 세션이 틀린 답으로 시작한다 (simulate-return P1) */
function byRetrievability(a: Slot, b: Slot): number {
  return (
    b.r - a.r ||
    a.overdue - b.overdue ||
    cmp(a.idiomId, b.idiomId) ||
    CARD_ORDER[a.cardType] - CARD_ORDER[b.cardType]
  )
}

/** 신규 도입 순서 — 쉬운 밴드부터, 같은 밴드면 미숙한 음독을 품은 숙어부터,
    같은 숙어면 읽기 → 뜻 순 */
function byIntroOrder(a: Slot, b: Slot): number {
  return (
    a.band - b.band ||
    b.weak - a.weak ||
    cmp(a.idiomId, b.idiomId) ||
    CARD_ORDER[a.cardType] - CARD_ORDER[b.cardType]
  )
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
