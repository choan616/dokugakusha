// 읽기 연습 기록의 저장소
import { answer, type Answers } from './practice.ts'
import { createStore } from './store.ts'

const store = createStore<Answers>('yomikae:practice:v1', {})

export const saveAnswer = (key: string, knew: boolean) => store.update((r) => answer(r, key, knew, Date.now()))
export const updateAnswers = store.update
export const useAnswers = store.use
export const useAnswersSaved = store.useSaved
