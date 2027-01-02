// 고르는 문제의 보기와 활용형, 문제 종류별 일정을 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { blanked, soundGroups, soundOptions, soundPool, tailOptions, tailPool } from './choices.ts'
import type { Dict, Word } from './dict/types.ts'
import { answerEvent } from './events.fixture.ts'
import { mistakeOf } from './mistakes.ts'
import { formOf, gradeOf, withoutForm } from './quiz.ts'
import { buildReport } from './report.ts'
import { isFamiliar, makePool, replay } from './schedule.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const pool = makePool(dict, new Set())
const all = dict.cards.flatMap((c) => c.words)
const cardOf = (w: Word) => dict.cards.find((c) => c.kanji === w.headword[0])!
const find = (headword: string, reading: string) => all.find((w) => w.headword === headword && w.reading === reading)!
const ko = (w: Word) => w.ko
const half = () => 0.5

test('꼬리의 보기에는 바른 꼬리가 하나 있고, 겹치지 않으며, 넷을 넘지 않는다', () => {
  const tails = tailPool(pool, ko)
  assert.ok(tails.length > 450)
  for (const { card, word } of tails) {
    const o = tailOptions(card, word, ko, Math.random)
    assert.ok(o.length >= 2 && o.length <= 4, word.headword)
    assert.equal(new Set(o).size, o.length, word.headword)
    assert.equal(o.filter((t) => t === word.tail).length, 1)
  }
})

test('자동사와 타동사의 짝이 보기에 들고, 사전에 있는 표기는 잘못 끊은 꼬리로 내지 않는다', () => {
  const aku = find('開く', 'あく')
  assert.ok(tailOptions(cardOf(aku), aku, ko, half).includes('ける'))
  const aseru = find('焦る', 'あせる')
  assert.ok(tailOptions(cardOf(aseru), aseru, ko, half).includes('せる'))
  for (const w of all) for (const t of w.wrongTails ?? []) assert.ok(!all.some((o) => o.headword === w.headword[0] + t), w.headword + t)
})

test('소리가 같은 말의 보기는 소리가 같고 뜻이 겹치지 않는다', () => {
  const groups = soundGroups(dict)
  const sounds = soundPool(groups, ko)
  assert.ok(sounds.length > 300)
  for (const { word } of sounds) {
    const o = soundOptions(groups, word, ko, Math.random)
    assert.ok(o.includes(word) && o.length >= 2 && o.length <= 4)
    assert.equal(new Set(o.map((w) => w.headword)).size, o.length, word.headword)
    for (const w of o) assert.equal(w.reading, word.reading)
    const senses = o.flatMap((w) => w.ko!.split(',').map((s) => s.trim()))
    for (const s of word.ko!.split(',').map((x) => x.trim())) assert.equal(senses.filter((x) => x === s).length, 1, `${word.headword} ${s}`)
  }
})

test('빈칸은 그 말의 한자가 한 번만 나오는 문장에만 만든다', () => {
  const w = { ...find('焦る', 'あせる'), example: { text: '焦って焦る', surface: '焦る', tatoeba: '1', kanaOnly: false } }
  assert.equal(blanked(w), null)
  const example = { ...w.example, text: 'もう焦るな、彼。', ruby: undefined }
  assert.deepEqual(blanked({ ...w, example }), { before: [{ text: 'もう' }], after: [{ text: 'るな、彼。' }] })
  // 읽기를 단 예문은 비운 한자의 읽기만 사라진다
  assert.deepEqual(blanked({ ...w, example: { ...example, ruby: 'もう焦[あせ]るな、彼[かれ]。' } }), {
    before: [{ text: 'もう' }],
    after: [{ text: 'るな、' }, { text: '彼', reading: 'かれ' }, { text: '。' }],
  })
})

test('활용형으로 물을 때는 한자의 읽기, 활용형, 사전의 꼴을 모두 받는다', () => {
  const w = find('焦げる', 'こげる')
  const form = formOf(w)
  assert.deepEqual(form, { tail: 'げてる' })
  const grade = (a: string) => [gradeOf(w, cardOf(w).words, a), gradeOf(w, cardOf(w).words, withoutForm(a, form))].includes('right')
  assert.deepEqual(['こ', 'こげてる', 'こげる', 'あせ'].map(grade), [true, true, true, false])
  assert.equal(formOf({ ...w, example: null }), null)
})

test('문제 종류마다 일정이 따로고, 맞힌 말 수는 읽기로만 센다', () => {
  const w = find('開く', 'あく')
  const log = [
    answerEvent(w.key, true, 1e12),
    answerEvent(w.key, true, 1e12 + 9e8),
    answerEvent(w.key, false, 1e12 + 9e8 + 1, { cardType: 'tail', answer: '開ける' }),
    answerEvent(find('会う', 'あう').key, true, 1e12 + 9e8 + 2, { cardType: 'sound' }),
  ]
  assert.ok(isFamiliar(replay(log).get(w.key)))
  assert.ok(replay(log, 'tail').get(w.key)!.missed)
  const r = buildReport(dict, pool, log, replay(log), 1e12 + 1e9)
  assert.equal(r.everRight, 1)
  assert.deepEqual(r.mistakes.map((m) => m.type), ['voice'])
  assert.equal(r.weak.length, 0)
})

test('고르는 문제의 오답도 까닭을 가려낸다', () => {
  const w = find('焦る', 'あせる')
  const why = (cardType: 'tail' | 'sound', answer: string) => mistakeOf(cardOf(w), w, { cardType, answer })
  assert.equal(why('tail', ''), 'blank')
  assert.equal(why('tail', '焦せる'), 'tail')
  assert.equal(why('sound', '褪せる'), 'homophone')
})
