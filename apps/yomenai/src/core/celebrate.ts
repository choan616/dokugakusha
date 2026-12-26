// 세션 완료 화면에서 콘페티를 띄울지 — 연속 학습 기념일이거나 전부 맞힌 세션 (2026-12-26 사용자 결정)

/** 전부 맞힘을 축하하는 최소 채점 수. 「3장만」 세션은 너무 자주 다 맞아 금방 무뎌지므로 뺀다 */
export const PERFECT_MIN = 5

export function celebrates(s: { total: number; correct: number; milestone: boolean }): boolean {
  return s.milestone || (s.total >= PERFECT_MIN && s.correct === s.total)
}
