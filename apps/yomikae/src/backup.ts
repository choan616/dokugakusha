// 노트와 뜻 판정과 연습 기록을 담은 백업 파일의 모양과, 되읽을 때의 검사
import { MEMO_MAX, type Note, type Notes } from './notes.ts'
import type { Answer, Answers } from './practice.ts'
import type { Vote, Votes } from './review.ts'

const APP = 'yomikae'
const VERSION = 1

export interface Backup {
  notes: Notes
  votes: Votes
  answers: Answers
}

export const backupFilename = (d: Date) =>
  `yomikae-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`

export const toBackup = (b: Backup): string => JSON.stringify({ app: APP, version: VERSION, ...b }, null, 1)

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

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
  if (!isRecord(x) || typeof x.missed !== 'boolean' || !Number.isFinite(x.at)) return null
  return { missed: x.missed, at: x.at as number }
}

function readAll<T>(x: unknown, read: (v: unknown) => T | null, okKey: (k: string) => boolean): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [k, v] of Object.entries(isRecord(x) ? x : {})) {
    const r = okKey(k) ? read(v) : null
    if (r) out[k] = r
  }
  return out
}

const isWordKey = (k: string) => /^\d+:/.test(k)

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
    // 연습이 생기기 전의 파일에는 없다
    answers: readAll(x.answers, readAnswer, isWordKey),
  }
}
