// 수준 진단 — 쉬운 단계부터 읽기를 묻고, 흔들리기 시작하는 단계를 찾으면 끝낸다
import { useState } from 'react'
import type { Dict, Word } from '../dict/types.ts'
import { saveAnswer, saveDiagnosis } from '../logStore.ts'
import { LEVELS, LEVEL_NAME, diagnosisWords, firstShaky, verdict, type LevelScore } from '../quiz.ts'
import { PRACTICE_HREF } from '../route.ts'
import { MissedList } from './Missed.tsx'
import { Question } from './Question.tsx'

export function Diagnose({ dict }: { dict: Dict }) {
  const [words] = useState(() => LEVELS.map((l) => diagnosisWords(dict, l, Math.random)))
  const [scores, setScores] = useState<LevelScore[]>([{ level: 1, seen: 0, correct: 0 }])
  const [missed, setMissed] = useState<{ word: Word; answer: string }[]>([])
  const [finished, setFinished] = useState(false)
  const now = scores.at(-1)!
  const word = words[now.level - 1][now.seen]

  const onAnswer = (answer: string, ok: boolean, elapsedMs: number) => {
    saveAnswer({ idiomId: word.key, cardType: 'reading', answer, expected: word.reading, correct: ok, elapsedMs, source: 'diagnosis' })
    if (!ok) setMissed([...missed, { word, answer }])
    const score = { ...now, seen: now.seen + 1, correct: now.correct + Number(ok) }
    const next = [...scores.slice(0, -1), score]
    const v = verdict(score)
    const last = LEVELS.at(-1)!
    if (v === 'stop' || (v === 'pass' && now.level === last)) {
      saveDiagnosis(next)
      setScores(next)
      setFinished(true)
      return
    }
    setScores(v === 'pass' ? [...next, { level: LEVELS[now.level], seen: 0, correct: 0 }] : next)
  }

  const shaky = firstShaky(scores)
  return (
    <main className="page practice">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
        {!finished && (
          <span className="quiet">
            {LEVEL_NAME[now.level]}, {now.seen + 1}번째
          </span>
        )}
      </nav>
      {finished ? (
        <>
          <h1>수준 진단</h1>
          <p className="lead">{shaky ? `「${LEVEL_NAME[shaky]}」부터 읽기가 흔들린다.` : '네 단계의 읽기가 모두 안정되어 있다.'}</p>
          <ul className="levels">
            {LEVELS.map((l) => {
              const s = scores.find((x) => x.level === l)
              return (
                <li key={l}>
                  <span>{LEVEL_NAME[l]}</span>
                  <span className="quiet">{s ? `${s.seen}개 중 ${s.correct}개` : '풀지 않음'}</span>
                  <span className="meter" aria-hidden="true">
                    <span style={{ width: s ? `${(100 * s.correct) / s.seen}%` : 0 }} />
                  </span>
                </li>
              )
            })}
          </ul>
          <MissedList title="틀린 말. 연습에 먼저 나온다" missed={missed} />
          <div className="next">
            <a href={PRACTICE_HREF}>{shaky ? '여기부터 연습하기' : '연습하기'}</a>
          </div>
        </>
      ) : (
        <Question
          key={word.key}
          card={dict.cards.find((c) => c.kanji === word.headword[0])!}
          word={word}
          feedback={false}
          onAnswer={onAnswer}
          onNext={() => {}}
        />
      )}
    </main>
  )
}
