// Drive 백업이 기록을 잃지 않는지, 가짜 Drive 로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toBackup, type Backup } from '../backup.ts'
import { answerEvent } from '../events.fixture.ts'
import { mergeLog } from '../events.ts'
import { fileOf, syncNow, type DriveClient, type Local } from './sync.ts'

const empty: Backup = { notes: {}, votes: {}, events: [], diagnosis: null }
const withEvents = (...at: number[]): Backup => ({ ...empty, events: at.map((t) => answerEvent('1:焦る', true, t)) })

function fakeDrive(files: Record<string, string> = {}) {
  const drive: DriveClient = {
    list: async () => Object.keys(files).map((name) => ({ id: name, name })),
    read: async (id) => files[id],
    write: async (name, content) => void (files[name] = content),
  }
  return { files, drive }
}
function device(start: Backup): Local & { now: Backup } {
  const d = {
    now: start,
    collect: () => d.now,
    absorb: async (b: Backup) => {
      const events = mergeLog(d.now.events, b.events)
      const added = events.length - d.now.events.length
      d.now = { ...d.now, events }
      return { notes: 0, votes: 0, events: added }
    },
  }
  return d
}

test('두 기기가 번갈아 맞추면 같은 기록을 갖고, 서로의 파일을 건드리지 않는다', async () => {
  const { files, drive } = fakeDrive()
  const phone = device(withEvents(1, 2))
  const pc = device(withEvents(3))
  assert.deepEqual(await syncNow(drive, 'phone', phone), { total: 2, received: 0 })
  const phoneFile = files[fileOf('phone')]
  assert.deepEqual(await syncNow(drive, 'pc', pc), { total: 3, received: 2 })
  assert.equal(files[fileOf('phone')], phoneFile)
  assert.deepEqual(await syncNow(drive, 'phone', phone), { total: 3, received: 1 })
  assert.deepEqual(phone.now, pc.now)
})

test('이 기기의 기록이 지워진 뒤에 맞추면 제 파일에서 되살린다', async () => {
  const { drive } = fakeDrive({ [fileOf('phone')]: toBackup(withEvents(1, 2, 3)) })
  const phone = device(empty)
  assert.deepEqual(await syncNow(drive, 'phone', phone), { total: 3, received: 3 })
})

test('제 파일을 읽을 수 없으면 덮어쓰지 않는다. 남의 파일은 건너뛴다', async () => {
  const mine = fakeDrive({ [fileOf('phone')]: '{"app":"yomikae","version":99}' })
  await assert.rejects(syncNow(mine.drive, 'phone', device(withEvents(1))))
  assert.match(mine.files[fileOf('phone')], /99/)
  const other = fakeDrive({ [fileOf('pc')]: '깨진 파일', 'memo.txt': '다른 것' })
  assert.deepEqual(await syncNow(other.drive, 'phone', device(withEvents(1))), { total: 1, received: 0 })
  assert.equal(other.files[fileOf('pc')], '깨진 파일')
})
