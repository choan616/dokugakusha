// 읽기를 단 예문을 나누고 자르는 규칙의 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRuby, slicePieces } from './ruby.ts'

const pieces = parseRuby('彼[かれ]はまだ生[い]きている。')

test('한자에만 읽기가 붙고 나머지는 한 조각으로 모인다', () => {
  assert.deepEqual(pieces, [{ text: '彼', reading: 'かれ' }, { text: 'はまだ' }, { text: '生', reading: 'い' }, { text: 'きている。' }])
})

test('문장의 자리로 자르고, 한자를 가르면 읽기를 버린다', () => {
  assert.deepEqual(slicePieces(pieces, 4, 9), [{ text: '生', reading: 'い' }, { text: 'きている' }])
  assert.deepEqual(slicePieces(pieces, 0, 4), [{ text: '彼', reading: 'かれ' }, { text: 'はまだ' }])
  assert.deepEqual(slicePieces(parseRuby('日本[にほん]に'), 1), [{ text: '本' }, { text: 'に' }])
})
