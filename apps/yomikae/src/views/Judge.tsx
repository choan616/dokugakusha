// 뜻 하나에 맞음·애매·고침을 남기는 버튼 줄 — 카드와 검수 화면이 함께 쓴다
import { useId, useState } from 'react'
import type { Word } from '../dict/types.ts'
import { fixVote, isReviewable, koOf, voteOf, type Verdict } from '../review.ts'
import { setVotes, useVotes } from '../votes.ts'

/** ask 는 무엇을 묻는 단추인지 앞에 적는다. 뜻이 바로 위에 없는 한자 카드에서 쓴다 */
export function Judge({ word, ask = false }: { word: Word; ask?: boolean }) {
  const votes = useVotes()
  const [draft, setDraft] = useState<string | null>(null)
  const id = useId()
  if (!isReviewable(word)) return null
  const vote = voteOf(word, votes)

  if (draft !== null) {
    const next = fixVote(word.ko, draft)
    return (
      <form
        className="judge-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!next) return
          setVotes({ [word.key]: next })
          setDraft(null)
        }}
      >
        <label htmlFor={id} className="sr-only">
          {word.headword} 의 바른 뜻
        </label>
        <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus autoComplete="off" />
        <button type="submit" className="text-button strong" disabled={!next}>
          저장
        </button>
        <button type="button" className="text-button" onClick={() => setDraft(null)}>
          취소
        </button>
      </form>
    )
  }

  // 같은 판정을 다시 누르면 취소다
  const toggle = (verdict: Exclude<Verdict, 'fix'>) =>
    setVotes({ [word.key]: vote?.verdict === verdict ? null : { verdict, draft: word.ko } })

  return (
    <div className={ask ? 'judge row' : 'judge'} role="group" aria-label={`${word.headword} ${word.reading} 뜻 판정`}>
      {ask && <span>뜻 검수</span>}
      <button type="button" aria-pressed={vote?.verdict === 'ok'} onClick={() => toggle('ok')}>
        맞아요
      </button>
      <button type="button" aria-pressed={vote?.verdict === 'unsure'} onClick={() => toggle('unsure')}>
        애매해요
      </button>
      <button type="button" aria-pressed={vote?.verdict === 'fix'} onClick={() => setDraft(koOf(word, votes) ?? '')}>
        {vote?.verdict === 'fix' ? '고쳤어요' : '고치기'}
      </button>
      {vote?.verdict === 'fix' && (
        <button type="button" onClick={() => setVotes({ [word.key]: null })}>
          되돌리기
        </button>
      )}
    </div>
  )
}
