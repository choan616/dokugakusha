// 학습 기록과 진단 결과의 저장소 — 기록은 켤 때 모두 읽어 메모리에 두고, 새 답은 덧붙이기만 한다
import { useSyncExternalStore } from 'react'
import { db } from './db.ts'
import { USER_ID, mergeLog, newEventId, type Log, type ReviewEvent } from './events.ts'
import { LEVEL_RULE, type Diagnosis, type LevelScore } from './quiz.ts'
import { createStore } from './store.ts'

let log: Log = []
let saved = true
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const failed = () => {
  saved = false
  notify()
}

/** 읽지 못하면 이번에 푼 것만 메모리에 남는다. 화면이 저장되지 않는다고 알린다 */
export async function loadLog(): Promise<void> {
  try {
    const rows = await db.events.where('[userId+at]').between([USER_ID, -Infinity], [USER_ID, Infinity]).toArray()
    log = mergeLog(log, rows.filter((e) => e.deletedAt === null))
    notify()
  } catch {
    failed()
  }
}
// 다른 탭에서 푼 것을 돌아올 때 받는다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void loadLog()
})

const DEVICE_KEY = 'yomikae:deviceId'
let device: string | null = null
export function deviceId(): string {
  try {
    device ??= localStorage.getItem(DEVICE_KEY) ?? crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, device)
  } catch {
    device ??= crypto.randomUUID()
  }
  return device
}

export function saveAnswer(x: Pick<ReviewEvent, 'idiomId' | 'cardType' | 'answer' | 'expected' | 'correct' | 'elapsedMs' | 'source'>) {
  const at = Date.now()
  const event: ReviewEvent = {
    ...x, id: newEventId(at), at, userId: USER_ID, deviceId: deviceId(), type: 'review',
    mistakeType: null, deletedAt: null, grade: x.correct ? 3 : 1,
  }
  log = [...log, event]
  notify()
  db.events.add(event).catch(failed)
  if (log.length === 1) void navigator.storage?.persist?.()
}

/** 다른 기기의 기록을 합친다. 새로 들어온 수를 돌려준다 */
export async function importEvents(events: Log): Promise<number> {
  const before = log.length
  log = mergeLog(events, log)
  notify()
  await db.events.bulkPut([...events]).catch(failed)
  return log.length - before
}

export const getLog = () => log
export const useLog = () => useSyncExternalStore(subscribe, () => log)
export const useLogSaved = () => useSyncExternalStore(subscribe, () => saved)

/** 한 번도 안 했으면 null */
const diagnosis = createStore<Diagnosis | null>('yomikae:diagnosis:v2', null)
export const saveDiagnosis = (scores: readonly LevelScore[]) => diagnosis.update(() => ({ rule: LEVEL_RULE, at: Date.now(), scores }))
export const updateDiagnosis = diagnosis.update
export const getDiagnosis = diagnosis.get
export const useDiagnosis = diagnosis.use
