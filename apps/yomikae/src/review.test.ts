// 검수 판정이 화면·내보내기·되읽기에서 같은 뜻을 갖는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { KanjiCard, Word } from './dict/types.ts'
import { fixVote, koOf, parseTsv, reviewOrder, toTsv, voteOf, type Votes } from './review.ts'

const word = (key: string, more: Partial<Word> = {}): Word => ({
  key, headword: key, tail: 'る', reading: 'よみ', stem: 'よ', ko: '초안', verified: false, doubt: false, en: [], example: null, common: true, ...more,
})
const card = (kanji: string, ...words: Word[]): KanjiCard => ({ kanji, splits: true, grade: 8, on: [], words })

test('고친 뜻은 이 기기에서 바로 보인다', () => {
  const votes: Votes = { a: { verdict: 'fix', draft: '초안', fix: '바른 뜻' } }
  assert.equal(koOf(word('a'), votes), '바른 뜻')
  assert.equal(koOf(word('b'), votes), '초안')
})

test('초안이 바뀌었거나 사전에 반영된 뒤에는 옛 판정을 쓰지 않는다', () => {
  const votes: Votes = { a: { verdict: 'ok', draft: '옛 초안' }, b: { verdict: 'ok', draft: '초안' } }
  assert.equal(voteOf(word('a'), votes), null)
  assert.equal(voteOf(word('b', { verified: true }), votes), null)
})

test('고친 뜻이 초안과 같으면 맞음, 비었으면 판정이 아니다', () => {
  assert.deepEqual(fixVote('초안', ' 초안 '), { verdict: 'ok', draft: '초안' })
  assert.equal(fixVote('초안', '  '), null)
  assert.equal(fixVote('초안', '줄\t바꿈\n포함')?.fix, '줄 바꿈 포함')
})

test('자신 없는 뜻이 있는 한자가 먼저 나오고, 다 반영된 한자는 빠진다', () => {
  const cards = [card('一', word('a')), card('二', word('b', { doubt: true })), card('三', word('c', { verified: true }))]
  assert.deepEqual(reviewOrder(cards).map((c) => c.kanji), ['二', '一'])
})

test('내보낸 판정을 그대로 되읽는다', () => {
  const cards = [card('一', word('a'), word('b'), word('c'), word('d'))]
  const votes: Votes = {
    a: { verdict: 'ok', draft: '초안' },
    b: { verdict: 'unsure', draft: '초안' },
    c: { verdict: 'fix', draft: '초안', fix: '바른 뜻' },
  }
  const back = Object.fromEntries(parseTsv(toTsv(cards, votes)).map((r) => [r.key, r.vote]))
  assert.deepEqual(back, votes)
})

test('검수 파일이 아니거나 고친 뜻이 빠진 줄은 거절한다', () => {
  assert.throws(() => parseTsv('아무 글'))
  assert.throws(() => parseTsv('key\tverdict\tdraft\tfix\na\tx\t초안\t'))
})
