// 백업을 한 번에 하나만 돌리고, 화면을 떠나도 진행과 결과를 쥐고 있는다
import { useSyncExternalStore } from 'react'
import { deviceId } from '../logStore.ts'
import { absorb, collect } from '../records.ts'
import { createStore } from '../store.ts'
import { googleDrive, signIn } from './drive.ts'
import { syncNow } from './sync.ts'

export interface SyncState {
  running: boolean
  message: string | null
  failed: boolean
}
let state: SyncState = { running: false, message: null, failed: false }
const listeners = new Set<() => void>()
const set = (next: SyncState) => {
  state = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useSync = () => useSyncExternalStore(subscribe, () => state)

const last = createStore<number | null>('yomikae:backup:v1', null)
export const useLastBackup = last.use

export async function backUp() {
  if (state.running) return
  set({ running: true, message: null, failed: false })
  try {
    await signIn()
    // 시작한 때를 적는다. 올리는 동안 푼 답을 올린 것으로 세지 않는다
    const startedAt = Date.now()
    const { total, received } = await syncNow(googleDrive, deviceId(), { collect, absorb })
    last.update(() => startedAt)
    set({ running: false, failed: false, message: `답 기록 ${total}개를 백업했어요.${received > 0 ? ` 그중 ${received}개는 Drive에서 받았어요.` : ''}` })
  } catch (e) {
    set({ running: false, failed: true, message: e instanceof TypeError ? '연결이 끊겨 백업하지 못했어요.' : (e as Error).message })
  }
}
