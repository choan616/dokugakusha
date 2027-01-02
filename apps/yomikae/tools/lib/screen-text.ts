// 화면에 나오는 한국어가 들어 있는 파일을 모두 읽는 함수 — 한글 폰트에 담을 글자를 여기서 모은다
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function screenTexts(root: string): string[] {
  const src = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.tsx?$/.test(f) && !f.includes('.test.'),
  )
  return [...src.map((f) => join('src', f)), join('public', 'dict', 'words.json')].map((f) =>
    readFileSync(join(root, f), 'utf8'),
  )
}
