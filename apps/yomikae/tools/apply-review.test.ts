// 앱에서 내보낸 판정이 뜻 파일에 맞게 반영되는지 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyReview } from './lib/apply-review.ts'
import type { Meaning } from './lib/dict.ts'

const m = (ko: string): Meaning => ({ headword: '抱く', reading: 'だく', ko, source: 'llm', verified: false, doubt: true })
const tsv = (...rows: string[]) => ['key\tverdict\tdraft\tfix', ...rows].join('\n')

test('맞음은 검수 완료로, 고침은 바른 뜻과 사람이 썼다는 표시로 남는다', () => {
  const r = applyReview({ a: m('안다'), b: m('품다') }, tsv('a\to\t안다\t', 'b\tx\t품다\t껴안다'))
  assert.deepEqual(r.meanings.a, { headword: '抱く', reading: 'だく', ko: '안다', source: 'llm', verified: true })
  assert.deepEqual(r.meanings.b, { headword: '抱く', reading: 'だく', ko: '껴안다', source: 'manual', verified: true })
})

test('애매는 바꾸지 않고 알리기만 한다', () => {
  const r = applyReview({ a: m('안다') }, tsv('a\t~\t안다\t'))
  assert.deepEqual(r.meanings.a, m('안다'))
  assert.equal(r.unsure.length, 1)
})

test('판정한 뒤 초안이 바뀐 단어와 없는 단어는 건너뛴다', () => {
  const r = applyReview({ a: m('새 초안') }, tsv('a\to\t옛 초안\t', 'z\to\t뜻\t'))
  assert.deepEqual(r.meanings.a, m('새 초안'))
  assert.deepEqual(r.skipped, ['a', 'z'])
})
