// 채점, 로마자 입력, 진단의 출제를 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict, Word } from './dict/types.ts'
import { LEVELS, PER_LEVEL, diagnosisWords, firstShaky, gradeOf, levelOf, verdict } from './quiz.ts'
import { canExtend, finishRomaji, typeRomaji, typeText } from './romaji.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const cardOf = (w: Word) => dict.cards.find((c) => c.kanji === w.headword[0])!
const find = (headword: string, reading: string) => cardOf({ headword } as Word).words.find((w) => w.headword === headword && w.reading === reading)!
const type = (keys: string) => finishRomaji([...keys].reduce(typeRomaji, ''))

/** 늘 같은 순서를 내는 난수 */
function seeded(seed: number) {
  let s = seed
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff
}

test('로마자를 가나로 바꾼다', () => {
  const cases = { ase: 'あせ', koge: 'こげ', shi: 'し', si: 'し', tsu: 'つ', tu: 'つ', chou: 'ちょう', kyou: 'きょう', ja: 'じゃ', motte: 'もって', matcha: 'まっちゃ', hon: 'ほん', honn: 'ほん', konna: 'こんな', annji: 'あんじ', anji: 'あんじ', konnna: 'こんな', kanzi: 'かんじ', wo: 'を', du: 'づ', fu: 'ふ', hu: 'ふ' }
  for (const [keys, kana] of Object.entries(cases)) assert.equal(type(keys), kana, keys)
})

test('사전의 모든 읽기를 자판의 글자만으로 칠 수 있다', () => {
  const keys = 'wertyuiopasdfghjkzcbnm'
  const heads = ['', ...keys].flatMap((a) => ['', ...keys].flatMap((b) => ['', ...keys].map((c) => a + b + c)))
  const typable = new Map(heads.filter((h) => /[aiueo]$|^n$/.test(h)).map((h) => [[...h].reduce(typeRomaji, ''), h]))
  const one = (kana: string): string => {
    if (kana === '') return ''
    if (kana[0] === 'ん') return `nn${one(kana.slice(1))}`
    if (kana[0] === 'っ') return one(kana.slice(1)).replace(/^./, (c) => c + c)
    const two = typable.get(kana.slice(0, 2))
    return two && kana.length > 1 ? two + one(kana.slice(2)) : typable.get(kana[0]) + one(kana.slice(1))
  }
  for (const w of dict.cards.flatMap((c) => c.words)) assert.equal(type(one(w.reading)), w.reading, w.headword)
})

test('기기 키보드로 들어온 글은 몇 번을 바꿔도 같고, 가타카나는 히라가나가 된다', () => {
  for (const [text, kana] of [['konnk', 'こんk'], ['Kyou', 'きょう'], ['アセ', 'あせ'], ['あse', 'あせ'], ['아세', '아세']]) {
    assert.equal(typeText(text), kana)
    assert.equal(typeText(kana), kana)
  }
  // 한 글자씩 칠 때마다 입력칸의 글 전체가 다시 들어온다
  assert.equal([...'konnnichiha'].reduce((t, c) => typeText(t + c), ''), 'こんにちは')
})

test('두 키 사이를 누르면 음절이 되는 쪽을 고를 수 있다', () => {
  const ok = (text: string, chars: string) => [...chars].filter((c) => canExtend(text, c)).join('')
  assert.equal(ok('ky', 'yu'), 'u')
  assert.equal(ok('きゅ', 'uy'), 'uy')
  assert.equal(ok('t', 'tr'), 't')
  assert.equal(ok('n', 'bv'), 'b')
  assert.equal(ok('', 'qwlk'), 'wk')
})

test('한자의 읽기만 써도, 꼬리까지 써도 맞고, 이웃 꼬리의 읽기는 틀리다', () => {
  const w = find('焦る', 'あせる')
  const grade = (a: string) => gradeOf(w, cardOf(w).words, a)
  assert.deepEqual(['あせ', 'あせる', 'こげ', 'こ'].map(grade), ['right', 'right', 'wrong', 'wrong'])
})

test('같은 표기의 다른 읽기는 틀린 것으로 세지 않는다', () => {
  const hiraku = find('開く', 'ひらく')
  assert.equal(gradeOf(hiraku, cardOf(hiraku).words, 'あ'), 'other')
  const iku = find('行く', 'いく')
  assert.equal(gradeOf(iku, cardOf(iku).words, 'ゆ'), 'other')
})

test('진단은 코스마다 열두 문제를 내고, 뜻으로 못 가르는 말은 빼며, 한 한자에서 두 말을 내면 읽기가 다르다', () => {
  for (let i = 1; i <= 20; i++) {
    for (const level of LEVELS) {
      const words = diagnosisWords(dict, level, seeded(i))
      assert.equal(words.length, PER_LEVEL)
      for (const w of words) {
        assert.equal(levelOf(w), level)
        assert.equal(cardOf(w).words.filter((o) => o.headword === w.headword).length, 1, w.headword)
        assert.ok(words.every((o) => o === w || o.headword[0] !== w.headword[0] || o.stem !== w.stem), w.headword)
      }
    }
  }
})

test('쉬운 한자의 어려운 말은 어려운 코스에 있다', () => {
  const level = (h: string, r: string) => levelOf(find(h, r))
  assert.deepEqual([level('集まる', 'あつまる'), level('集う', 'つどう'), level('集る', 'たかる')], [1, 4, 5])
  assert.ok(level('強い', 'つよい') < level('強いる', 'しいる'))
})

test('세 번 틀리면 끝나고, 여덟 문제부터 여덟 할이면 다음 코스로 간다', () => {
  assert.equal(verdict({ seen: 3, correct: 0 }), 'stop')
  assert.equal(verdict({ seen: 7, correct: 7 }), 'more')
  assert.equal(verdict({ seen: 8, correct: 7 }), 'pass')
  assert.equal(verdict({ seen: 8, correct: 6 }), 'more')
  assert.equal(verdict({ seen: 12, correct: 10 }), 'pass')
  assert.equal(firstShaky([{ level: 1, seen: 8, correct: 8 }, { level: 2, seen: 5, correct: 2 }]), 2)
  assert.equal(firstShaky([{ level: 1, seen: 8, correct: 8 }]), null)
})
