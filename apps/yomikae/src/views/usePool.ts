// 연습에 낼 말 — 읽기가 갈리는 한자의 말과 단어장의 말
import { useMemo } from 'react'
import type { Dict } from '../dict/types.ts'
import { savedWords } from '../notes.ts'
import { useNotes } from '../notesStore.ts'
import { makePool } from '../schedule.ts'

export function usePool(dict: Dict) {
  const notes = useNotes()
  return useMemo(() => makePool(dict, new Set(savedWords(notes, dict.cards).map((x) => x.word.key))), [dict, notes])
}
