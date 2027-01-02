// JMdict·KANJIDIC2 원본에서 오쿠리가나 단어를 뽑아 data/words.json 으로 굳히고 집계를 출력하는 빌드 스크립트
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dropCompounds, groupByKanji, readingsBySpelling, splitsReading, toHiragana, toWords, wrongTailsOf, type JmWord, type Word } from './lib/extract.ts'

const ROOT = join(import.meta.dirname, '..')
const RAW = join(ROOT, 'data', 'raw')

function readRaw<T>(prefix: string): T {
  const file = readdirSync(RAW).find((f) => f.startsWith(prefix) && f.endsWith('.json'))
  if (!file) throw new Error(`data/raw/ 에 ${prefix}*.json 이 없다. README.md 의 「원본 내려받기」를 먼저 한다.`)
  return JSON.parse(readFileSync(join(RAW, file), 'utf8')) as T
}

const jmdict = readRaw<{ version: string; dictDate: string; words: JmWord[] }>('jmdict-examples-eng-')
const kanjidic = readRaw<{
  characters: {
    literal: string
    misc: { grade: number | null }
    readingMeaning: { groups: { readings: { type: string; value: string }[] }[] } | null
  }[]
}>('kanjidic2-en-')

// KANJIDIC2 학년 1~6 은 교육한자, 8 은 나머지 상용한자다 (9·10 은 인명용)
const joyo = new Set(kanjidic.characters.filter((c) => (c.misc.grade ?? 99) <= 8).map((c) => c.literal))
const candidates = jmdict.words.flatMap((w) => toWords(w, (k) => joyo.has(k)))
const readings = readingsBySpelling(jmdict.words)
const spellings = new Set(jmdict.words.flatMap((w) => w.kanji.map((k) => k.text)))
const words: Word[] = dropCompounds(candidates)
  .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  .map((w) => ({ ...w, wrongTails: wrongTailsOf(w, spellings) }))
  .map((w) => {
    const also = [...readings.get(w.headword)!].filter((r) => r !== w.reading)
    return also.length > 0 ? { ...w, also } : w
  })
const used = new Set(words.map((w) => w.kanji))
/** 한자마다 배우는 학년(1~6, 중학교는 8, 상용한자 밖은 null)과 음독. 진단의 단계와 오답 분석에 쓴다 */
const kanji = Object.fromEntries(
  kanjidic.characters
    .filter((c) => used.has(c.literal))
    .map((c) => {
      const on = (c.readingMeaning?.groups ?? []).flatMap((g) => g.readings.filter((r) => r.type === 'ja_on').map((r) => toHiragana(r.value)))
      return [c.literal, { grade: joyo.has(c.literal) ? c.misc.grade : null, on: [...new Set(on)] }]
    }),
)

const meta = {
  source: 'JMdict (EDRDG), jmdict-simplified 릴리스로 변환 / 예문은 Tatoeba',
  license: 'JMdict·KANJIDIC2 CC BY-SA 4.0, Tatoeba CC BY',
  version: jmdict.version,
  dictDate: jmdict.dictDate,
  count: words.length,
}
// 한 줄에 한 단어 — 사전을 갱신했을 때 바뀐 단어만 diff 에 나온다
const body = words.map((w) => JSON.stringify(w)).join(',\n')
writeFileSync(join(ROOT, 'data', 'words.json'), `{"_meta":${JSON.stringify(meta)},\n"kanji":${JSON.stringify(kanji)},\n"words":[\n${body}\n]}\n`)

const groups = [...groupByKanji(words.filter((w) => w.joyo)).values()]
const split = groups.filter(splitsReading)
const sum = (g: Word[][]) => g.reduce((n, v) => n + v.length, 0)
console.log(`항목 ${jmdict.words.length} → 후보 ${candidates.length} → 단어 ${words.length}`)
console.log(`  상용한자 ${groups.length}자 ${sum(groups)}단어, 상용한자 밖 ${words.length - sum(groups)}단어`)
console.log(`  읽기가 갈리는 상용한자 ${split.length}자 ${sum(split)}단어`)
console.log(`  예문 있음 ${words.filter((w) => w.examples.length > 0).length}, 가나 예문뿐 ${words.filter((w) => w.examples[0]?.kanaOnly).length}`)
