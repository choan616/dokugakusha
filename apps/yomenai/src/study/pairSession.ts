// 쉬어 가는 짝 카드를 세션 상태에 연결하는 순수 보조 — 차례 판정·진행 칸·담기 안내 (PLAN §11 S4)

/**
 * 지금 짝 카드 차례인가. 카드 순회가 `at` 에 닿았고 아직 안 지났을 때다.
 * 소개로 건너뛴 카드 때문에 순회가 `at` 을 훌쩍 넘길 수 있어 `===` 가 아니라 `>=` 로 본다.
 * 순회가 끝났으면(`idx >= cardCount`) 세션 끝에 세우지 않는다 — 쉬어 가기가 아니라 군더더기다
 */
export function pairPending(
  idx: number,
  cardCount: number,
  pairAt: number | null,
  done: boolean,
): boolean {
  return pairAt !== null && !done && idx >= pairAt && idx < cardCount
}

/** 진행 표시. 짝 카드는 **한 칸**이다 — 지나면 카드 순회 인덱스보다 1 크게 보인다 */
export function pairProgress(
  idx: number,
  cardCount: number,
  pairAt: number | null,
  done: boolean,
): { index: number; total: number } {
  if (pairAt === null) return { index: Math.min(idx, cardCount), total: cardCount }
  const total = cardCount + 1
  if (done) return { index: Math.min(idx, cardCount) + 1, total }
  return { index: Math.min(idx, pairAt), total }
}

/**
 * 짝 카드에서 담은 표현이 들어가는 묶음. 환기 퀴즈 때 쓰던 이름을 그대로 잇는다(2026-12-25 사용자 결정) —
 * 이미 담긴 말과 한곳에 모이고, 이름을 바꾸려면 담기 기록을 다시 써야 한다(append-only)
 */
export const PAIR_STAR_LIST = '퀴즈'

/**
 * 「모르는 표현은 눌러서 담아요」 안내를 이미 보였는지. 한 번 보인 뒤에는 안 띄운다.
 * 키는 환기 퀴즈 때 것을 그대로 쓴다 — 거기서 이미 본 사람에게 같은 안내를 또 띄우지 않게
 */
export const PAIR_STAR_HINT_KEY = 'yomenai.quizStarHint'

export function pairStarHintSeen(): boolean {
  try {
    return localStorage.getItem(PAIR_STAR_HINT_KEY) === '1'
  } catch {
    return false
  }
}

export function markPairStarHintSeen(): void {
  try {
    localStorage.setItem(PAIR_STAR_HINT_KEY, '1')
  } catch {
    /* 안내가 한 번 더 뜰 뿐이다 */
  }
}
