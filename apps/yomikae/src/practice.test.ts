// 연습 문제를 고르는 순서와 답의 기록을, 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict } from './dict/types.ts'
import { KANJI_PER_SESSION, answer, makeSession, mergeAnswers, nextQueue, type Answers } from './practice.ts'

const { cards } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const splits = cards.filter((c) => c.splits)

/** 늘 같은 순서를 내는 난수 */
function seeded(seed: number) {
  let s = seed
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff
}

test('같은 한자가 읽기를 바꿔 두 문제씩 이어진다', () => {
  for (let i = 1; i <= 50; i++) {
    const words = makeSession(cards, {}, seeded(i)).map((q) => q.word)
    assert.equal(words.length, KANJI_PER_SESSION * 2)
    for (let p = 0; p < words.length; p += 2) {
      assert.equal(words[p].headword[0], words[p + 1].headword[0])
      assert.notEqual(words[p].stem, words[p + 1].stem)
    }
  }
})

test('모두 알았다고 하면 한 바퀴 동안 한자가 겹치지 않는다', () => {
  let rec: Answers = {}
  const seen = new Set<string>()
  const random = seeded(7)
  for (let s = 0; s < splits.length / KANJI_PER_SESSION; s++) {
    for (const { word } of makeSession(cards, rec, random)) {
      rec = answer(rec, word.key, true, s + 1)
      seen.add(word.headword[0])
    }
  }
  assert.equal(seen.size, splits.length)
})

test('몰랐던 말은 다음 연습에 반드시 나오고, 알게 되면 물러난다', () => {
  const random = seeded(3)
  const word = splits[40].words[0]
  const missed = answer({}, word.key, false, 1)
  const has = (rec: Answers) => makeSession(cards, rec, random).some((q) => q.word.key === word.key)
  for (let i = 0; i < 20; i++) assert.ok(has(missed))
  const known = answer(missed, word.key, true, 2)
  for (let i = 0; i < 20; i++) assert.ok(!has(known))
})

test('몰랐던 문제는 맨 뒤에 한 번만 더 나온다', () => {
  const [q] = makeSession(cards, {}, seeded(1))
  assert.deepEqual(nextQueue([q], q, true), [q])
  const again = { word: q.word, again: true }
  assert.deepEqual(nextQueue([q], q, false), [q, again])
  assert.deepEqual(nextQueue([q, again], again, false), [q, again])
})

test('두 기기의 기록을 합치면 나중에 답한 쪽이 남는다', () => {
  assert.deepEqual(mergeAnswers({ a: { missed: true, at: 1 }, b: { missed: false, at: 5 } }, { a: { missed: false, at: 2 }, b: { missed: true, at: 4 }, c: { missed: true, at: 1 } }), {
    a: { missed: false, at: 2 },
    b: { missed: false, at: 5 },
    c: { missed: true, at: 1 },
  })
})
