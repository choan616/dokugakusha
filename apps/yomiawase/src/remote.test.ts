// Drive 의 백업에서 기록을 골라내는 규칙의 테스트
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toAnswers, type Row } from './readLog.ts'
import { mergeRows, pull, type DriveReader } from './remote.ts'

const ev = (id: string, x: object = {}) => ({ id, userId: 'local', deviceId: 'd', at: 1, type: 'review', idiomId: 'a', cardType: 'reading', mistakeType: null, deletedAt: null, grade: 3, answer: 'あ', expected: 'あ', correct: true, elapsedMs: 1, ...x })
const yomikae = (events: object[], x: object = {}) => ({ app: 'yomikae', version: 1, notes: {}, votes: {}, events, diagnosis: null, ...x })

/** 폴더 → 파일 이름 → 내용. 읽은 차례를 남긴다 */
function fake(folders: Record<string, Record<string, unknown>>, gone: string[] = []) {
  const order: string[] = []
  const drive: DriveReader = {
    files: async (folder) => Object.keys(folders[folder] ?? {}).map((name) => ({ id: `${folder}/${name}`, name })),
    async read(id) {
      const [folder, name] = id.split('/')
      order.push(name)
      const body = folders[folder][name]
      return gone.includes(name) ? null : typeof body === 'string' ? body : JSON.stringify(body)
    },
  }
  return { drive, order }
}
const ids = (rows: Row[] | null) => rows?.map((r) => r.id).sort()

test('요메나이는 백업과 전송 파일을, yomikae는 기기마다의 파일을 합친다', async () => {
  const { drive, order } = fake({
    YomenaiSync: { 'backup.json': [ev('1'), ev('2')], 'settings.json': { at: 1, settings: {} }, 'sync-x.json': [ev('2'), ev('3')], 'reviews-old.json': [ev('4')], 'reviews-archive.json': [ev('5')] },
    YomikaeSync: { 'yomikae-a.json': yomikae([ev('k1')]), 'yomikae-b.json': yomikae([ev('k1'), ev('k2')]), 'memo.txt': 'x' },
  })
  const got = await pull(drive)
  assert.deepEqual(ids(got.yomenai), ['1', '2', '3', '4', '5'])
  assert.deepEqual(ids(got.yomikae), ['k1', 'k2'])
  // 전송 파일이 백업에 접혀도 놓치지 않는 차례
  assert.ok(order.indexOf('sync-x.json') < order.indexOf('backup.json'))
  assert.ok(!order.includes('settings.json') && !order.includes('memo.txt'))
})

test('읽는 사이 지워진 전송 파일은 건너뛴다', async () => {
  const { drive } = fake({ YomenaiSync: { 'backup.json': [ev('1')], 'sync-x.json': [] } }, ['sync-x.json'])
  assert.deepEqual(ids((await pull(drive)).yomenai), ['1'])
})

test('백업이 없는 앱은 빈 기록과 가른다', async () => {
  const { drive } = fake({ YomenaiSync: { 'settings.json': {} }, YomikaeSync: { 'yomikae-a.json': yomikae([]) } })
  assert.deepEqual(await pull(drive), { yomenai: null, yomikae: [] })
})

test('모르는 모양의 백업은 빈 기록으로 넘기지 않는다', async () => {
  await assert.rejects(pull(fake({ YomenaiSync: { 'backup.json': '{' } }).drive), /요메나이/)
  await assert.rejects(pull(fake({ YomikaeSync: { 'yomikae-a.json': yomikae([], { version: 2 }) } }).drive), /yomikae/)
})

test('쓰는 줄과 칸만 남기고, 담은 숙어와 다시 푼 표시는 지킨다', async () => {
  const { drive } = fake({
    YomenaiSync: { 'backup.json': [ev('1'), ev('2', { cardType: 'meaning' }), ev('3', { type: 'star', correct: undefined }), ev('4', { type: 'meaningVote' }), { id: 5 }, null] },
    YomikaeSync: { 'yomikae-a.json': yomikae([ev('k1', { source: 'retry' }), ev('k2', { source: 'practice' }), ev('k3', { cardType: 'tail' })]) },
  })
  const got = await pull(drive)
  assert.deepEqual(got.yomenai?.map((r) => r.type), ['review', 'star'])
  assert.ok(!('answer' in got.yomenai![0]))
  assert.deepEqual(toAnswers(got.yomikae!).map((a) => a.id), ['k2'])
})

test('한쪽에서 지운 기록은 합쳐도 지운 것이다', () => {
  const row = (deletedAt: number | null) => ({ id: '1', at: 1, idiomId: 'a', correct: true, userId: 'local', type: 'review', cardType: 'reading', deletedAt })
  assert.equal(mergeRows([row(null)], [row(5)])[0].deletedAt, 5)
  assert.equal(mergeRows([row(5)], [row(null)])[0].deletedAt, 5)
})
