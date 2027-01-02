// 추출한 단어와 한국어 뜻을 한자별 카드로 묶는 순수 함수
import type { Dict, Example, KanjiCard, Word as CardWord } from '../../src/dict/types.ts'
import { groupByKanji, splitsReading, type Word } from './extract.ts'

export interface Meaning {
  headword: string
  reading: string
  ko: string
  source: 'llm' | 'manual'
  verified: boolean
  doubt?: boolean
}

export interface KanjiInfo {
  grade: number | null
  on: string[]
}

/** 예문에 단 읽기와 한국어 해석. 키는 Tatoeba 번호다 */
export interface ExampleNote {
  ruby: string
  ko: string
}

const MAX_EN = 4

/** 쓰지 않을 문장. 차별하는 말이 들어 있거나(盲ヘビ) 배우는 사람이 보기에 괴로운 것이다. Tatoeba 번호 */
const UNFIT_EXAMPLES = new Set(['80160', '74243', '189387', '126801', '75755', '162717'])

/**
 * 읽기가 다른 말의 예문이 잘못 붙은 것. `{단어 key}|{Tatoeba 번호}`
 * ３回吐きました 는 はきました 다. JMdict 가 吐く(つく)에도 「토하다」를 실어 이 문장이 붙었다.
 * 雲が月を過った 는 よぎった, 不足を被る 는 こうむる 다
 */
const WRONG_EXAMPLES = new Set(['1444150:吐く|235340', '1196020:過つ|189374', '1484330:被る|85787'])

/** 예문은 하나만 싣는다 — 짧은 것이 읽기 쉽지만 너무 짧으면 쓰임이 안 보인다 */
export function pickExample(word: Word, notes: Record<string, ExampleNote> = {}): Example | null {
  const byLength = word.examples
    .filter((x) => !WRONG_EXAMPLES.has(`${word.key}|${x.tatoeba}`) && !UNFIT_EXAMPLES.has(x.tatoeba))
    .sort((a, b) => a.text.length - b.text.length)
  const e = byLength.find((x) => x.text.length >= 10) ?? byLength.at(-1)
  return e ? { text: e.text, surface: e.surface, tatoeba: e.tatoeba, kanaOnly: e.kanaOnly, ...notes[e.tatoeba] } : null
}

/**
 * 대표 뜻만 보아서는 틀리는 것. 明ける 는 開ける 와 한 항목에 묶여 타동사로 나오고,
 * 損じる 는 「상하게 하다」와 「상하다」가 반반이라 가르지 않는다
 */
const VOICE: Record<string, 'vi' | 'vt'> = { '1202450:明ける': 'vi' }
/** 사전은 타동사를 앞에 두지만 보통은 자동사로 쓰고, 한국어 뜻도 그렇게 썼다 */
const USUALLY_VI = new Set(['生じる', '生ずる'])
/** 자동사와 타동사가 반반이거나, 국어사전과 JMdict 가 다르게 보아 표시하지 않는 말 */
const MIXED_VOICE = new Set('損じる 辞す 乗じる 乗ずる 超える 越える 超す 越す 挑む 毒づく 話しかける 呼びかける 忍ぶ 争う 競う 訝る 伴う 病む 募る 迫る'.split(' '))
export function voiceOf(w: Word): 'vi' | 'vt' | null {
  if (w.wordClass !== 'verb' || MIXED_VOICE.has(w.headword)) return null
  return USUALLY_VI.has(w.headword) ? 'vi' : (VOICE[w.key] ?? w.voice ?? null)
}

/** 같은 읽기끼리 이웃하게 놓는다. 묶음 사이와 안의 순서는 원래 순서를 따른다 */
function orderByStem(words: readonly Word[]): Word[] {
  const stems = [...new Set(words.map((w) => w.stem))]
  const byStem = stems.flatMap((s) => words.filter((w) => w.stem === s))
  // 표기가 같은 말(弾く ひく·はじく)은 꼬리 단추 하나를 함께 쓰므로 나란히 둔다
  const heads = [...new Set(byStem.map((w) => w.headword))]
  return heads.flatMap((h) => byStem.filter((w) => w.headword === h))
}

export function buildDict(words: readonly Word[], meanings: Record<string, Meaning>, levels: Record<string, number>, info: Record<string, KanjiInfo>, pairs: Record<string, string>, examples: Record<string, ExampleNote>, source: string): Dict {
  const pairOf = new Map(Object.entries(pairs).flatMap(([vi, vt]) => [[vi, vt], [vt, vi]] as const))
  const cards: KanjiCard[] = []
  for (const [kanji, group] of groupByKanji(words)) {
    cards.push({
      kanji,
      splits: group.every((w) => w.joyo) && splitsReading(group),
      grade: info[kanji].grade,
      on: info[kanji].on,
      words: orderByStem(group).map((w): CardWord => {
        const m = meanings[w.key]
        return {
          key: w.key,
          headword: w.headword,
          tail: w.okurigana,
          reading: w.reading,
          stem: w.stem,
          ko: m?.ko ?? null,
          verified: m?.verified ?? false,
          doubt: m?.doubt ?? false,
          en: w.glossEn.slice(0, MAX_EN),
          example: pickExample(w, examples),
          common: w.common,
          ...(levels[w.key] && { level: levels[w.key] }),
          ...(w.also && { also: w.also }),
          ...(voiceOf(w) && { voice: voiceOf(w)! }),
          ...(pairOf.has(w.key) && { pair: pairOf.get(w.key) }),
          ...(w.wrongTails.length > 0 && { wrongTails: w.wrongTails }),
        }
      }),
    })
  }
  return { source, cards }
}
