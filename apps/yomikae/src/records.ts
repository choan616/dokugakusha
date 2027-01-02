// 이 기기의 기록 전부를 한 덩어리로 모으고, 다른 덩어리를 합쳐 넣는다 — 파일과 Drive 백업이 함께 쓴다
import type { Backup } from './backup.ts'
import { getDiagnosis, getLog, importEvents, updateDiagnosis } from './logStore.ts'
import { mergeNotes } from './notes.ts'
import { getNotes, updateNotes } from './notesStore.ts'
import { getVotes, mergeVotes } from './votes.ts'

export const collect = (): Backup => ({ notes: getNotes(), votes: getVotes(), events: getLog(), diagnosis: getDiagnosis() })

/** 덮지 않고 합친다. 말·판정·진단은 나중 것이 남고, 답 기록은 없는 것만 더한다 */
export async function absorb(b: Backup): Promise<{ notes: number; votes: number; events: number }> {
  const before = getNotes()
  updateNotes((mine) => mergeNotes(mine, b.notes))
  const after = getNotes()
  const votes = mergeVotes(b.votes)
  const events = await importEvents(b.events)
  updateDiagnosis((mine) => ((mine?.at ?? 0) >= (b.diagnosis?.at ?? 0) ? mine : b.diagnosis))
  return { notes: Object.keys(after).filter((k) => after[k] !== before[k] && after[k].updatedAt !== before[k]?.updatedAt).length, votes, events }
}
