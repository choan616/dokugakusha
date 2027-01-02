// 두 앱이 Drive 에 올린 백업에서 답 기록만 골라낸다. 파일의 이름과 모양은 두 앱의 sync.ts 를 따른다
import type { Row } from './readLog.ts'

export interface DriveFile {
  id: string
  name: string
}
/** 실제 구현은 drive.ts 에 있다. 테스트는 이 모양만 흉내 낸다 */
export interface DriveReader {
  /** 그 이름의 폴더에 든 파일. 폴더가 없으면 비어 있다 */
  files(folder: string): Promise<DriveFile[]>
  /** 그사이 지워졌으면 null */
  read(id: string): Promise<string | null>
}

export type AppName = 'yomenai' | 'yomikae'
/** null 이면 그 앱의 백업이 Drive 에 없다 */
export type Pulled = Record<AppName, Row[] | null>

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** 상태를 세는 데 쓰는 줄만, 쓰는 칸만 남긴다 */
function readRow(x: unknown): Row | null {
  if (!isRecord(x) || typeof x.id !== 'string' || typeof x.at !== 'number' || typeof x.idiomId !== 'string' || typeof x.userId !== 'string') return null
  if (x.type !== 'star' && (x.type !== 'review' || x.cardType !== 'reading' || typeof x.correct !== 'boolean')) return null
  return {
    id: x.id, at: x.at, idiomId: x.idiomId, correct: x.correct === true, userId: x.userId, type: x.type, cardType: 'reading',
    deletedAt: typeof x.deletedAt === 'number' ? x.deletedAt : null,
    ...(typeof x.source === 'string' ? { source: x.source } : {}),
  }
}

/** 같은 기록은 한 번만 남긴다. 한쪽에서 지운 것은 지운 것이다 */
export function mergeRows(...lists: readonly (readonly Row[])[]): Row[] {
  const out = new Map<string, Row>()
  for (const r of lists.flat()) {
    const had = out.get(r.id)
    if (!had || (had.deletedAt === null && r.deletedAt !== null)) out.set(r.id, r)
  }
  return [...out.values()]
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** 요메나이는 기록의 배열을, yomikae 는 { app, version, events } 를 쓴다 */
const APPS: Record<AppName, { folder: string; label: string; transport: RegExp | null; backup: RegExp; events: (x: unknown) => unknown }> = {
  yomenai: {
    folder: 'YomenaiSync',
    label: '요메나이',
    transport: /^(sync|reviews)-(?!archive\.json$).*\.json$/,
    backup: /^(backup|reviews-archive)\.json$/,
    events: (x) => x,
  },
  yomikae: {
    folder: 'YomikaeSync',
    label: 'yomikae',
    transport: null,
    backup: /^yomikae-.*\.json$/,
    events: (x) => (isRecord(x) && x.app === 'yomikae' && x.version === 1 ? x.events : null),
  },
}

async function pullApp(drive: DriveReader, name: AppName): Promise<Row[] | null> {
  const app = APPS[name]
  const files = await drive.files(app.folder)
  const readAll = async (pattern: RegExp | null) => {
    const lists: Row[][] = []
    for (const f of files.filter((x) => pattern?.test(x.name))) {
      const text = await drive.read(f.id)
      if (text === null) continue
      const events = app.events(parse(text))
      // 모르는 모양을 빈 기록으로 넘기면 있던 기록이 사라진 것처럼 보인다
      if (!Array.isArray(events)) throw new Error(`${app.label}의 백업을 읽을 수 없어요.`)
      lists.push(events.flatMap((e) => readRow(e) ?? []))
    }
    return lists
  }
  // 전송 파일은 백업에 접힌 뒤 지워진다. 먼저 읽어야 그사이 접혀도 백업에서 만난다
  const lists = [...(await readAll(app.transport)), ...(await readAll(app.backup))]
  return lists.length > 0 ? mergeRows(...lists) : null
}

export async function pull(drive: DriveReader): Promise<Pulled> {
  const [yomenai, yomikae] = await Promise.all([pullApp(drive, 'yomenai'), pullApp(drive, 'yomikae')])
  return { yomenai, yomikae }
}
