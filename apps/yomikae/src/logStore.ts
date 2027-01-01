// 답 기록과 진단 결과의 저장소
import { createStore } from './store.ts'
import type { Answer, LevelScore, Log } from './quiz.ts'

/** 마지막 진단. 한 번도 안 했으면 null */
export interface Diagnosis {
  at: number
  scores: readonly LevelScore[]
}

const log = createStore<Log>('yomikae:log:v1', [])
const diagnosis = createStore<Diagnosis | null>('yomikae:diagnosis:v1', null)

export const saveAnswer = (x: Omit<Answer, 'at'>) => log.update((l) => [...l, { ...x, at: Date.now() }])
export const updateLog = log.update
export const useLog = log.use
export const useLogSaved = log.useSaved

export const saveDiagnosis = (scores: readonly LevelScore[]) => diagnosis.update(() => ({ at: Date.now(), scores }))
export const updateDiagnosis = diagnosis.update
export const useDiagnosis = diagnosis.use
