// Google Drive 에 파일을 읽고 쓰는 최소 클라이언트 — 요메나이의 sync/googleDrive.ts 를 줄여 옮겼다.
// 범위는 drive.file 이라 이 앱이 만든 파일만 볼 수 있다
import type { DriveClient, DriveFile } from './sync.ts'

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '') ?? ''
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER = 'YomikaeSync'
const API = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'

interface TokenResponse {
  access_token: string
  expires_in: number
  error?: string
}
interface TokenClient {
  requestAccessToken(opts: { prompt: string }): void
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(cfg: {
        client_id: string
        scope: string
        callback: (r: TokenResponse) => void
        error_callback: (e: { type: string }) => void
      }): TokenClient
    }
  }
}
const gis = () => (window as Window & { google?: Gis }).google

/** 빌드에 클라이언트 ID 가 없으면 화면이 Drive 백업을 내지 않는다 */
export const driveReady = CLIENT_ID !== ''

let loading: Promise<void> | null = null
/** 로그인 창은 누른 자리에서 바로 열어야 막히지 않는다. 설정 화면에 들어올 때 미리 받아 둔다 */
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

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, cache: 'no-store', headers: { ...init.headers, Authorization: `Bearer ${token?.value}` } })
  if (res.status === 401) token = null
  if (!res.ok) throw new Error(`Google Drive가 응답하지 않아요 (${res.status}).`)
  return res
}
const json = { 'Content-Type': 'application/json' }
const query = async (q: string) => ((await (await call(`${API}?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=100`)).json()) as { files: DriveFile[] }).files

const FOLDER_TYPE = 'application/vnd.google-apps.folder'
let folder: string | null = null
async function folderId(): Promise<string> {
  folder ??=
    (await query(`name='${FOLDER}' and mimeType='${FOLDER_TYPE}' and trashed=false`))[0]?.id ??
    ((await (await call(API, { method: 'POST', headers: json, body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_TYPE }) })).json()) as DriveFile).id
  return folder
}

export const googleDrive: DriveClient = {
  list: async () => query(`'${await folderId()}' in parents and trashed=false`),
  read: async (id) => (await call(`${API}/${id}?alt=media`)).text(),
  async write(name, content, id) {
    if (id) {
      await call(`${UPLOAD}/${id}?uploadType=media`, { method: 'PATCH', headers: json, body: content })
      return
    }
    const form = new FormData()
    form.append('metadata', new Blob([JSON.stringify({ name, parents: [await folderId()] })], { type: 'application/json' }))
    form.append('file', new Blob([content], { type: 'application/json' }))
    await call(`${UPLOAD}?uploadType=multipart`, { method: 'POST', body: form })
  },
}
