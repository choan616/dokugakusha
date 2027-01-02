// 꼬리가 몇 개 나와 있든 그 묶음이 가운데에 오는지 본다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shifts, steps } from './rise.ts'

test('나온 꼬리만큼이 늘 가운데에 오고 마지막에는 제자리다', () => {
  const items = [0, 70, 140].map((top) => ({ top, height: 60 }))
  const down = shifts(items, 200)
  assert.deepEqual(down, [70, 35, 0])
  items.forEach((x, i) => assert.equal(down[i] + (x.top + x.height) / 2, 100))
})

test('한 줄에 여럿이면 줄이 바뀔 때만 올라간다', () => {
  assert.deepEqual(shifts([0, 0, 40, 40].map((top) => ({ top, height: 30 })), 70), [20, 20, 0, 0])
})

test('꼬리가 몇 개든 때가 뒤로 가지 않고 끝을 넘지 않는다', () => {
  for (let n = 1; n <= 12; n++) {
    for (const gap of [850, 2600 / n]) {
      const at = steps(Array.from({ length: n }, (_, i) => n - 1 - i), gap).frames.map((f) => f.offset)
      assert.ok(at.every((x, i) => x <= 1 && (i === 0 || x > at[i - 1])), `${n}개, 간격 ${gap}`)
    }
  }
})
