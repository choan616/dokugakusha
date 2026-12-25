// 쉬어 가는 카드의 재료 고르기(같은 한자·다른 읽기)를 검증한다 (PLAN §11 S4, 2026-12-25)
import { describe, expect, it } from 'vitest'
import { PAIR_MAX_WORDS, countKanjiReadings, pickKanjiPair, type PairIdiom } from './kanjiPair.ts'

const w = (idiomId: string, headword: string, reading: string, pairIds: string[]): PairIdiom => ({
  idiomId,
  headword,
  reading,
  pairIds,
})

const SEIKATSU = w('seikatsu', '生活', 'せいかつ', ['生:on:せい', '活:on:かつ'])
const ISSHOU = w('isshou', '一生', 'いっしょう', ['一:on:いち', '生:on:しょう'])
const NAMAIKI = w('namaiki', '生意気', 'なまいき', ['生:kun:なま', '意:on:い', '気:on:き'])
const GAKUSEI = w('gakusei', '学生', 'がくせい', ['学:on:がく', '生:on:せい'])
const ICHIBA = w('ichiba', '市場', 'いちば', ['市:kun:いち', '場:kun:ば'])
const SHIJOU = w('shijou', '市場', 'しじょう', ['市:on:し', '場:on:じょう'])
const ICHIDO = w('ichido', '一度', 'いちど', ['一:on:いち', '度:on:ど'])
const TOUITSU = w('touitsu', '統一', 'とういつ', ['統:on:とう', '一:on:いつ'])
const KATSUDOU = w('katsudou', '活動', 'かつどう', ['活:on:かつ', '動:on:どう'])

const ALL = [SEIKATSU, ISSHOU, NAMAIKI, GAKUSEI, ICHIBA, SHIJOU, ICHIDO, TOUITSU, KATSUDOU]
const byIdOf = (list: PairIdiom[]) => {
  const m = new Map(list.map((x) => [x.idiomId, x]))
  return (id: string) => m.get(id)
}
const byId = byIdOf(ALL)
const counts = countKanjiReadings(ALL)
const pick = (candidates: string[], crossed?: Parameters<typeof pickKanjiPair>[0]['crossed']) =>
  pickKanjiPair({ candidates, byId, counts, crossed })

describe('countKanjiReadings', () => {
  it('한자마다 읽기 키별로 말 수를 센다', () => {
    expect(counts.get('生')?.get('on:せい')).toBe(2)
    expect(counts.get('生')?.get('on:しょう')).toBe(1)
    expect(counts.get('生')?.get('kun:なま')).toBe(1)
  })
})

describe('pickKanjiPair', () => {
  it('같은 한자를 다른 읽기로 쓰는 풀어 본 말끼리 묶는다', () => {
    const p = pick(['seikatsu', 'isshou'])
    expect(p?.kanji).toBe('生')
    expect(p?.words.map((x) => [x.headword, x.base])).toEqual([
      ['生活', 'せい'],
      ['一生', 'しょう'],
    ])
  })

  it('짝은 후보 안에서만 나온다 — 처음 보는 말은 안 쓴다', () => {
    expect(pick(['seikatsu', 'katsudou'])).toBeNull()
  })

  it('훈독도 다른 읽기로 친다', () => {
    const p = pick(['seikatsu', 'namaiki'])
    expect(p?.words.map((x) => [x.headword, x.kind])).toEqual([
      ['生活', 'on'],
      ['生意気', 'kun'],
    ])
  })

  it('같은 읽기만 있으면 짝이 아니다 — 生活·学生 은 둘 다 せい', () => {
    expect(pick(['seikatsu', 'gakusei'])).toBeNull()
  })

  it('연탁·촉음은 같은 읽기다 — 一生(いっ)과 一度(いち)는 짝이 안 된다', () => {
    expect(pick(['isshou', 'ichido'])).toBeNull()
    expect(pick(['ichido', 'touitsu'])?.words.map((x) => x.base)).toEqual(['いち', 'いつ'])
  })

  it('짝 읽기는 적게 쓰이는 것부터, 최대 PAIR_MAX_WORDS 개까지', () => {
    const big = [...ALL, w('x1', '往生', 'おうじょう', ['往:on:おう', '生:on:しょう'])]
    const p = pickKanjiPair({
      candidates: ['gakusei', 'seikatsu', 'namaiki', 'isshou'],
      byId: byIdOf(big),
      counts: countKanjiReadings(big),
    })
    expect(p?.words.length).toBe(PAIR_MAX_WORDS)
    // 기준은 学生(せい). なま(1개)가 しょう(2개)보다 드물어 먼저다
    expect(p?.words.map((x) => x.base)).toEqual(['せい', 'なま', 'しょう'])
  })

  it('앞쪽 후보가 기준 말이 된다', () => {
    expect(pick(['isshou', 'seikatsu'])?.words[0]?.headword).toBe('一生')
  })

  it('표기가 같은 말은 한 카드에 같이 안 둔다', () => {
    expect(pick(['ichiba', 'shijou'])).toBeNull()
  })

  it('엇갈린 기록이 있으면 그 말과 그때 끌어다 쓴 읽기를 먼저 묶는다', () => {
    const p = pick(['ichido', 'touitsu', 'seikatsu', 'isshou', 'namaiki'], (id) =>
      id === 'isshou' ? [{ kanji: '生', answerPiece: 'せい' }] : [],
    )
    expect(p?.kanji).toBe('生')
    expect(p?.words[0]?.headword).toBe('一生')
    expect(p?.words[1]).toMatchObject({ headword: '生活', base: 'せい' })
  })

  it('엇갈린 조각이 어느 다른 읽기와도 안 맞으면 보통 순서로 고른다', () => {
    const p = pick(['ichido', 'touitsu', 'isshou', 'seikatsu'], (id) =>
      id === 'isshou' ? [{ kanji: '生', answerPiece: 'じょう' }] : [],
    )
    expect(p?.kanji).toBe('一')
  })

  it('후보가 비거나 사전에 없는 id 뿐이면 null', () => {
    expect(pick([])).toBeNull()
    expect(pick(['nope'])).toBeNull()
  })
})
