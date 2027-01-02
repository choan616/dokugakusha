// Drive 백업의 순서 — 모두 읽어 합친 다음 이 기기의 파일만 쓴다
import { fromBackup, toBackup, type Backup } from '../backup.ts'

export interface DriveFile {
  id: string
  name: string
}

/** 실제 구현은 drive.ts 에 있다. 테스트는 이 모양만 흉내 낸다 */
export interface DriveClient {
  list(): Promise<DriveFile[]>
  read(id: string): Promise<string>
  /** id 가 없으면 새로 만든다 */
  write(name: string, content: string, id?: string): Promise<void>
}

const PREFIX = 'yomikae-'
export const fileOf = (deviceId: string) => `${PREFIX}${deviceId}.json`

export interface Local {
  collect(): Backup
  absorb(b: Backup): Promise<{ notes: number; votes: number; events: number }>
}

export interface SyncResult {
  /** 백업에 담긴 답 */
  total: number
  /** Drive 에서 새로 받은 답 */
  received: number
}

/**
 * 기기마다 제 파일만 쓰므로 두 기기가 함께 올려도 서로 덮지 않는다. 파일마다 합친 전부가 들어 있어 하나만 남아도 되살릴 수 있다.
 * 쓰기 전에 제 파일도 읽는다 — 브라우저가 이 기기의 기록을 지운 뒤라면, 읽지 않고 쓰는 순간 백업까지 지워진다
 */
export async function syncNow(drive: DriveClient, deviceId: string, local: Local): Promise<SyncResult> {
  const files = (await drive.list()).filter((f) => f.name.startsWith(PREFIX) && f.name.endsWith('.json'))
  const mine = files.find((f) => f.name === fileOf(deviceId))
  let received = 0
  for (const f of files) {
    const b = fromBackup(await drive.read(f.id))
    if (b) received += (await local.absorb(b)).events
    else if (f === mine) throw new Error('Drive의 백업을 읽을 수 없어 덮어쓰지 않았어요. 앱을 새 버전으로 바꾸고 다시 시도해 주세요.')
  }
  const all = local.collect()
  await drive.write(fileOf(deviceId), toBackup(all), mine?.id)
  return { total: all.events.length, received }
}
