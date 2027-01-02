// 앱이 읽는 사전과 폰트가 지금 데이터로 만든 것인지, 카드로 묶는 규칙이 맞는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { create, type Font } from 'fontkit'
import type { Dict } from '../src/dict/types.ts'
import { parseRuby } from '../src/ruby.ts'
import { japaneseCharsOf, koreanCharsOf } from './lib/chars.ts'
import { screenTexts } from './lib/screen-text.ts'
import { buildDict, type ExampleNote, type KanjiInfo, type Meaning } from './lib/dict.ts'
import type { Word } from './lib/extract.ts'

const ROOT = join(import.meta.dirname, '..')
const read = <T>(...p: string[]) => JSON.parse(readFileSync(join(ROOT, ...p), 'utf8')) as T
const built = read<Dict>('public', 'dict', 'words.json')
const { words, kanji } = read<{ words: Word[]; kanji: Record<string, KanjiInfo> }>('data', 'words.json')
const meanings = read<Record<string, Meaning>>('data', 'meanings.json')
const levels = read<Record<string, number>>('data', 'levels.json')
const pairs = read<Record<string, string>>('data', 'pairs.json')
const examples = read<Record<string, ExampleNote>>('data', 'examples.json')

test('public/dict 는 지금의 단어·뜻 파일로 만든 것이다 (다르면 npm run build:dict)', () => {
  assert.deepEqual(built.cards, buildDict(words, meanings, levels, kanji, pairs, examples, '').cards)
})

test('폰트에 사전의 일본어 글자가 모두 있다 (빠지면 npm run build:fonts)', () => {
  const font = create(readFileSync(join(ROOT, 'public', 'fonts', 'yomikae-gothic.woff2'))) as Font
  const missing = [...japaneseCharsOf(built)].filter((c) => !font.hasGlyphForCodePoint(c.codePointAt(0)!))
  assert.deepEqual(missing, [])
})

test('한글 폰트에 화면과 뜻의 글자가 모두 있다 (빠지면 npm run build:fonts)', () => {
  const chars = koreanCharsOf(...screenTexts(ROOT))
  for (const name of ['yomikae-ko-regular.woff2', 'yomikae-ko-bold.woff2']) {
    const font = create(readFileSync(join(ROOT, 'public', 'fonts', name))) as Font
    assert.deepEqual([...chars].filter((c) => !font.hasGlyphForCodePoint(c.codePointAt(0)!)), [], name)
  }
})

test('읽기가 갈리는 한자의 단어에는 모두 한국어 뜻이 있다', () => {
  const split = built.cards.filter((c) => c.splits)
  assert.equal(split.length, 163)
  assert.deepEqual(split.flatMap((c) => c.words.filter((w) => !w.ko).map((w) => w.headword)), [])
})

test('읽기가 갈리는 한자의 단어에는 모두 난이도가 있다', () => {
  const split = built.cards.filter((c) => c.splits).flatMap((c) => c.words)
  assert.deepEqual(split.filter((w) => ![1, 2, 3, 4, 5].includes(w.level!)).map((w) => w.headword), [])
  assert.equal(Object.keys(levels).length, split.length)
})

test('예문에는 모두 읽기와 해석이 있고, 배우는 말의 읽기가 사전과 같다', () => {
  for (const w of built.cards.flatMap((c) => c.words)) {
    const e = w.example
    if (!e) continue
    assert.ok(e.ruby && e.ko, `${w.headword} ${e.tatoeba}`)
    if (e.kanaOnly) continue
    // 毛繕い(けづくろい)는 이어 붙어 소리가 흐려진 것이라 뺀다
    const mine = parseRuby(e.ruby).filter((p) => p.text.includes(w.headword[0]))
    assert.ok(mine.some((p) => p.reading?.includes(w.stem) || w.headword === '繕う'), `${w.headword} ${e.ruby}`)
  }
})

test('예문의 읽기를 빼면 원래 문장이 되고, 모든 한자에 히라가나 읽기가 있다', () => {
  for (const e of built.cards.flatMap((c) => c.words.flatMap((w) => w.example ?? []))) {
    if (!e.ruby) continue
    const pieces = parseRuby(e.ruby)
    assert.equal(pieces.map((p) => p.text).join(''), e.text)
    for (const p of pieces) assert.match(p.reading ?? p.text, p.reading ? /^[ぁ-ゖー]+$/ : /^[^\u3400-\u9fff々]*$/, e.ruby)
  }
})

test('자동사와 타동사의 짝은 같은 한자의 자동사 하나와 타동사 하나다', () => {
  for (const [vi, vt] of Object.entries(pairs)) {
    const card = built.cards.find((c) => c.words.some((w) => w.key === vi))
    const [a, b] = [vi, vt].map((key) => card?.words.find((w) => w.key === key))
    assert.deepEqual([a?.voice, b?.voice, a?.pair, b?.pair], ['vi', 'vt', vt, vi], `${vi} ${vt}`)
  }
  assert.equal(new Set(Object.values(pairs)).size, Object.keys(pairs).length)
})

test('자동사·타동사 표시는 동사에만 있고, 반반인 말에는 없다', () => {
  const byKey = new Map(words.map((w) => [w.key, w]))
  const all = built.cards.flatMap((c) => c.words)
  assert.deepEqual(all.filter((w) => w.voice && byKey.get(w.key)!.wordClass !== 'verb').map((w) => w.headword), [])
  const voice = (h: string) => all.find((w) => w.headword === h)!.voice
  assert.deepEqual(['越える', '競う', '生じる', '下がる', '下げる'].map(voice), [undefined, undefined, 'vi', 'vi', 'vt'])
})

test('표기가 같은 말은 나란히 있다', () => {
  for (const c of built.cards) {
    const runs = c.words.map((w) => w.headword).filter((h, i, all) => h !== all[i - 1])
    assert.equal(runs.length, new Set(runs).size, c.kanji)
  }
})

test('기본 단어가 거르는 규칙에 걸려 빠지지 않는다', () => {
  const have = new Set(built.cards.flatMap((c) => c.words.map((w) => w.headword)))
  const basic = '上がる 違う 広がる 怖がる 申す 伺う 頂く 参る 少し 全く 必ず 初めて 行く 見る 食べる 大きい 新しい'.split(' ')
  assert.deepEqual(basic.filter((w) => !have.has(w)), [])
})
