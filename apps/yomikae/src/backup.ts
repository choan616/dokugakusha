// 단어장과 뜻 판정과 답 기록을 담은 백업 파일의 모양과, 되읽을 때의 검사
import { LIST_MAX, MEMO_MAX, type Note, type Notes } from './notes.ts'
import { USER_ID, type Log, type ReviewEvent } from './events.ts'
import { LEVELS, LEVEL_RULE, type Diagnosis } from './quiz.ts'
import type { Vote, Votes } from './review.ts'

const APP = 'yomikae'
const VERSION = 1

export interface Backup {
  notes: Notes
  votes: Votes
  events: Log
  diagnosis: Diagnosis | null
}

export const backupFilename = (d: Date) =>
  `yomikae-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`

export const toBackup = (b: Backup): string => JSON.stringify({ app: APP, version: VERSION, ...b }, null, 1)

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

const isWordKey = (k: string) => /^\d+:/.test(k)

function readNote(x: unknown): Note | null {
  if (!isRecord(x)) return null
  const { on, memo, addedAt, updatedAt, list } = x
  if (typeof on !== 'boolean' || typeof memo !== 'string' || !Number.isFinite(addedAt) || !Number.isFinite(updatedAt)) return null
  return { on, memo: memo.slice(0, MEMO_MAX), addedAt: addedAt as number, updatedAt: updatedAt as number, ...(typeof list === 'string' && list !== '' ? { list: list.slice(0, LIST_MAX) } : {}) }
}

function readVote(x: unknown): Vote | null {
  if (!isRecord(x) || typeof x.draft !== 'string') return null
  const at = Number.isFinite(x.at) ? { at: x.at as number } : {}
  if (x.verdict === 'ok' || x.verdict === 'unsure') return { verdict: x.verdict, draft: x.draft, ...at }
  return x.verdict === 'fix' && typeof x.fix === 'string' && x.fix !== '' ? { verdict: 'fix', draft: x.draft, fix: x.fix, ...at } : null
}

function readEvent(x: unknown): ReviewEvent | null {
  if (!isRecord(x) || typeof x.id !== 'string' || typeof x.deviceId !== 'string' || !Number.isFinite(x.at)) return null
  if (typeof x.idiomId !== 'string' || !isWordKey(x.idiomId) || typeof x.answer !== 'string' || typeof x.expected !== 'string') return null
  if (typeof x.correct !== 'boolean' || !Number.isFinite(x.elapsedMs)) return null
  if (x.cardType !== 'reading' && x.cardType !== 'tail' && x.cardType !== 'sound') return null
  if (x.source !== 'diagnosis' && x.source !== 'practice' && x.source !== 'retry') return null
  return {
    id: x.id, userId: USER_ID, deviceId: x.deviceId, at: x.at as number, type: 'review', idiomId: x.idiomId, cardType: x.cardType,
    mistakeType: null, deletedAt: null, grade: x.correct ? 3 : 1, answer: x.answer.slice(0, 20), expected: x.expected.slice(0, 20),
    correct: x.correct, elapsedMs: x.elapsedMs as number, source: x.source,
  }
}

function readDiagnosis(x: unknown): Diagnosis | null {
  if (!isRecord(x) || x.rule !== LEVEL_RULE || !Number.isFinite(x.at) || !Array.isArray(x.scores)) return null
  const scores = x.scores.flatMap((s: unknown) => {
    const level = isRecord(s) && LEVELS.find((l) => l === s.level)
    return isRecord(s) && level && Number.isInteger(s.seen) && Number.isInteger(s.correct) ? [{ level, seen: s.seen as number, correct: s.correct as number }] : []
  })
  return scores.length > 0 ? { rule: LEVEL_RULE, at: x.at as number, scores } : null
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
    notes: readAll(x.notes, readNote, (k) => isWordKey(k) || /^[\u3400-\u9fff]$/.test(k)),
    votes: readAll(x.votes, readVote, isWordKey),
    // 진단과 연습이 생기기 전의 파일에는 없다
    events: (Array.isArray(x.events) ? x.events : []).flatMap((v: unknown) => readEvent(v) ?? []),
    diagnosis: readDiagnosis(x.diagnosis),
  }
}
