// 단어장에 담고 빼고 합치는 규칙과 백업 파일의 되읽기를 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backupFilename, fromBackup, toBackup } from './backup.ts'
import { answerEvent } from './events.fixture.ts'
import type { KanjiCard, Word } from './dict/types.ts'
import { MEMO_MAX, listNames, listNotes, mergeNotes, renameList, savedWords, setList, setMemo, toggleNote, type Notes } from './notes.ts'
import type { Votes } from './review.ts'

const added = (...kanji: string[]) => kanji.reduce<Notes>((n, k, i) => toggleNote(n, k, i + 1), {})

test('최근에 담은 한자가 먼저 나온다', () => {
  assert.deepEqual(listNotes(added('焦', '滑', '怠')).map((x) => x.key), ['怠', '滑', '焦'])
})

test('빼면 목록에서 사라지지만 담은 수와 메모는 남고, 다시 담으면 메모가 돌아온다', () => {
  let n = setMemo(added('焦', '滑'), '焦', '초조와 그을음', 5)
  n = toggleNote(n, '焦', 6)
  assert.deepEqual(listNotes(n).map((x) => x.key), ['滑'])
  assert.equal(Object.keys(n).length, 2)
  n = toggleNote(n, '焦', 7)
  assert.deepEqual(listNotes(n)[0], { key: '焦', note: { on: true, memo: '초조와 그을음', addedAt: 7, updatedAt: 7 } })
})

test('담지 않은 한자에는 메모를 남기지 않고, 너무 긴 메모는 자른다', () => {
  assert.deepEqual(setMemo({}, '焦', '메모', 1), {})
  assert.equal(setMemo(added('焦'), '焦', 'ㄱ'.repeat(999), 2)['焦'].memo.length, MEMO_MAX)
})

test('두 기기의 노트를 합치면 한자마다 나중에 바꾼 쪽이 남는다', () => {
  const mine = setMemo(added('焦', '滑'), '焦', '새 메모', 10)
  const theirs = setMemo(setMemo(added('焦', '怠'), '焦', '옛 메모', 5), '怠', '폰', 6)
  const m = mergeNotes(mine, theirs)
  assert.equal(m['焦'].memo, '새 메모')
  assert.equal(m['怠'].memo, '폰')
  assert.ok(m['滑'].on)
})

test('백업을 그대로 되읽는다', () => {
  const notes = toggleNote(setMemo(added('焦'), '焦', '줄\n바꿈 "따옴표"', 3), '1:焦る', 4, '소설')
  const votes: Votes = { '1:焦る': { verdict: 'fix', draft: '초안', fix: '바른 뜻' }, '2:滑る': { verdict: 'ok', draft: '초안' } }
  const events = [answerEvent('1:焦る', false, 9, { answer: 'こげ', source: 'diagnosis' })]
  const diagnosis = { rule: 2 as const, at: 9, scores: [{ level: 1 as const, seen: 3, correct: 0 }] }
  assert.deepEqual(fromBackup(toBackup({ notes, votes, events, diagnosis })), { notes, votes, events, diagnosis })
  // 한자의 학년으로 가르던 때의 진단은 코스가 달라 버린다
  assert.equal(fromBackup(JSON.stringify({ app: 'yomikae', version: 1, diagnosis: { at: 9, scores: diagnosis.scores } }))!.diagnosis, null)
  assert.equal(backupFilename(new Date(2027, 0, 2)), 'yomikae-2027-01-02.json')
})

test('다른 파일은 거절하고, 망가진 항목만 건너뛴다', () => {
  assert.equal(fromBackup('그냥 글'), null)
  assert.equal(fromBackup('{"app":"yomenai","version":1}'), null)
  const mixed = JSON.stringify({
    app: 'yomikae', version: 1,
    notes: { 焦: { on: true, memo: '', addedAt: 1, updatedAt: 1 }, 滑: { on: 'yes' }, __proto__x: { on: true, memo: '', addedAt: 1, updatedAt: 1 } },
    votes: { '1:焦る': { verdict: 'fix', draft: '초안' } },
  })
  assert.deepEqual(fromBackup(mixed), { notes: { 焦: { on: true, memo: '', addedAt: 1, updatedAt: 1 } }, votes: {}, events: [], diagnosis: null })
})

test('책별로 담고, 옮기고, 이름을 바꾸면 합쳐진다', () => {
  let n = toggleNote({}, '1:焦る', 1, '소설')
  n = toggleNote(n, '2:焦げる', 2)
  n = toggleNote(n, '3:滑る', 3, ' 신문 ')
  assert.deepEqual(listNames(n), ['신문', '기본', '소설'])
  n = setList(n, '2:焦げる', '소설', 4)
  n = renameList(n, '신문', '소설', 5)
  assert.deepEqual(listNames(n), ['소설'])
  n = setList(n, '2:焦げる', '기본', 6)
  assert.ok(!('list' in n['2:焦げる']))
})

test('한자째 담았던 것은 그 한자의 모든 말로 본다', () => {
  const word = (key: string, headword: string) => ({ key, headword }) as Word
  const cards = [
    { kanji: '焦', words: [word('1:焦る', '焦る'), word('2:焦げる', '焦げる')] },
    { kanji: '滑', words: [word('3:滑る', '滑る'), word('4:滑らか', '滑らか')] },
  ] as unknown as KanjiCard[]
  const n = toggleNote(toggleNote({}, '焦', 1), '3:滑る', 2, '소설')
  assert.deepEqual(savedWords(n, cards).map((x) => x.word.key), ['3:滑る', '1:焦る', '2:焦げる'])
  assert.deepEqual(savedWords(n, cards, '소설').map((x) => x.word.key), ['3:滑る'])
})
