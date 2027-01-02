// 단어장의 저장소와, 지금 담는 책
import { DEFAULT_LIST, renameList, setList, setMemo, toggleNote, type Notes } from './notes.ts'
import { createStore } from './store.ts'

const store = createStore<Notes>('yomikae:notes:v1', {})
/** 담을 때마다 묻지 않도록 마지막에 고른 책을 기억한다. 기기마다 달라도 된다 */
const current = createStore<string>('yomikae:list:v1', DEFAULT_LIST)

export const useCurrentList = current.use
export const setCurrentList = (list: string) => current.update(() => list)

export const toggle = (key: string, list: string) => {
  store.update((n) => toggleNote(n, key, Date.now(), list))
  // 공간이 모자랄 때 브라우저가 지우지 않게 부탁한다. 거절해도 저장은 된다
  void navigator.storage?.persist?.()
}
export const writeMemo = (key: string, memo: string) => store.update((n) => setMemo(n, key, memo, Date.now()))
export const moveTo = (key: string, list: string) => store.update((n) => setList(n, key, list, Date.now()))
export const rename = (from: string, to: string) => {
  store.update((n) => renameList(n, from, to, Date.now()))
  current.update((c) => (c === from ? to : c))
}
export const updateNotes = store.update
export const getNotes = store.get
export const useNotes = store.use
export const useNotesSaved = store.useSaved
