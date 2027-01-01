// 읽기 연습 — 예문을 보고 읽기를 떠올린 뒤 열어 본다. 같은 한자가 다른 꼬리로 이어 나온다
import { useState } from 'react'
import type { Dict } from '../dict/types.ts'
import { canShowExample, makeSession, nextQueue, type Question } from '../practice.ts'
import { saveAnswer, useAnswers, useAnswersSaved } from '../practiceStore.ts'
import { koOf } from '../review.ts'
import { cardHref } from '../route.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { WordStand, stageHeight } from './WordStand.tsx'

export function Practice({ dict }: { dict: Dict }) {
  const [round, setRound] = useState(0)
  return <Session key={round} dict={dict} onAgain={() => setRound(round + 1)} />
}

function Session({ dict, onAgain }: { dict: Dict; onAgain: () => void }) {
  const answers = useAnswers()
  const saved = useAnswersSaved()
  const votes = useVotes()
  const [queue, setQueue] = useState<readonly Question[]>(() => makeSession(dict.cards, answers, Math.random))
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const q = queue[at]

  const bar = (
    <nav className="bar">
      <a href="#/" className="text-button">
        찾기
      </a>
      {q && (
        <span className="quiet">
          {at + 1} / {queue.length}
        </span>
      )}
    </nav>
  )

  if (!q) {
    const missed = queue.filter((x) => x.again).map((x) => x.word)
    const first = queue.length - missed.length
    return (
      <main className="page practice">
        {bar}
        <h1>읽기 연습</h1>
        <p className="big-count">
          {first - missed.length}
          <small>
            {' '}
            / {first} 바로 떠올린 말
          </small>
        </p>
        {missed.length > 0 && (
          <section className="same">
            <h2>몰랐던 말. 다음 연습에 먼저 나온다</h2>
            <ul>
              {missed.map((w) => (
                <li key={w.key}>
                  <a href={cardHref(w.headword)}>
                    <span className="hit-word" lang="ja">
                      {w.headword[0]}
                      <span className="tail-ink">{w.tail}</span>
                    </span>
                    <span>
                      <span lang="ja">{w.reading}</span> {koOf(w, votes)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!saved && <p role="alert">이 브라우저가 저장을 막아 연습 기록이 남지 않는다.</p>}
        <div className="next">
          <button type="button" onClick={onAgain}>
            한 번 더 연습하기
          </button>
        </div>
      </main>
    )
  }

  const { word } = q
  const card = dict.cards.find((c) => c.kanji === word.headword[0])!
  const ko = koOf(word, votes) ?? word.en.join(', ')
  // 표기가 같고 읽기가 다른 말(開く ひらく·あく)은 예문만으로 못 가를 때가 있다. 뜻을 함께 낸다
  const sameSpelling = card.words.some((w) => w !== word && w.headword === word.headword)
  const example = canShowExample(word) ? word.example : null
  // 가나로만 적힌 예문은 읽기를 연 뒤에 보인다
  const shown = open ? word.example : example

  const judge = (knew: boolean) => {
    if (!q.again) saveAnswer(word.key, knew)
    setQueue(nextQueue(queue, q, knew))
    setAt(at + 1)
    setOpen(false)
  }

  return (
    <main className="page practice">
      {bar}
      <div className="stage" style={{ minHeight: stageHeight(card.words) }}>
        <div className="senses">
          {q.again && <p className="quiet">한 번 더</p>}
          {(open || !example || sameSpelling) && <p>{ko}</p>}
        </div>
        {/* 문제마다 새로 세운다. 앞 문제의 가림막이 닫히는 동안 다음 읽기가 비치지 않는다 */}
        <WordStand key={at} word={word} open={open} onClick={() => setOpen(true)} />
      </div>
      {shown && <ExampleLine example={shown} />}
      <p className="sr-only" aria-live="polite">
        {open && <span lang="ja">{word.reading}</span>}
      </p>
      <div className="next">
        {open ? (
          <div className="answers">
            <button type="button" className="plain" onClick={() => judge(false)}>
              몰랐다
            </button>
            <button type="button" onClick={() => judge(true)}>
              알았다
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)}>
            읽기 보기
          </button>
        )}
      </div>
    </main>
  )
}
