// 채점, 로마자 입력, 연습과 진단의 출제를 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict, Word } from './dict/types.ts'
import { KANJI_PER_SESSION, LEVELS, PER_LEVEL, diagnosisWords, firstShaky, gradeOf, levelOf, makeSession, mergeLog, verdict, type Answer, type Log } from './quiz.ts'
import { finishRomaji, typeRomaji } from './romaji.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const splits = dict.cards.filter((c) => c.splits)
const cardOf = (w: Word) => dict.cards.find((c) => c.kanji === w.headword[0])!
const find = (headword: string, reading: string) => cardOf({ headword } as Word).words.find((w) => w.headword === headword && w.reading === reading)!
const type = (keys: string) => finishRomaji([...keys].reduce(typeRomaji, ''))

/** 늘 같은 순서를 내는 난수 */
function seeded(seed: number) {
  let s = seed
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff
}
const ans = (w: Word, ok: boolean, at: number, by: Answer['by'] = 'p'): Answer => ({ k: w.key, a: '', ok, at, by })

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

test('연습은 같은 한자의 다른 읽기를 두 문제씩 이어 낸다', () => {
  for (let i = 1; i <= 50; i++) {
    const words = makeSession(dict, [], 1, seeded(i))
    assert.equal(words.length, KANJI_PER_SESSION * 2)
    for (let p = 0; p < words.length; p += 2) {
      assert.equal(words[p].headword[0], words[p + 1].headword[0])
      assert.notEqual(words[p].stem, words[p + 1].stem)
    }
  }
})

test('틀린 말은 다음 연습에 반드시 나오고, 맞히면 물러난다. 한 번 더 푼 답은 세지 않는다', () => {
  const random = seeded(3)
  const word = splits[40].words[0]
  const has = (log: Log) => makeSession(dict, log, 1, random).includes(word)
  const missed = [ans(word, false, 1), ans(word, true, 2, 'r')]
  for (let i = 0; i < 20; i++) assert.ok(has(missed))
  // 아직 안 푼 쉬운 말이 먼저라, 맞힌 말은 짝으로만 나올 수 있다
  const known = Array.from({ length: 50 }, () => has([...missed, ans(word, true, 3)])).filter(Boolean).length
  assert.ok(known < 25, `${known}`)
})

test('맞히기만 하면 읽기가 갈리는 모든 말을 차례로 만난다', () => {
  const random = seeded(7)
  const log: Answer[] = []
  for (let s = 0; s < 200; s++) for (const w of makeSession(dict, log, 1, random)) log.push(ans(w, true, log.length + 1))
  assert.equal(new Set(log.map((x) => x.k)).size, splits.flatMap((c) => c.words).length)
})

test('시작 단계가 있으면 그보다 쉬운 말은 짝으로만 나온다', () => {
  const words = makeSession(dict, [], 3, seeded(5))
  for (let p = 0; p < words.length; p += 2) assert.ok(words.slice(p, p + 2).some((w) => levelOf(cardOf(w), w) >= 3))
})

test('진단은 단계마다 열두 문제를 내고, 뜻으로 못 가르는 말은 빼며, 세 단계까지는 읽기를 바꿔 이어 낸다', () => {
  for (let i = 1; i <= 20; i++) {
    for (const level of LEVELS) {
      const words = diagnosisWords(dict, level, seeded(i))
      assert.equal(words.length, PER_LEVEL)
      for (const w of words) {
        assert.equal(levelOf(cardOf(w), w), level)
        assert.equal(cardOf(w).words.filter((o) => o.headword === w.headword).length, 1, w.headword)
      }
      if (level < 4) for (let p = 0; p < words.length; p += 2) assert.notEqual(words[p].stem, words[p + 1].stem)
    }
  }
})

test('세 번 틀리면 끝나고, 여덟 문제부터 여덟 할이면 다음 단계로 간다', () => {
  assert.equal(verdict({ seen: 3, correct: 0 }), 'stop')
  assert.equal(verdict({ seen: 7, correct: 7 }), 'more')
  assert.equal(verdict({ seen: 8, correct: 7 }), 'pass')
  assert.equal(verdict({ seen: 8, correct: 6 }), 'more')
  assert.equal(verdict({ seen: 12, correct: 10 }), 'pass')
  assert.equal(firstShaky([{ level: 1, seen: 8, correct: 8 }, { level: 2, seen: 5, correct: 2 }]), 2)
  assert.equal(firstShaky([{ level: 1, seen: 8, correct: 8 }]), null)
})

test('두 기기의 기록을 때 순서로 합치고 같은 답은 한 번만 남긴다', () => {
  const [a, b] = splits[0].words
  const x = ans(a, true, 1)
  const y = ans(b, false, 2)
  const z = ans(a, false, 3)
  assert.deepEqual(mergeLog([x, z], [x, y]), [x, y, z])
})
