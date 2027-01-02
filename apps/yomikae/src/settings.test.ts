// 저장된 설정을 지금의 모양으로 읽는지 본다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, readSettings } from './settings.ts'

test('세 단계로 고르던 때의 값을 이어받는다', () => {
  const s = readSettings({ scale: 'lg', rate: 'slow', kanji: 10, cover: false })
  assert.deepEqual([s.scale, s.rate, s.kanji, s.cover], [115, 0.75, 10, false])
})

test('비었거나 알 수 없는 값은 기본값이고, 벗어난 값은 끝으로 당긴다', () => {
  assert.deepEqual(readSettings({}), DEFAULTS)
  const s = readSettings({ scale: 'huge', rate: 9, kanji: Number.NaN, keyboard: 'system', layout: 'dvorak', feedback: null })
  assert.deepEqual([s.scale, s.rate, s.kanji, s.keyboard, s.layout, s.feedback], [100, 1.2, 5, 'system', 'qwerty', 'off'])
})
