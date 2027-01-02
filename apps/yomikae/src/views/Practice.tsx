// 읽기 연습 — 같은 한자가 꼬리를 바꿔 이어 나온다. 틀린 말은 끝에 한 번 더 나온다
import { useMemo, useState } from 'react'
import type { Dict, Word } from '../dict/types.ts'
import { saveAnswer, useDiagnosis, useLog, useLogSaved } from '../logStore.ts'
import { firstShaky } from '../quiz.ts'
import { REPORT_HREF } from '../route.ts'
import { countDue, endOfDay, makeSession, replay } from '../schedule.ts'
import { MissedList } from './Missed.tsx'
import { Question } from './Question.tsx'

export function Practice({ dict }: { dict: Dict }) {
  const [round, setRound] = useState(0)
  return <Session key={round} dict={dict} onAgain={() => setRound(round + 1)} />
}

function Session({ dict, onAgain }: { dict: Dict; onAgain: () => void }) {
  const log = useLog()
  const saved = useLogSaved()
  const diagnosis = useDiagnosis()
  const [first] = useState<Word[]>(() =>
    makeSession(dict, replay(log), diagnosis ? (firstShaky(diagnosis.scores) ?? 4) : 1, Date.now(), Math.random),
  )
  const [missed, setMissed] = useState<{ word: Word; answer: string }[]>([])
  const [at, setAt] = useState(0)
  const again = at >= first.length
  const queue = [...first, ...missed.map((m) => m.word)]
  const word = queue[at]

  return (
    <main className="page practice">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
        {word && (
          <span className="quiet">
            {at + 1} / {queue.length}
          </span>
        )}
      </nav>
      {word ? (
        <Question
          key={at}
          card={dict.cards.find((c) => c.kanji === word.headword[0])!}
          word={word}
          feedback
          before={!again && queue[at - 1]?.headword[0] === word.headword[0] ? queue[at - 1] : undefined}
          note={again ? '한 번 더' : undefined}
          onAnswer={(answer, correct, elapsedMs) => {
            saveAnswer({ idiomId: word.key, answer, expected: word.reading, correct, elapsedMs, source: again ? 'retry' : 'practice' })
            if (!correct && !again) setMissed([...missed, { word, answer }])
          }}
          onNext={() => setAt(at + 1)}
        />
      ) : (
        <>
          <h1>읽기 연습</h1>
          <p className="big-count">
            {first.length - missed.length}
            <small> / {first.length} 한 번에 맞힌 말</small>
          </p>
          <MissedList title="틀린 말. 다음 연습에 먼저 나온다" missed={missed} />
          {!saved && <p role="alert">이 브라우저가 저장을 막아 기록이 남지 않는다.</p>}
          <Upcoming dict={dict} />
          <div className="next">
            <button type="button" onClick={onAgain}>
              이어서 연습하기
            </button>
          </div>
        </>
      )}
    </main>
  )
}

/** 남은 복습과 내일의 복습 */
function Upcoming({ dict }: { dict: Dict }) {
  const log = useLog()
  const [now] = useState(() => Date.now())
  const [today, tomorrow] = useMemo(() => {
    const states = replay(log)
    const until = countDue(dict, states, endOfDay(now))
    return [until, countDue(dict, states, endOfDay(now, 1)) - until]
  }, [dict, log, now])
  return (
    <p className="quiet">
      오늘 더 볼 말 {today}개, 내일 {tomorrow}개.{' '}
      <a href={REPORT_HREF} className="inline-link">
        리포트
      </a>
    </p>
  )
}
