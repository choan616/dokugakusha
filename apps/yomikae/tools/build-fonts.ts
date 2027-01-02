// 화면에 나오는 글자만 담은 폰트를 만드는 스크립트 — 일본어가 한국 자형으로 그려지는 것을 막는다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import type { Dict } from '../src/dict/types.ts'
import { japaneseCharsOf, koreanCharsOf } from './lib/chars.ts'
import { screenTexts } from './lib/screen-text.ts'

const ROOT = join(import.meta.dirname, '..')
const RAW = join(ROOT, 'data', 'raw', 'fonts')
const OUT = join(ROOT, 'public', 'fonts')

const dict = JSON.parse(readFileSync(join(ROOT, 'public', 'dict', 'words.json'), 'utf8')) as Dict
const ja = japaneseCharsOf(dict)
const ko = koreanCharsOf(...screenTexts(ROOT))

// 한글 폰트의 이름은 요메나이와 같은 까닭으로 바꾼다. 줄인 것은 수정본이라 예약된 이름 Pretendard 를 쓸 수 없다
const jobs: [string, string, Set<string>][] = [
  ['NotoSansJP-Bold.otf', 'yomikae-gothic.woff2', ja],
  ['Pretendard-Regular.woff2', 'yomikae-ko-regular.woff2', ko],
  ['Pretendard-Bold.woff2', 'yomikae-ko-bold.woff2', ko],
]
for (const [src, name, chars] of jobs) {
  const out = await subsetFont(readFileSync(join(RAW, src)), [...chars].join(''), { targetFormat: 'woff2' })
  writeFileSync(join(OUT, name), out)
  console.log(`${name} 글자 ${chars.size}개, ${(out.length / 1024).toFixed(0)}KB`)
}
