// 읽기 연습 — 처음 보는 말은 먼저 보이고 조금 뒤에 묻는다. 같은 한자가 꼬리를 바꿔 이어 나온다. 틀린 말은 끝에 한 번 더 나온다
import { useMemo, useState } from 'react'
import type { Dict, Word } from '../dict/types.ts'
import { saveAnswer, useDiagnosis, useLog, useLogSaved } from '../logStore.ts'
import { firstShaky, formOf, levelOf } from '../quiz.ts'
import { savedWords } from '../notes.ts'
import { useNotes } from '../notesStore.ts'
import { REPORT_HREF, type ReadingOf } from '../route.ts'
import { countDue, endOfDay, makeDrill, isFamiliar, makeSession, replay, withMeetings, type Step } from '../schedule.ts'
import { getSettings } from '../settings.ts'
import { Meet } from './Meet.tsx'
import { MissedList } from './Missed.tsx'
import { Question } from './Question.tsx'
import { SessionBar } from './SessionBar.tsx'
import { usePool } from './usePool.ts'

const TITLE = { all: '읽기 연습', again: '못 읽는 말 다시 풀기', list: '단어장 연습' }

export function Practice({ dict, of }: { dict: Dict; of: ReadingOf }) {
  const [round, setRound] = useState(0)
  return <Session key={round} dict={dict} of={of} onAgain={() => setRound(round + 1)} />
}

function Session({ dict, of, onAgain }: { dict: Dict; of: ReadingOf; onAgain: () => void }) {
  const pool = usePool(dict)
  const notes = useNotes()
  const log = useLog()
  const saved = useLogSaved()
  const diagnosis = useDiagnosis()
  /** 이번에 거칠 차례. 처음 보는 말은 먼저 보이고 조금 뒤에 묻는다 */
  const [steps] = useState<Step[]>(() => {
    const states = replay(log)
    const { kanji: size, meet } = getSettings()
    if (of.kind === 'all') {
      const start = diagnosis ? (firstShaky(diagnosis.scores) ?? 5) : 1
      // 진단에서 읽은 코스의 말은 안다고 보고 바로 묻는다
      return withMeetings(makeSession(pool, states, start, Date.now(), Math.random, size), (w) => meet && !states.has(w.key) && levelOf(w) >= start)
    }
    const book = of.kind === 'list' ? new Set(savedWords(notes, dict.cards, of.name ?? undefined).map((x) => x.word.key)) : null
    const drill = makeDrill(
      pool.filter(({ word }) => (book ? book.has(word.key) : states.get(word.key)?.missed)),
      states,
      Date.now(),
      Math.random,
      size * 2,
    )
    return drill.map((word) => ({ kind: 'ask', word }))
  })
  const first = steps.filter((s) => s.kind === 'ask').map((s) => s.word)
  /** 여러 번 맞힌 말. 이번에 푸는 동안 바뀌지 않게 시작할 때 정한다 */
  const [familiar] = useState(() => {
    const states = replay(log)
    return new Set(first.filter((w) => isFamiliar(states.get(w.key))).map((w) => w.key))
  })
  const [missed, setMissed] = useState<{ word: Word; answer: string }[]>([])
  const [at, setAt] = useState(0)
  const again = at >= steps.length
  const queue: Step[] = [...steps, ...missed.map((m) => ({ kind: 'ask' as const, word: m.word }))]
  const word = queue[at]?.word
  const before = !again && queue[at - 1]?.kind === 'ask' ? queue[at - 1].word : undefined
  const card = word && dict.cards.find((c) => c.kanji === word.headword[0])!

  return (
    <main className="page practice">
      <SessionBar at={word && at} total={word && queue.length} />
      {first.length === 0 ? (
        <>
          <h1>{TITLE[of.kind]}</h1>
          <p>{of.kind === 'again' ? '못 읽는 말이 남아 있지 않아요.' : '이 책에는 아직 담은 말이 없어요.'}</p>
        </>
      ) : word && queue[at].kind === 'meet' ? (
        <Meet key={at} card={card!} word={word} onNext={() => setAt(at + 1)} />
      ) : word ? (
        <Question
          key={at}
          card={card!}
          word={word}
          feedback
          before={before?.headword[0] === word.headword[0] ? before : undefined}
          form={!again && familiar.has(word.key) ? formOf(word) : null}
          note={again ? '한 번 더' : undefined}
          onAnswer={(answer, correct, elapsedMs) => {
            saveAnswer({ idiomId: word.key, cardType: 'reading', answer, expected: word.reading, correct, elapsedMs, source: again ? 'retry' : 'practice' })
            if (!correct && !again) setMissed([...missed, { word, answer }])
          }}
          onNext={() => setAt(at + 1)}
        />
      ) : (
        <>
          <h1>{of.kind === 'list' && of.name ? of.name : TITLE[of.kind]}</h1>
          <div className="summary">
            <p className="lead">{missed.length === 0 ? `${first.length}개를 모두 한 번에 맞혔어요.` : `${first.length}개 중 ${first.length - missed.length}개를 한 번에 맞혔어요.`}</p>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${(100 * (first.length - missed.length)) / first.length}%` }} />
            </div>
          </div>
          <MissedList title="틀린 말이에요. 다음 연습에 먼저 나와요" missed={missed} />
          {!saved && <p role="alert">이 브라우저가 저장을 막고 있어 기록이 남지 않아요.</p>}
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
  const pool = usePool(dict)
  const [now] = useState(() => Date.now())
  const [today, tomorrow] = useMemo(() => {
    const states = replay(log)
    const until = countDue(pool, states, endOfDay(now))
    return [until, countDue(pool, states, endOfDay(now, 1)) - until]
  }, [pool, log, now])
  return (
    <p className="quiet">
      오늘 더 볼 말 {today}개, 내일 {tomorrow}개예요.{' '}
      <a href={REPORT_HREF} className="inline-link">
        리포트
      </a>
    </p>
  )
}
