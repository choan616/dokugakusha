// 오늘의 한자가 날짜로만 정해지고 한 바퀴 동안 겹치지 않는지, 많은 꼬리를 어떻게 나누는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { KanjiCard, Word } from './dict/types.ts'
import { dayFrom, kanjiOfDay, tailPages } from './today.ts'

const cards: KanjiCard[] = [...'焦滑怠担覆潜省'].map((kanji) => ({ kanji, splits: kanji !== '省', grade: 8, on: [], words: [] }))

test('같은 날이면 시각이 달라도 같은 한자다', () => {
  assert.equal(kanjiOfDay(cards, new Date(2027, 0, 2, 0, 1)), kanjiOfDay(cards, new Date(2027, 0, 2, 23, 59)))
})

test('읽기가 갈리는 한자만, 한 바퀴 동안 겹치지 않게 낸다', () => {
  const week = Array.from({ length: 6 }, (_, i) => kanjiOfDay(cards, new Date(2027, 0, 1 + i)).kanji)
  assert.deepEqual([...week].sort(), [...'焦滑怠担覆潜'].sort())
})

test('주소의 날짜로 그날을 고르고, 날짜가 아니면 오늘로 둔다', () => {
  const today = new Date(2027, 0, 2, 19, 30)
  assert.equal(dayFrom('?day=2027-01-10', today).getTime(), new Date(2027, 0, 10).getTime())
  for (const q of ['', '?m=45', '?day=', '?day=내일', '?day=2027-02-30', '?day=2027-13-01']) assert.equal(dayFrom(q, today), today, q)
})

const words = (...levels: number[]) => levels.map((level, i) => ({ key: `${i}`, headword: `生${i}`, level }) as Word)

test('꼬리가 넷까지면 한 장이고 순서도 그대로다', () => {
  const all = words(4, 1, 3, 2)
  assert.deepEqual(tailPages(all), [all])
})

test('다섯부터는 쉬운 말부터 나누고, 빠뜨리지 않는다', () => {
  assert.deepEqual(tailPages(words(4, 1, 3, 1, 2)).map((p) => p.map((w) => w.key)), [['1', '3', '4'], ['2', '0']])
})

test('한 장에 셋까지 놓고, 하나만 있는 장이 없다', () => {
  const sizes = (n: number) => tailPages(words(...Array.from({ length: n }, () => 1))).map((m) => m.length)
  assert.deepEqual([5, 6, 7, 8, 10, 11].map(sizes), [[3, 2], [3, 3], [3, 2, 2], [3, 3, 2], [3, 3, 2, 2], [3, 3, 3, 2]])
})

test('표기가 같은 말은 한 번만 센다', () => {
  const [a, b, c, d] = words(1, 2, 3, 4)
  assert.equal(tailPages([a, b, c, d, { ...a, key: 'again' }]).length, 1)
})
