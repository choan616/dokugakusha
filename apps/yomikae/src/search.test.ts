// 찾기 규칙을 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict } from './dict/types.ts'
import { search } from './search.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const heads = (q: string) => search(dict, q).hits.map((h) => h.words[0].headword)
const all = (q: string) => search(dict, q).hits.flatMap((h) => h.words.map((w) => w.headword))

test('활용형을 그대로 넣어도 한자로 찾고, 꼬리가 맞는 단어가 앞에 온다', () => {
  assert.deepEqual(heads('焦った'), ['焦る'])
  assert.deepEqual(heads('焦がした'), ['焦がす'])
  assert.deepEqual(heads('滑らない'), ['滑る'])
  assert.deepEqual(heads('滑らかな'), ['滑らか'])
  assert.deepEqual(heads('弾けた'), ['弾ける'])
})

test('문장을 붙여 넣으면 카드가 있는 한자를 모두 내고, 없는 한자를 알린다', () => {
  const r = search(dict, '机の上で焦げた')
  assert.deepEqual(r.hits.map((h) => h.card.kanji), ['上', '焦'])
  assert.deepEqual(r.missing, ['机'])
})

test('읽기로 찾는다. 가타카나와 활용형도 된다', () => {
  assert.equal(heads('こがす')[0], '焦がす')
  assert.equal(heads('コガス')[0], '焦がす')
  assert.ok(all('あせった').includes('焦る'))
})

test('한국어 뜻으로 찾고, 뜻이 꼭 맞는 것이 앞에 온다', () => {
  assert.equal(heads('태우다')[0], '焦がす')
  assert.ok(all('미끄러').includes('滑る'))
})

test('이 기기에서 고친 뜻으로도 찾는다', () => {
  const r = search(dict, '그을리다', (w) => (w.headword === '焦がす' ? '그을리다' : w.ko))
  assert.equal(r.hits[0].words[0].headword, '焦がす')
})

test('빈 검색어와 없는 말은 결과가 없다', () => {
  assert.deepEqual(search(dict, '  '), { hits: [], missing: [] })
  assert.deepEqual(search(dict, 'zzz').hits, [])
})
