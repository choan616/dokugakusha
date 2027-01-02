// 빌드한 폴더를 훑어 서비스 워커에 파일 목록과 판 번호를 채우는 함수
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** 오프라인에 필요 없는 파일 */
const SKIP = /(^|\/)(sw\.js|LICENSES\.txt|icon-.*512\.png|icons\/.*\.svg|.*\.map)$/

export function precacheFiles(dist: string): string[] {
  return readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dist, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter((f) => !SKIP.test(f))
    .sort()
}

/** 내용이 하나라도 바뀌면 판 번호가 바뀐다. 파일 이름과 sw.js 자체도 함께 센다 */
export function writeServiceWorker(dist: string, template: string): { files: string[]; version: string } {
  const files = precacheFiles(dist)
  const hash = createHash('sha256').update(template)
  for (const f of files) hash.update(f).update(readFileSync(join(dist, f)))
  const version = hash.digest('hex').slice(0, 12)
  const body = template.replace("'__VERSION__'", JSON.stringify(version)).replace('__FILES__', JSON.stringify(files.map((f) => `./${f}`)))
  writeFileSync(join(dist, 'sw.js'), body)
  return { files, version }
}
