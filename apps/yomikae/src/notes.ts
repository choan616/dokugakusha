// 단어장 — 담은 말과 한 줄 메모, 책 묶음의 규칙. 저장은 notesStore.ts 가 한다
import type { KanjiCard, Word } from './dict/types.ts'

export interface Note {
  /** 단어장에 있는가. 빼도 기록은 남겨 「지금까지 담은 수」가 줄지 않고, 다시 담으면 메모가 돌아온다 */
  on: boolean
  memo: string
  /** 마지막으로 담은 때 — 목록의 순서 */
  addedAt: number
  /** 마지막으로 바꾼 때 — 두 기기의 단어장을 합칠 때 새것을 고른다 */
  updatedAt: number
  /** 책 이름. 없으면 기본 묶음이다 */
  list?: string
}

/** 열쇠는 단어 key 다. 한자 한 글자면 한자째 담던 때의 것이고, 그 한자의 모든 말을 담은 것으로 본다 */
export type Notes = Readonly<Record<string, Note>>

export const MEMO_MAX = 200
export const LIST_MAX = 40
export const DEFAULT_LIST = '기본'

export const listOf = (note: Note) => note.list ?? DEFAULT_LIST
const listField = (list: string) => {
  const name = list.trim().slice(0, LIST_MAX)
  return name === '' || name === DEFAULT_LIST ? {} : { list: name }
}

export function toggleNote(notes: Notes, key: string, now: number, list = DEFAULT_LIST): Notes {
  const prev = notes[key]
  if (prev?.on) return { ...notes, [key]: { ...prev, on: false, updatedAt: now } }
  return { ...notes, [key]: { on: true, memo: prev?.memo ?? '', addedAt: now, updatedAt: now, ...listField(list) } }
}

export function setMemo(notes: Notes, key: string, memo: string, now: number): Notes {
  const prev = notes[key]
  return prev ? { ...notes, [key]: { ...prev, memo: memo.slice(0, MEMO_MAX), updatedAt: now } } : notes
}

const moved = (n: Note, list: string, now: number): Note => ({ on: n.on, memo: n.memo, addedAt: n.addedAt, updatedAt: now, ...listField(list) })

export const setList = (notes: Notes, key: string, list: string, now: number): Notes =>
  notes[key] ? { ...notes, [key]: moved(notes[key], list, now) } : notes

/** 책 이름을 바꾼다. 이미 있는 이름이면 그 책에 합쳐진다 */
export const renameList = (notes: Notes, from: string, to: string, now: number): Notes =>
  Object.fromEntries(Object.entries(notes).map(([k, n]) => [k, listOf(n) === from ? moved(n, to, now) : n]))

/** 지금 단어장에 있는 것. 최근에 담은 것이 먼저다 */
export const listNotes = (notes: Notes): { key: string; note: Note }[] =>
  Object.entries(notes)
    .filter(([, n]) => n.on)
    .map(([key, note]) => ({ key, note }))
    .sort((a, b) => b.note.addedAt - a.note.addedAt)

/** 쓰고 있는 책. 최근에 담은 책이 먼저다 */
export const listNames = (notes: Notes): string[] => [...new Set(listNotes(notes).map((x) => listOf(x.note)))]

/** 이 말을 담은 열쇠. 담지 않았으면 null */
export const savedAs = (notes: Notes, word: Word): string | null =>
  [word.key, word.headword[0]].find((k) => notes[k]?.on) ?? null

/** 단어장의 말. 책을 주면 그 책의 것만 낸다 */
export function savedWords(notes: Notes, cards: readonly KanjiCard[], list?: string): { card: KanjiCard; word: Word; note: Note }[] {
  return cards
    .flatMap((card) => card.words.map((word) => ({ card, word, key: savedAs(notes, word) })))
    .flatMap(({ key, ...x }) => (key === null ? [] : [{ ...x, note: notes[key] }]))
    .filter((x) => list === undefined || listOf(x.note) === list)
    .sort((a, b) => b.note.addedAt - a.note.addedAt)
}

/** 말마다 나중에 바꾼 쪽을 남긴다 */
export function mergeNotes(mine: Notes, theirs: Notes): Notes {
  const out: Record<string, Note> = { ...mine }
  for (const [key, n] of Object.entries(theirs)) {
    if (!out[key] || out[key].updatedAt < n.updatedAt) out[key] = n
  }
  return out
}
