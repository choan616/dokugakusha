// Google Drive 에서 두 앱의 백업을 읽기만 하는 최소 클라이언트 — yomikae 의 sync/drive.ts 를 줄여 옮겼다.
// 범위는 drive.file 이다. 세 앱이 같은 클라이언트 ID 를 써서 두 앱이 만든 파일이 여기서도 보인다
import type { DriveFile, DriveReader } from './remote.ts'

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '') ?? ''
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const API = 'https://www.googleapis.com/drive/v3/files'

interface TokenResponse {
  access_token: string
  expires_in: number
  error?: string
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(cfg: {
        client_id: string
        scope: string
        callback: (r: TokenResponse) => void
        error_callback: (e: { type: string }) => void
      }): { requestAccessToken(opts: { prompt: string }): void }
    }
  }
}
const gis = () => (window as Window & { google?: Gis }).google

/** 빌드에 클라이언트 ID 가 없으면 화면이 Drive 를 내지 않는다 */
export const driveReady = CLIENT_ID !== ''

let loading: Promise<void> | null = null
/** 로그인 창은 누른 자리에서 바로 열어야 막히지 않는다. 단추가 보일 때 미리 받아 둔다 */
export function prepareDrive(): Promise<void> {
  if (gis()) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve()
    s.onerror = () => {
      loading = null
      s.remove()
      reject(new Error('Google에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'))
    }
    document.head.append(s)
  })
  return loading
}

let token: { value: string; until: number } | null = null
/** 토큰은 메모리에만 둔다. 앱을 다시 열면 다시 받는다 */
export async function signIn(): Promise<void> {
  if (token && Date.now() < token.until) return
  await prepareDrive()
  await new Promise<void>((resolve, reject) => {
    const refused = () => reject(new Error('로그인이 취소되었거나 실패했어요.'))
    gis()!
      .accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: (r) => {
          if (r.error) return refused()
          token = { value: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 }
          resolve()
        },
        error_callback: refused,
      })
      .requestAccessToken({ prompt: '' })
  })
}

async function call(url: string): Promise<Response> {
  const res = await fetch(url, { cache: 'no-store', headers: { Authorization: `Bearer ${token?.value}` } })
  if (res.status === 401) token = null
  if (!res.ok && res.status !== 404) throw new Error(`Google Drive가 응답하지 않아요 (${res.status}).`)
  return res
}
const query = async (q: string) =>
  ((await (await call(`${API}?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1000`)).json()) as { files?: DriveFile[] }).files ?? []

export const googleDrive: DriveReader = {
  async files(folder) {
    const folders = await query(`name='${folder}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)
    return (await Promise.all(folders.map((f) => query(`'${f.id}' in parents and trashed=false`)))).flat()
  },
  async read(id) {
    const res = await call(`${API}/${id}?alt=media`)
    return res.ok ? res.text() : null
  },
}
