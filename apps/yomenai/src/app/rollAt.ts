// 올라가는 숫자의 한순간 값 (RollNumber 가 쓴다) — 요약 도넛이 그려지기 시작한 뒤 천천히 멈춘다

/** 이전 값을 먼저 보이는 시간 */
export const ROLL_DELAY_MS = 400
export const ROLL_MS = 700

/** `elapsed` ms 가 지난 때의 값. 끝나면 정확히 `to` 다 */
export function rollAt(from: number, to: number, elapsed: number): number {
  if (elapsed <= 0) return from
  if (elapsed >= ROLL_MS) return to
  const eased = 1 - (1 - elapsed / ROLL_MS) ** 3
  return Math.round(from + (to - from) * eased)
}
