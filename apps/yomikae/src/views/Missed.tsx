// 틀린 말의 목록 — 내가 낸 답과 바른 읽기를 나란히 놓는다. 진단과 연습의 끝에서 쓴다
import type { Word } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { cardHref } from '../route.ts'
import { useVotes } from '../votes.ts'

export function MissedList({ title, missed }: { title: string; missed: readonly { word: Word; answer: string }[] }) {
  const votes = useVotes()
  if (missed.length === 0) return null
  return (
    <section className="same">
      <h2>{title}</h2>
      <ul className="box">
        {missed.map(({ word: w, answer }) => (
          <li key={w.key}>
            <a href={cardHref(w.headword)}>
              <span className="hit-word" lang="ja">
                {w.headword[0]}
                <span className="tail-ink">{w.tail}</span>
              </span>
              <span>
                <span lang="ja">
                  {w.reading} {answer !== '' && <s>{answer}</s>}
                </span>
                <br />
                <small>{koOf(w, votes)}</small>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
