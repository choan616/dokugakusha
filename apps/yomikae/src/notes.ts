// 내 노트 — 담은 한자와 한 줄 메모의 규칙. 저장은 notesStore.ts 가 한다
export interface Note {
  /** 노트에 있는가. 빼도 기록은 남겨 「지금까지 담은 수」가 줄지 않고, 다시 담으면 메모가 돌아온다 */
  on: boolean
  memo: string
  /** 마지막으로 담은 때 — 목록의 순서 */
  addedAt: number
  /** 마지막으로 바꾼 때 — 두 기기의 노트를 합칠 때 새것을 고른다 */
  updatedAt: number
}

export type Notes = Readonly<Record<string, Note>>

export const MEMO_MAX = 200

export function toggleNote(notes: Notes, kanji: string, now: number): Notes {
  const prev = notes[kanji]
  const on = !prev?.on
  return { ...notes, [kanji]: { on, memo: prev?.memo ?? '', addedAt: on ? now : prev.addedAt, updatedAt: now } }
}

export function setMemo(notes: Notes, kanji: string, memo: string, now: number): Notes {
  const prev = notes[kanji]
  return prev ? { ...notes, [kanji]: { ...prev, memo: memo.slice(0, MEMO_MAX), updatedAt: now } } : notes
}

/** 지금 노트에 있는 한자. 최근에 담은 것이 먼저다 */
export const listNotes = (notes: Notes): { kanji: string; note: Note }[] =>
  Object.entries(notes)
    .filter(([, n]) => n.on)
    .map(([kanji, note]) => ({ kanji, note }))
    .sort((a, b) => b.note.addedAt - a.note.addedAt)

/** 한자마다 나중에 바꾼 쪽을 남긴다 */
export function mergeNotes(mine: Notes, theirs: Notes): Notes {
  const out: Record<string, Note> = { ...mine }
  for (const [kanji, n] of Object.entries(theirs)) {
    if (!out[kanji] || out[kanji].updatedAt < n.updatedAt) out[kanji] = n
  }
  return out
}
