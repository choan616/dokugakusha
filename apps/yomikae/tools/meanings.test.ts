// 뜻 파일이 단어 파일과 맞는지, 읽기가 갈리는 한자에 빠진 단어가 없는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { groupByKanji, splitsReading, type Word } from './lib/extract.ts'

const DATA = join(import.meta.dirname, '..', 'data')
const read = <T>(file: string) => JSON.parse(readFileSync(join(DATA, file), 'utf8')) as T
const words = read<{ words: Word[] }>('words.json').words
const meanings = read<Record<string, { headword: string; reading: string; ko: string; source: string; verified: boolean }>>(
  'meanings.json',
)
const byKey = new Map(words.map((w) => [w.key, w]))

test('뜻은 모두 단어 파일에 있는 단어를 가리키고 표기·읽기가 같다', () => {
  for (const [key, m] of Object.entries(meanings)) {
    const w = byKey.get(key)
    assert.ok(w, `${key} 가 words.json 에 없다`)
    assert.deepEqual([m.headword, m.reading], [w.headword, w.reading])
  }
})

test('뜻은 비어 있지 않고 출처와 검수 여부를 적는다', () => {
  for (const [key, m] of Object.entries(meanings)) {
    assert.ok(m.ko.trim().length > 0, key)
    assert.ok(['llm', 'manual'].includes(m.source), key)
    assert.equal(typeof m.verified, 'boolean', key)
  }
})

test('읽기가 갈리는 상용한자의 단어에는 모두 뜻이 있다', () => {
  // 그 밖의 한자는 소리가 같은 말 가르기에 쓰는 것만 뜻을 썼다
  const split = [...groupByKanji(words.filter((w) => w.joyo)).values()].filter(splitsReading).flat()
  assert.deepEqual(split.filter((w) => !(w.key in meanings)).map((w) => w.headword), [])
})
