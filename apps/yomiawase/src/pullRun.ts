// Drive 가져오기를 한 번에 하나만 돌리고, 화면을 떠나도 진행과 결과를 쥐고 있는다
import { useSyncExternalStore } from 'react'
import { googleDrive, signIn } from './drive.ts'
import { toAnswers } from './readLog.ts'
import { pull, type Pulled } from './remote.ts'
import { writeSaved } from './saved.ts'
import { load } from './store.ts'

export interface PullState {
  running: boolean
  failed: boolean
  message: string | null
}
let state: PullState = { running: false, failed: false, message: null }
const listeners = new Set<() => void>()
const set = (next: PullState) => {
  state = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const usePull = () => useSyncExternalStore(subscribe, () => state)

function report({ yomenai, yomikae }: Pulled): string {
  const count = (rows: Pulled['yomenai']) => toAnswers(rows ?? []).length.toLocaleString('ko')
  const got = [yomenai && `요메나이 답 ${count(yomenai)}개`, yomikae && `yomikae 답 ${count(yomikae)}개`].filter(Boolean)
  const missing = [!yomenai && '요메나이', !yomikae && 'yomikae'].filter(Boolean)
  return [
    got.length > 0 && `${got.join(', ')}를 가져왔어요.`,
    missing.length > 0 && `${missing.join('와 ')}의 백업은 Drive에 없어요. 문제를 푼 앱의 설정에서 Google Drive로 동기화한 뒤 다시 가져와 주세요.`,
  ]
    .filter(Boolean)
    .join(' ')
}

export async function pullNow() {
  if (state.running) return
  set({ running: true, failed: false, message: null })
  try {
    await signIn()
    const pulled = await pull(googleDrive)
    if (pulled.yomenai || pulled.yomikae) {
      await writeSaved({ ...pulled, at: Date.now() })
      await load()
    }
    set({ running: false, failed: false, message: report(pulled) })
  } catch (e) {
    set({ running: false, failed: true, message: e instanceof TypeError ? '연결이 끊겨 가져오지 못했어요.' : e instanceof Error ? e.message : '가져온 기록을 이 기기에 남기지 못했어요.' })
  }
}
