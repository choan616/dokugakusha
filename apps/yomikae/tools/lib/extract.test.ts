// 오쿠리가나 단어 추출 규칙의 단위 테스트 — 원본 사전 없이 작은 항목으로 확인한다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dropCompounds, splitsReading, stemOf, toWords, type JmWord } from './extract.ts'

interface Spec {
  forms: string[]
  kana: string
  pos: string[]
  common?: boolean
  misc?: string[]
  examples?: [surface: string, text: string][]
}

const entry = (id: string, s: Spec): JmWord => ({
  id,
  kanji: s.forms.map((text) => ({ text, common: s.common ?? true, tags: [] })),
  kana: [{ text: s.kana, common: true, tags: [], appliesToKanji: ['*'] }],
  sense: [
    {
      partOfSpeech: s.pos,
      appliesToKanji: ['*'],
      misc: s.misc ?? [],
      gloss: [{ text: 'gloss' }],
      examples: (s.examples ?? []).map(([text, ja], i) => ({
        source: { type: 'tatoeba', value: `${id}${i}` },
        text,
        sentences: [{ land: 'jpn', text: ja }],
      })),
    },
  ],
})
const words = (...entries: JmWord[]) => entries.flatMap((e) => toWords(e, () => true))

test('읽기에서 꼬리를 떼어 한자가 맡는 부분을 낸다', () => {
  assert.equal(stemOf('焦がす', 'こがす'), 'こ')
  assert.equal(stemOf('焦る', 'あせる'), 'あせ')
  assert.equal(stemOf('昨日', 'きのう'), null)
  assert.equal(stemOf('焦がす', 'あせる'), null)
})

test('꼬리에 따라 읽기가 갈리는 한자만 가른다', () => {
  const split = words(
    entry('1', { forms: ['焦がす'], kana: 'こがす', pos: ['v5s', 'vt'] }),
    entry('2', { forms: ['焦る'], kana: 'あせる', pos: ['v5r', 'vi'] }),
  )
  const same = words(
    entry('3', { forms: ['集まる'], kana: 'あつまる', pos: ['v5r', 'vi'] }),
    entry('4', { forms: ['集める'], kana: 'あつめる', pos: ['v1', 'vt'] }),
  )
  assert.equal(splitsReading(split), true)
  assert.equal(splitsReading(same), false)
})

test('한 항목의 다른 한자 표기는 펼치고, 꼬리만 다른 이표기는 뺀다', () => {
  const got = words(entry('5', { forms: ['表す', '現す', '表わす'], kana: 'あらわす', pos: ['v5s', 'vt'] }))
  assert.deepEqual(got.map((w) => w.headword), ['表す', '現す'])
  assert.deepEqual(got.map((w) => w.key), ['5:表す', '5:現す'])
})

test('펼친 표기에 다른 한자로 적힌 예문을 붙이지 않는다', () => {
  const [a, b] = words(
    entry('6', {
      forms: ['収める', '納める'],
      kana: 'おさめる',
      pos: ['v1', 'vt'],
      examples: [['収めた', '勝利を収めた。'], ['納めた', '税金を納めた。']],
    }),
  )
  assert.deepEqual(a.examples.map((e) => e.text), ['勝利を収めた。'])
  assert.deepEqual(b.examples.map((e) => e.text), ['税金を納めた。'])
})

test('가나로만 적힌 예문은 한자 예문이 없을 때만 쓴다', () => {
  const [both] = words(
    entry('7', { forms: ['焦る'], kana: 'あせる', pos: ['v5r'], examples: [['あせって', 'あせっていた。'], ['焦る', '焦るな。']] }),
  )
  assert.deepEqual(both.examples.map((e) => e.kanaOnly), [false])
  const [only] = words(
    entry('8', { forms: ['覆す'], kana: 'くつがえす', pos: ['v5s'], examples: [['くつがえした', '判決をくつがえした。']] }),
  )
  assert.deepEqual(only.examples.map((e) => e.kanaOnly), [true])
})

test('드문 말·옛말·명사·여러 한자 표기는 대상이 아니다', () => {
  assert.equal(words(entry('9', { forms: ['傾ぐ'], kana: 'かしぐ', pos: ['v5g'], common: false })).length, 0)
  assert.equal(words(entry('10', { forms: ['給う'], kana: 'たまう', pos: ['v5u'], misc: ['arch'] })).length, 0)
  assert.equal(words(entry('11', { forms: ['流れ'], kana: 'ながれ', pos: ['n'] })).length, 0)
  assert.equal(words(entry('12', { forms: ['取り出す'], kana: 'とりだす', pos: ['v5s'] })).length, 0)
})

test('이어 붙인 말은 빼고 흔한 말은 남긴다', () => {
  const got = dropCompounds(
    words(
      entry('13', { forms: ['抱く'], kana: 'だく', pos: ['v5k', 'vt'] }),
      entry('14', { forms: ['抱きつく'], kana: 'だきつく', pos: ['v5k'], common: false, examples: [['抱きつく', '母に抱きつく。']] }),
      entry('15', { forms: ['抱える'], kana: 'かかえる', pos: ['v1', 'vt'] }),
      entry('16', { forms: ['話す'], kana: 'はなす', pos: ['v5s'] }),
      entry('17', { forms: ['話しかける'], kana: 'はなしかける', pos: ['v1'] }),
      entry('18', { forms: ['話しすぎる'], kana: 'はなしすぎる', pos: ['v1'] }),
    ),
  )
  assert.deepEqual(got.map((w) => w.headword), ['抱く', '抱える', '話す', '話しかける'])
})

test('뒤쪽 뜻이 구이거나 겸양어여도 남긴다', () => {
  const up = entry('19', { forms: ['上がる'], kana: 'あがる', pos: ['v5r', 'vi'] })
  const phrase = { ...up.sense[0], partOfSpeech: ['exp', 'v5r'] }
  assert.equal(words({ ...up, sense: [...up.sense, phrase] }).length, 1)
  assert.equal(words({ ...up, sense: [phrase] }).length, 0)
  assert.equal(words(entry('20', { forms: ['申す'], kana: 'もうす', pos: ['v5s', 'vt'], misc: ['hum'] })).length, 1)
})

test('がる 로 끝나도 흔한 말이면 한 단어로 본다', () => {
  const got = dropCompounds(
    words(
      entry('21', { forms: ['広い'], kana: 'ひろい', pos: ['adj-i'] }),
      entry('22', { forms: ['広がる'], kana: 'ひろがる', pos: ['v5r', 'vi'] }),
      entry('23', { forms: ['広すぎる'], kana: 'ひろすぎる', pos: ['v1'] }),
    ),
  )
  assert.deepEqual(got.map((w) => w.headword), ['広い', '広がる'])
})

test('부사는 골라 둔 것만 받는다', () => {
  assert.equal(words(entry('24', { forms: ['少し'], kana: 'すこし', pos: ['adv'] })).length, 1)
  assert.equal(words(entry('25', { forms: ['何で'], kana: 'なんで', pos: ['adv'] })).length, 0)
})
