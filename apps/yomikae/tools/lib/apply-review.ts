// 앱에서 내보낸 뜻 판정을 뜻 파일에 반영하는 순수 함수
import { parseTsv } from '../../src/review.ts'
import type { Meaning } from './dict.ts'

export interface Applied {
  meanings: Record<string, Meaning>
  ok: number
  fixed: string[]
  /** 애매하다고 한 것 — 파일은 그대로 두고 다시 쓸 목록으로 알린다 */
  unsure: string[]
  /** 판정한 뒤에 초안이 바뀌었거나 없는 단어 — 반영하지 않는다 */
  skipped: string[]
}

export function applyReview(meanings: Record<string, Meaning>, tsv: string): Applied {
  const out: Applied = { meanings: structuredClone(meanings), ok: 0, fixed: [], unsure: [], skipped: [] }
  for (const { key, vote } of parseTsv(tsv)) {
    const m = out.meanings[key]
    if (!m || m.ko !== vote.draft) {
      out.skipped.push(key)
      continue
    }
    if (vote.verdict === 'unsure') {
      out.unsure.push(`${m.headword}(${m.reading}) ${m.ko}`)
      continue
    }
    if (vote.verdict === 'fix') {
      out.fixed.push(`${m.headword}(${m.reading}) ${m.ko} → ${vote.fix}`)
      m.ko = vote.fix!
      m.source = 'manual'
    } else out.ok++
    m.verified = true
    delete m.doubt
  }
  return out
}
