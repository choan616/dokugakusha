// 두 앱의 실제 사전으로 만든 지도의 테스트. 어느 앱의 사전이 바뀌어도 여기서 드러난다
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { create, type Font } from 'fontkit'
import { japaneseCharsOf, koreanCharsOf } from './lib/chars.ts'
import { buildMap } from './lib/map.ts'
import { screenTexts } from './lib/screen-text.ts'
import { loadMap, readSources } from './lib/sources.ts'

const ROOT = join(import.meta.dirname, '..')
const { map, rare } = loadMap(ROOT)

test('읽기가 갈리는 한자 153자를 싣고, 양쪽에 꼭 알아야 하는 읽기가 있다', () => {
  assert.equal(map.cards.length, 153)
  for (const c of map.cards) {
    assert.ok(c.on.some((r) => r.main) && c.kun.some((r) => r.main), c.kanji)
    assert.ok(c.on.every((r) => r.idioms.length > 0 || !r.main), c.kanji)
    assert.ok([1, 2, 3, 4, 5, 6, 8].includes(c.grade), c.kanji)
  }
})

test('손으로 쓴 이음이 모두 두 사전에 있다', () => {
  const { links } = readSources(ROOT)
  for (const [kanji, pairs] of Object.entries(links)) {
    const card = map.cards.find((c) => c.kanji === kanji)
    assert.equal(card?.links.length, Object.keys(pairs).length, kanji)
  }
})

test('사전에서 없어진 말의 이음은 빌드를 멈추지 않고 빠진다', () => {
  const s = readSources(ROOT)
  const card = buildMap(s.base, s.pairs, s.cards, { 焦: { あせる: '焦燥', こげる: '없는숙어' } }).cards.find((c) => c.kanji === '焦')!
  assert.equal(card.links.length, 1)
})

test('같은 한자가 두 번 나오는 숙어도 한 번만 센다', () => {
  for (const ids of Object.values(map.index)) assert.equal(new Set(ids).size, ids.length)
})

test('드문 숙어의 목록은 지도에 있는 음독만 담고 기본 사전과 겹치지 않는다', () => {
  for (const [pairId, ids] of Object.entries(rare())) {
    const base = new Set(map.index[pairId])
    assert.ok(base.size > 0, pairId)
    assert.ok(!ids.some((id) => base.has(id)), pairId)
  }
})

test('화면에 나오는 일본어 글자가 폰트에 모두 있다 (빠지면 npm run build:fonts)', () => {
  const font = create(readFileSync(join(ROOT, 'public', 'fonts', 'yomiawase-gothic.woff2'))) as Font
  const missing = [...japaneseCharsOf(map)].filter((ch) => !font.hasGlyphForCodePoint(ch.codePointAt(0)!))
  assert.deepEqual(missing, [])
})

test('한글 폰트에 화면과 뜻의 글자가 모두 있다 (빠지면 npm run build:fonts)', () => {
  const chars = koreanCharsOf(...screenTexts(ROOT, map))
  for (const name of ['yomiawase-ko-regular.woff2', 'yomiawase-ko-bold.woff2']) {
    const font = create(readFileSync(join(ROOT, 'public', 'fonts', name))) as Font
    assert.deepEqual([...chars].filter((ch) => !font.hasGlyphForCodePoint(ch.codePointAt(0)!)), [], name)
  }
})
