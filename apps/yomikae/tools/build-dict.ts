// 단어 파일과 한국어 뜻을 합쳐 앱이 읽는 사전(public/dict/words.json)을 만드는 스크립트
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildDict, type ExampleNote, type KanjiInfo, type Meaning } from './lib/dict.ts'
import type { Word } from './lib/extract.ts'

const ROOT = join(import.meta.dirname, '..')
const read = <T>(...p: string[]) => JSON.parse(readFileSync(join(ROOT, ...p), 'utf8')) as T

const source = read<{ _meta: { version: string; dictDate: string }; kanji: Record<string, KanjiInfo>; words: Word[] }>('data', 'words.json')
const dict = buildDict(source.words, read<Record<string, Meaning>>('data', 'meanings.json'), read<Record<string, number>>('data', 'levels.json'), source.kanji, read<Record<string, string>>('data', 'pairs.json'), read<Record<string, ExampleNote>>('data', 'examples.json'), `JMdict ${source._meta.dictDate}`)

mkdirSync(join(ROOT, 'public', 'dict'), { recursive: true })
// 한자마다 한 줄 — 뜻을 고쳤을 때 바뀐 한자만 차이로 보인다
const body = dict.cards.map((c) => JSON.stringify(c)).join(',\n')
writeFileSync(join(ROOT, 'public', 'dict', 'words.json'), `{"source":${JSON.stringify(dict.source)},"cards":[\n${body}\n]}\n`)

const words = dict.cards.flatMap((c) => c.words)
console.log(`한자 ${dict.cards.length}자(읽기가 갈리는 상용한자 ${dict.cards.filter((c) => c.splits).length}자), 단어 ${words.length}개`)
console.log(`한국어 뜻 ${words.filter((w) => w.ko).length}개, 그중 검수를 마친 것 ${words.filter((w) => w.verified).length}개`)
