// 쉬어 가는 짝 카드의 세션 연결(차례 판정·진행 칸)을 검증한다 (PLAN §11 S4)
import { describe, expect, it } from 'vitest'
import { pairPending, pairProgress } from './pairSession.ts'

describe('pairPending', () => {
  it('순회가 짝 카드 자리에 닿았고 아직 안 지났을 때만 참이다', () => {
    expect(pairPending(2, 10, 3, false)).toBe(false)
    expect(pairPending(3, 10, 3, false)).toBe(true)
    expect(pairPending(3, 10, 3, true)).toBe(false)
  })

  it('소개 숙어를 건너뛰어 순회가 자리를 넘겨도 차례다', () => {
    expect(pairPending(5, 10, 3, false)).toBe(true)
  })

  it('짝 카드가 없거나 순회가 끝났으면 거짓이다', () => {
    expect(pairPending(3, 10, null, false)).toBe(false)
    expect(pairPending(10, 10, 3, false)).toBe(false)
  })
})

describe('pairProgress', () => {
  it('짝 카드가 없으면 카드 수 그대로다', () => {
    expect(pairProgress(4, 20, null, false)).toEqual({ index: 4, total: 20 })
  })

  it('짝 카드는 한 칸이다 — 분모는 카드 수 + 1 이다', () => {
    // 채점 카드 19장 + 짝 카드 1칸 = 설정 20장
    expect(pairProgress(0, 19, 10, false).total).toBe(20)
    expect(pairProgress(18, 19, 10, true).total).toBe(20)
  })

  it('짝 카드 전에는 카드 인덱스 그대로, 짝 카드 중에는 자리에 머문다', () => {
    expect(pairProgress(9, 19, 10, false).index).toBe(9)
    expect(pairProgress(10, 19, 10, false).index).toBe(10)
  })

  it('짝 카드를 지나면 카드 인덱스보다 1 크다', () => {
    expect(pairProgress(10, 19, 10, true).index).toBe(11)
    expect(pairProgress(19, 19, 10, true).index).toBe(20)
  })

  it('소개 건너뛰기로 순회가 짝 카드 자리를 넘겼어도 짝 카드 중 칸은 자리에 머문다', () => {
    expect(pairProgress(12, 19, 10, false).index).toBe(10)
  })
})
