// 노트와 뜻 판정과 답 기록을 담은 백업 파일의 모양과, 되읽을 때의 검사
import { MEMO_MAX, type Note, type Notes } from './notes.ts'
import type { Diagnosis } from './logStore.ts'
import { LEVELS, type Answer, type Log } from './quiz.ts'
import type { Vote, Votes } from './review.ts'

const APP = 'yomikae'
const VERSION = 1

export interface Backup {
  notes: Notes
  votes: Votes
  log: Log
  diagnosis: Diagnosis | null
}

export const backupFilename = (d: Date) =>
  `yomikae-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`

export const toBackup = (b: Backup): string => JSON.stringify({ app: APP, version: VERSION, ...b }, null, 1)

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

const isWordKey = (k: string) => /^\d+:/.test(k)

function readNote(x: unknown): Note | null {
  if (!isRecord(x)) return null
  const { on, memo, addedAt, updatedAt } = x
  if (typeof on !== 'boolean' || typeof memo !== 'string' || !Number.isFinite(addedAt) || !Number.isFinite(updatedAt)) return null
  return { on, memo: memo.slice(0, MEMO_MAX), addedAt: addedAt as number, updatedAt: updatedAt as number }
}

function readVote(x: unknown): Vote | null {
  if (!isRecord(x) || typeof x.draft !== 'string') return null
  if (x.verdict === 'ok' || x.verdict === 'unsure') return { verdict: x.verdict, draft: x.draft }
  return x.verdict === 'fix' && typeof x.fix === 'string' && x.fix !== '' ? { verdict: 'fix', draft: x.draft, fix: x.fix } : null
}

function readAnswer(x: unknown): Answer | null {
  if (!isRecord(x) || typeof x.k !== 'string' || !isWordKey(x.k) || typeof x.a !== 'string') return null
  if (typeof x.ok !== 'boolean' || !Number.isFinite(x.at) || (x.by !== 'd' && x.by !== 'p' && x.by !== 'r')) return null
  return { k: x.k, a: x.a.slice(0, 20), ok: x.ok, at: x.at as number, by: x.by }
}

function readDiagnosis(x: unknown): Diagnosis | null {
  if (!isRecord(x) || !Number.isFinite(x.at) || !Array.isArray(x.scores)) return null
  const scores = x.scores.flatMap((s: unknown) => {
    const level = isRecord(s) && LEVELS.find((l) => l === s.level)
    return isRecord(s) && level && Number.isInteger(s.seen) && Number.isInteger(s.correct) ? [{ level, seen: s.seen as number, correct: s.correct as number }] : []
  })
  return scores.length > 0 ? { at: x.at as number, scores } : null
}

function readAll<T>(x: unknown, read: (v: unknown) => T | null, okKey: (k: string) => boolean): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [k, v] of Object.entries(isRecord(x) ? x : {})) {
    const r = okKey(k) ? read(v) : null
    if (r) out[k] = r
  }
  return out
}

/** 이 앱의 백업이 아니면 null. 읽을 수 없는 항목은 건너뛴다 */
export function fromBackup(text: string): Backup | null {
  let x: unknown
  try {
    x = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
  if (!isRecord(x) || x.app !== APP || x.version !== VERSION) return null
  return {
    notes: readAll(x.notes, readNote, (k) => /^[\u3400-\u9fff]$/.test(k)),
    votes: readAll(x.votes, readVote, isWordKey),
    // 진단과 연습이 생기기 전의 파일에는 없다
    log: (Array.isArray(x.log) ? x.log : []).flatMap((v: unknown) => readAnswer(v) ?? []),
    diagnosis: readDiagnosis(x.diagnosis),
  }
}
