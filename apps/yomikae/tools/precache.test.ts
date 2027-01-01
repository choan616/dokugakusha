// 서비스 워커에 들어가는 파일 목록과 판 번호가 빌드 내용을 따르는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeServiceWorker } from './lib/precache.ts'

const template = readFileSync(join(import.meta.dirname, '..', 'src', 'sw.js'), 'utf8')

test('빌드한 파일을 모두 싣고, 내용이 바뀌면 판 번호가 바뀐다', (t) => {
  const dist = mkdtempSync(join(tmpdir(), 'yomikae-'))
  t.after(() => rmSync(dist, { recursive: true }))
  mkdirSync(join(dist, 'fonts'))
  writeFileSync(join(dist, 'index.html'), '하나')
  writeFileSync(join(dist, 'fonts', 'a.woff2'), '글꼴')
  writeFileSync(join(dist, 'fonts', 'LICENSES.txt'), '전문')

  const first = writeServiceWorker(dist, template)
  assert.deepEqual(first.files, ['fonts/a.woff2', 'index.html'])
  const body = readFileSync(join(dist, 'sw.js'), 'utf8')
  assert.ok(body.includes(first.version) && body.includes('"./fonts/a.woff2"') && !body.includes('__'))

  assert.equal(writeServiceWorker(dist, template).version, first.version)
  writeFileSync(join(dist, 'index.html'), '둘')
  assert.notEqual(writeServiceWorker(dist, template).version, first.version)
})
