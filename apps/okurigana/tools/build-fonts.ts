// 사전에 나오는 일본어 글자만 담은 명조 폰트를 만드는 스크립트 — 한국 자형으로 그려지는 것을 막는다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import type { Dict } from '../src/dict/types.ts'
import { japaneseCharsOf } from './lib/chars.ts'

const ROOT = join(import.meta.dirname, '..')
const SRC = join(ROOT, 'data', 'raw', 'fonts', 'NotoSerifJP-Medium.ttf')
const OUT = join(ROOT, 'public', 'fonts', 'okurigana-mincho.woff2')

const dict = JSON.parse(readFileSync(join(ROOT, 'public', 'dict', 'words.json'), 'utf8')) as Dict
const chars = japaneseCharsOf(dict)
const out = await subsetFont(readFileSync(SRC), [...chars].join(''), { targetFormat: 'woff2' })
writeFileSync(OUT, out)
console.log(`글자 ${chars.size}개, ${(out.length / 1024).toFixed(0)}KB`)
