// 올라가는 숫자 검증 — 시작·끝 값이 정확하고 뒤로 가지 않는다
import { describe, expect, it } from 'vitest'
import { ROLL_MS, rollAt } from './rollNumber.ts'

describe('rollAt', () => {
  it('기다리는 동안은 이전 값, 끝나면 정확히 새 값이다', () => {
    expect(rollAt(409, 412, -100)).toBe(409)
    expect(rollAt(409, 412, 0)).toBe(409)
    expect(rollAt(409, 412, ROLL_MS)).toBe(412)
    expect(rollAt(409, 412, ROLL_MS * 10)).toBe(412)
  })

  it('가는 동안 두 값 사이에 있고 줄어들지 않는다', () => {
    let prev = 0
    for (let t = 0; t <= ROLL_MS; t += 16) {
      const v = rollAt(0, 20, t)
      expect(v).toBeGreaterThanOrEqual(prev)
      expect(v).toBeLessThanOrEqual(20)
      prev = v
    }
  })
})
