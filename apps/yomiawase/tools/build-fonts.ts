// 화면에 나오는 글자만 담은 폰트를 만드는 스크립트 — 일본어가 한국 자형으로 그려지는 것을 막는다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import { japaneseCharsOf, koreanCharsOf } from './lib/chars.ts'
import { screenTexts } from './lib/screen-text.ts'
import { loadMap } from './lib/sources.ts'

const ROOT = join(import.meta.dirname, '..')
// 원본 폰트는 커밋하지 않는다. 받는 법은 yomikae README 에 있다
const RAW = join(ROOT, '..', 'yomikae', 'data', 'raw', 'fonts')
const OUT = join(ROOT, 'public', 'fonts')

const { map } = loadMap(ROOT)
const ko = koreanCharsOf(...screenTexts(ROOT, map))

const jobs: [string, string, Set<string>][] = [
  ['NotoSansJP-Bold.otf', 'yomiawase-gothic.woff2', japaneseCharsOf(map)],
  ['Pretendard-Regular.woff2', 'yomiawase-ko-regular.woff2', ko],
  ['Pretendard-Bold.woff2', 'yomiawase-ko-bold.woff2', ko],
]
for (const [src, name, chars] of jobs) {
  const out = await subsetFont(readFileSync(join(RAW, src)), [...chars].join(''), { targetFormat: 'woff2' })
  writeFileSync(join(OUT, name), out)
  console.log(`${name} 글자 ${chars.size}개, ${(out.length / 1024).toFixed(0)}KB`)
}
