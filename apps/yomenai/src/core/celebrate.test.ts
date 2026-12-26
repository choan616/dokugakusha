// 콘페티 조건 — 기념일이거나 5장 이상 전부 맞힘. 많이 틀렸다고 다르게 말하지 않는다
import { describe, expect, it } from 'vitest'
import { QUICK_SESSION_LIMIT } from '../app/settings.ts'
import { celebrates, PERFECT_MIN } from './celebrate.ts'

describe('celebrates', () => {
  it('5장 이상 전부 맞히면 띄운다', () => {
    expect(celebrates({ total: 5, correct: 5, milestone: false })).toBe(true)
    expect(celebrates({ total: 20, correct: 20, milestone: false })).toBe(true)
  })

  it('한 장이라도 틀리면 안 띄운다', () => {
    expect(celebrates({ total: 20, correct: 19, milestone: false })).toBe(false)
  })

  it('「3장만」 세션은 다 맞혀도 안 띄운다', () => {
    expect(QUICK_SESSION_LIMIT).toBeLessThan(PERFECT_MIN)
    expect(celebrates({ total: QUICK_SESSION_LIMIT, correct: QUICK_SESSION_LIMIT, milestone: false })).toBe(false)
  })

  it('기념일이면 장수·정답과 무관하게 띄운다', () => {
    expect(celebrates({ total: 3, correct: 0, milestone: true })).toBe(true)
  })

  it('채점이 없으면 안 띄운다', () => {
    expect(celebrates({ total: 0, correct: 0, milestone: false })).toBe(false)
  })
})
