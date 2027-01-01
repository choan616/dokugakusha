// 내 노트의 저장소
import { setMemo, toggleNote, type Notes } from './notes.ts'
import { createStore } from './store.ts'

const store = createStore<Notes>('yomikae:notes:v1', {})

export const toggle = (kanji: string) => {
  store.update((n) => toggleNote(n, kanji, Date.now()))
  // 공간이 모자랄 때 브라우저가 지우지 않게 부탁한다. 거절해도 저장은 된다
  void navigator.storage?.persist?.()
}
export const writeMemo = (kanji: string, memo: string) => store.update((n) => setMemo(n, kanji, memo, Date.now()))
export const updateNotes = store.update
export const useNotes = store.use
export const useNotesSaved = store.useSaved
