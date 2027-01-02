// 오늘의 한자가 날짜로만 정해지고 한 바퀴 동안 겹치지 않는지, 많은 꼬리를 어떻게 나누는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { KanjiCard, Word } from './dict/types.ts'
import { kanjiOfDay, splitTails } from './today.ts'

const cards: KanjiCard[] = [...'焦滑怠担覆潜省'].map((kanji) => ({ kanji, splits: kanji !== '省', grade: 8, on: [], words: [] }))

test('같은 날이면 시각이 달라도 같은 한자다', () => {
  assert.equal(kanjiOfDay(cards, new Date(2027, 0, 2, 0, 1)), kanjiOfDay(cards, new Date(2027, 0, 2, 23, 59)))
})

test('읽기가 갈리는 한자만, 한 바퀴 동안 겹치지 않게 낸다', () => {
  const week = Array.from({ length: 6 }, (_, i) => kanjiOfDay(cards, new Date(2027, 0, 1 + i)).kanji)
  assert.deepEqual([...week].sort(), [...'焦滑怠担覆潜'].sort())
})

const words = (...levels: number[]) => levels.map((level, i) => ({ key: `${i}`, headword: `生${i}`, level }) as Word)

test('꼬리가 넷까지면 다 보이고 순서도 그대로다', () => {
  const all = words(4, 1, 3, 2)
  assert.deepEqual(splitTails(all), { first: all, more: [] })
})

test('다섯부터는 쉬운 셋을 먼저 보이고, 남은 것을 빠뜨리지 않는다', () => {
  const { first, more } = splitTails(words(4, 1, 3, 1, 2))
  assert.deepEqual(first.map((w) => w.key), ['1', '3', '4'])
  assert.deepEqual(more.flat().map((w) => w.key), ['2', '0'])
})

test('남은 것은 둘씩 나오고, 하나만 남지 않는다', () => {
  const sizes = (n: number) => splitTails(words(...Array.from({ length: n }, () => 1))).more.map((m) => m.length)
  assert.deepEqual([5, 6, 7, 8, 11].map(sizes), [[2], [3], [2, 2], [2, 3], [2, 2, 2, 2]])
})

test('표기가 같은 말은 한 번만 센다', () => {
  const [a, b, c, d] = words(1, 2, 3, 4)
  assert.equal(splitTails([a, b, c, d, { ...a, key: 'again' }]).more.length, 0)
})
