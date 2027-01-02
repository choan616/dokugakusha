// 화면에 나오는 한국어를 모두 모으는 함수 — 한글 폰트에 담을 글자를 여기서 고른다
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { KanjiMap } from '../../src/types.ts'

export function screenTexts(root: string, map: KanjiMap): string[] {
  const src = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.tsx?$/.test(f) && !f.includes('.test.'),
  )
  return [...src.map((f) => readFileSync(join(root, 'src', f), 'utf8')), JSON.stringify(map)]
}
