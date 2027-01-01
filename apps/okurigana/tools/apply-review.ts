// 앱에서 내보낸 뜻 판정 파일을 data/meanings.json 에 반영하는 스크립트
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyReview } from './lib/apply-review.ts'
import type { Meaning } from './lib/dict.ts'

const file = process.argv[2]
if (!file) {
  console.error('쓰는 법. node tools/apply-review.ts <앱에서 내보낸 okurigana-review.tsv>')
  process.exit(1)
}
const path = join(import.meta.dirname, '..', 'data', 'meanings.json')
const r = applyReview(JSON.parse(readFileSync(path, 'utf8')) as Record<string, Meaning>, readFileSync(file, 'utf8'))

// 단어마다 한 줄 — JSON.stringify 결과에 원래 파일처럼 쉼표·콜론 뒤 공백을 둔다
const line = (m: Meaning) => `{${Object.entries(m).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')}}`
const body = Object.entries(r.meanings).map(([k, m]) => `${JSON.stringify(k)}: ${line(m)}`)
writeFileSync(path, `{\n${body.join(',\n')}\n}\n`)

console.log(`맞음 ${r.ok}개, 고침 ${r.fixed.length}개, 애매 ${r.unsure.length}개, 건너뜀 ${r.skipped.length}개`)
for (const s of r.fixed) console.log(`  고침 ${s}`)
for (const s of r.unsure) console.log(`  애매 ${s}`)
for (const s of r.skipped) console.log(`  건너뜀 ${s} — 초안이 바뀌었거나 없는 단어다`)
console.log('이어서 npm run build:dict 를 돌린다')
