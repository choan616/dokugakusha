// 양쪽이 찼는지 판단하는 규칙의 테스트
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { starredOf, toAnswers, type Row } from './readLog.ts'
import { kindOf, stateOf, tally, tallyPairs, type Answer } from './state.ts'
import type { HalfKanji } from './types.ts'

const card: HalfKanji = {
  kanji: '滑',
  grade: 8,
  on: [
    { pairId: '滑:on:かつ', reading: 'かつ', count: 7, main: true, idioms: [] },
    { pairId: '滑:on:こつ', reading: 'こつ', count: 1, main: false, idioms: [] },
  ],
  kun: [
    { stem: 'なめ', main: true, words: [{ key: '1:滑らか', headword: '滑らか', reading: 'なめらか', ko: null, verified: false }] },
    {
      stem: 'すべ',
      main: true,
      words: [
        { key: '2:滑る', headword: '滑る', reading: 'すべる', ko: null, verified: false },
        { key: '3:滑らす', headword: '滑らす', reading: 'すべらす', ko: null, verified: false },
      ],
    },
  ],
  links: [],
}
const index = { '滑:on:かつ': ['a', 'b'], '滑:on:こつ': ['c'] }

let n = 0
const ans = (idiomId: string, ...results: number[]): Answer[] => results.map((r) => ({ id: `e${n}`, at: n++, idiomId, correct: r === 1 }))
const see = (yomenai: Answer[], yomikae: Answer[], ...rare: Record<string, string[]>[]) => {
  const idioms = tally(yomenai)
  return stateOf(card, { idioms, pairs: tallyPairs(idioms, index, ...rare), words: tally(yomikae) })
}

test('기록이 없는 것과 모르는 것을 가른다', () => {
  const s = see([], ans('2:滑る', 0))
  assert.deepEqual([s.on, s.kun, kindOf(s)], ['none', 'learning', 'empty'])
})

test('음독은 숙어를 합쳐 3번 이상, 오답 20% 이하여야 찬다', () => {
  assert.equal(see([...ans('a', 1), ...ans('b', 1)], []).on, 'learning')
  assert.equal(see([...ans('a', 1, 1), ...ans('b', 1)], []).on, 'known')
  assert.equal(see([...ans('a', 0, 1), ...ans('b', 1, 1)], []).on, 'learning')
  assert.equal(see([...ans('a', 0, 1), ...ans('b', 1, 1, 1)], []).on, 'known')
})

test('드문 음독은 몰라도 음독 쪽이 차고, 그것만 알아서는 차지 않는다', () => {
  assert.equal(see(ans('a', 1, 1, 1), []).on, 'known')
  assert.equal(see(ans('c', 1, 1, 1), []).on, 'learning')
})

test('훈독은 읽기마다 단어 하나씩 2번 이상 풀고 마지막이 맞아야 찬다', () => {
  assert.equal(see([], ans('2:滑る', 1, 1)).kun, 'learning')
  assert.equal(see([], [...ans('2:滑る', 1, 1), ...ans('1:滑らか', 0, 1)]).kun, 'known')
  assert.equal(see([], [...ans('2:滑る', 1, 1, 0), ...ans('1:滑らか', 1, 1)]).kun, 'learning')
  assert.equal(see([], [...ans('2:滑る', 0), ...ans('3:滑らす', 1, 1), ...ans('1:滑らか', 1, 1)]).kun, 'known')
})

test('한쪽만 차면 반쪽, 둘 다 차면 온전하다', () => {
  const on = ans('a', 1, 1, 1)
  const kun = [...ans('2:滑る', 1, 1), ...ans('1:滑らか', 1, 1)]
  assert.equal(kindOf(see(on, [])), 'half')
  assert.equal(kindOf(see([], kun)), 'half')
  assert.equal(kindOf(see(on, kun)), 'whole')
})

test('담아서 공부한 드문 숙어도 그 음독의 기록으로 센다', () => {
  assert.equal(see([...ans('a', 1), ...ans('z', 1, 1)], [], { '滑:on:かつ': ['z'] }).on, 'known')
})

test('읽기 문제의 답만 쓴다. 뜻 문제, 지운 기록, 바로 다시 푼 것은 뺀다', () => {
  const row = (x: Partial<Row>): Row => ({ id: 'x', at: 1, idiomId: 'a', correct: true, userId: 'local', type: 'review', cardType: 'reading', deletedAt: null, ...x })
  const rows = [row({}), row({ cardType: 'meaning' }), row({ cardType: 'tail' }), row({ deletedAt: 5 }), row({ source: 'retry' }), row({ userId: 'other' }), row({ type: 'star', idiomId: 's' })]
  assert.equal(toAnswers(rows).length, 1)
  assert.deepEqual([...starredOf(rows)], ['s'])
})
