// 뜻 검수 판정의 규칙과 내보내기 형식 — 화면(src)과 반영 스크립트(tools/apply-review.ts)가 함께 쓴다
import type { KanjiCard, Word } from './dict/types.ts'

export type Verdict = 'ok' | 'unsure' | 'fix'

export interface Vote {
  verdict: Verdict
  /** 판정할 때 보고 있던 초안. 나중에 초안이 바뀌면 이 판정은 무효다 */
  draft: string
  /** 고친 뜻 (verdict 가 fix 일 때만) */
  fix?: string
  /** 판정한 때. 기기 사이에서 합칠 때 나중 것을 고른다. 백업이 생기기 전의 판정에는 없다 */
  at?: number
}

export type Votes = Readonly<Record<string, Vote>>

export const REVIEW_FILENAME = 'yomikae-review.tsv'
const HEADER = ['key', 'verdict', 'draft', 'fix']
/** 요메나이의 검수 파일과 같은 글자 — 맞음 o, 애매 ~, 고침 x */
const MARK: Record<Verdict, string> = { ok: 'o', unsure: '~', fix: 'x' }

/** 검수할 수 있는 단어 — 초안이 있고 아직 사전에 반영되지 않았다 */
export const isReviewable = (w: Word): w is Word & { ko: string } => w.ko !== null && !w.verified

/** 지금 초안에 대한 판정만 돌려준다 */
export function voteOf(w: Word, votes: Votes): Vote | null {
  const v = votes[w.key]
  return v && isReviewable(w) && v.draft === w.ko ? v : null
}

/** 화면에 낼 뜻. 이 기기에서 고친 뜻이 있으면 그것이 먼저다 */
export const koOf = (w: Word, votes: Votes): string | null => voteOf(w, votes)?.fix ?? w.ko

/** 고친 뜻을 판정으로 바꾼다. 비었으면 null, 초안과 같으면 맞음이다 */
export function fixVote(draft: string, input: string): Vote | null {
  const fix = input.replace(/\s+/g, ' ').trim()
  if (fix === '') return null
  return fix === draft ? { verdict: 'ok', draft } : { verdict: 'fix', draft, fix }
}

/** 검수 화면의 순서 — 초안을 쓴 쪽이 자신 없다고 표시한 한자가 먼저다 */
export function reviewOrder(cards: readonly KanjiCard[]): KanjiCard[] {
  const list = cards.filter((c) => c.words.some(isReviewable))
  const doubtful = (c: KanjiCard) => c.words.some((w) => w.doubt && isReviewable(w))
  return [...list.filter(doubtful), ...list.filter((c) => !doubtful(c))]
}

export function toTsv(cards: readonly KanjiCard[], votes: Votes): string {
  const rows = cards.flatMap((c) => c.words).flatMap((w) => {
    const v = voteOf(w, votes)
    return v ? [[w.key, MARK[v.verdict], v.draft, v.fix ?? '']] : []
  })
  return [HEADER, ...rows].map((r) => r.join('\t')).join('\n') + '\n'
}

export function parseTsv(tsv: string): { key: string; vote: Vote }[] {
  const lines = tsv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines[0]?.split('\t').slice(0, 2).join() !== 'key,verdict') throw new Error('검수 파일의 첫 줄이 key·verdict 로 시작하지 않는다')
  return lines.slice(1).map((line) => {
    const [key, mark, draft = '', fix = ''] = line.split('\t').map((x) => x.trim())
    const verdict = (Object.keys(MARK) as Verdict[]).find((v) => MARK[v] === mark)
    if (!verdict || (verdict === 'fix' && fix === '')) throw new Error(`읽을 수 없는 줄이다: ${line}`)
    return { key, vote: verdict === 'fix' ? { verdict, draft, fix } : { verdict, draft } }
  })
}
