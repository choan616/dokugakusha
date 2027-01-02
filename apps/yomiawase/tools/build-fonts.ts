// 화면에 나오는 일본어 글자만 담은 명조 폰트를 만드는 스크립트 — 한국 자형으로 그려지는 것을 막는다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import { japaneseCharsOf } from './lib/chars.ts'
import { loadMap } from './lib/sources.ts'

const ROOT = join(import.meta.dirname, '..')
// 원본 폰트는 커밋하지 않는다. 받는 법은 yomikae README 에 있다
const SRC = join(ROOT, '..', 'yomikae', 'data', 'raw', 'fonts', 'NotoSerifJP-Medium.ttf')
const OUT = join(ROOT, 'public', 'fonts', 'yomiawase-mincho.woff2')

const chars = japaneseCharsOf(loadMap(ROOT).map)
const out = await subsetFont(readFileSync(SRC), [...chars].join(''), { targetFormat: 'woff2' })
writeFileSync(OUT, out)
console.log(`글자 ${chars.size}개, ${(out.length / 1024).toFixed(0)}KB`)
