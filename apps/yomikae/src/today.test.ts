// 오늘의 한자가 날짜로만 정해지고 한 바퀴 동안 겹치지 않는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { KanjiCard } from './dict/types.ts'
import { kanjiOfDay } from './today.ts'

const cards: KanjiCard[] = [...'焦滑怠担覆潜省'].map((kanji) => ({ kanji, splits: kanji !== '省', grade: 8, on: [], words: [] }))

test('같은 날이면 시각이 달라도 같은 한자다', () => {
  assert.equal(kanjiOfDay(cards, new Date(2027, 0, 2, 0, 1)), kanjiOfDay(cards, new Date(2027, 0, 2, 23, 59)))
})

test('읽기가 갈리는 한자만, 한 바퀴 동안 겹치지 않게 낸다', () => {
  const week = Array.from({ length: 6 }, (_, i) => kanjiOfDay(cards, new Date(2027, 0, 1 + i)).kanji)
  assert.deepEqual([...week].sort(), [...'焦滑怠担覆潜'].sort())
})
