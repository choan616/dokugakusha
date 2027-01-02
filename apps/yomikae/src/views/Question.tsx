// 읽기 문제 한 장 — 한자와 꼬리와 뜻을 보고 한자의 읽기를 친다. 친 글자는 한자 오른쪽 읽기 자리에 바로 선다
import { useState } from 'react'
import type { KanjiCard, Word } from '../dict/types.ts'
import { MISTAKE, classify } from '../mistakes.ts'
import { gradeOf, withoutForm, type Form } from '../quiz.ts'
import { koOf } from '../review.ts'
import { finishRomaji, typeRomaji } from '../romaji.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { Keypad, usePhysicalKeys } from './Keypad.tsx'
import { WordStand } from './WordStand.tsx'

interface Props {
  card: KanjiCard
  word: Word
  /** 답한 뒤 맞았는지 보이고 기다린다. 진단은 보이지 않고 바로 넘어간다 */
  feedback: boolean
  /** 바로 앞에 나온 같은 한자의 말. 답한 뒤 나란히 놓고 견준다 */
  before?: Word
  /** 사전의 꼴 대신 예문에 나온 꼴로 묻는다 */
  form?: Form | null
  note?: string
  onAnswer: (answer: string, ok: boolean, elapsedMs: number) => void
  onNext: () => void
}

export function Question({ card, word, feedback, before, form = null, note, onAnswer, onNext }: Props) {
  const votes = useVotes()
  const [shownAt] = useState(() => performance.now())
  const [typed, setTyped] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [result, setResult] = useState<{ answer: string; ok: boolean } | null>(null)

  const settle = (answer: string, ok: boolean) => {
    onAnswer(answer, ok, Math.round(performance.now() - shownAt))
    if (feedback) setResult({ answer, ok })
    else onNext()
  }
  const submit = () => {
    const answer = finishRomaji(typed)
    // 빈 답은 내지 않는다. 확인을 연달아 누르다 틀린 것으로 남는 일을 막는다
    if (answer === '') return
    if (/[a-z]/.test(answer)) {
      setHint('아직 가나가 되지 않은 글자가 있다.')
      return
    }
    // 사전의 꼴로 답했을 수도 있으므로 먼저 그대로 본다
    const whole = gradeOf(word, card.words, answer)
    const grade = whole === 'wrong' ? gradeOf(word, card.words, withoutForm(answer, form)) : whole
    if (grade === 'other') {
      setHint(`「${answer}」로도 읽는다. 이 뜻에 쓰는 다른 읽기를 답한다.`)
      setTyped('')
      return
    }
    settle(answer, grade === 'right')
  }
  const onKey = (ch: string) => {
    if (result) return
    setHint(null)
    setTyped((t) => (t.length < 8 ? typeRomaji(t, ch) : t))
  }
  const onBack = () => !result && setTyped((t) => t.slice(0, -1))
  usePhysicalKeys({ onKey, onBack, onEnter: result ? onNext : submit })

  const ko = koOf(word, votes)
  return (
    <>
      <div className={`stage quiz${result ? ' done' : ''}${(result || !form ? word : form).tail.length > 3 ? ' long' : ''}${form && !result ? ' form' : ''}`}>
        <div className="senses">
          {note && <p className="quiet">{note}</p>}
          <p>{ko ?? <span lang="en">{word.en.join(', ')}</span>}</p>
          {result && (
            <p className="verdict">
              {result.ok ? '맞음' : result.answer === '' ? '모르겠다' : '틀림'}
              {!result.ok && result.answer !== '' && (
                <s lang="ja">
                  {result.answer}
                </s>
              )}
            </p>
          )}
          {result && <SpeakButton reading={word.reading} />}
          {hint && (
            <p className="quiet" role="alert">
              {hint}
            </p>
          )}
        </div>
        <div className="word" role="img" aria-label={`${form && !result ? word.headword[0] + form.tail : word.headword}, ${result ? `읽기 ${word.reading}` : `친 글자 ${typed || '없음'}`}`}>
          <WordStand word={form && !result ? { ...word, tail: form.tail } : word} ruby={result ? word.stem : typed} />
        </div>
      </div>

      {form && !result && word.example && <ExampleLine example={word.example} bare />}

      {result && (
        <div className="after" aria-live="polite">
          {!result.ok && result.answer !== '' && <p className="quiet">{MISTAKE[classify(card, word, withoutForm(result.answer, form))].why}</p>}
          <ul className="pair" lang="ja">
            {[before, word].map(
              (w) =>
                w && (
                  <li key={w.key}>
                    <span className="hit-word">
                      {w.headword[0]}
                      <span className="tail-ink">{w.tail}</span>
                    </span>
                    <span>
                      <b>{w.stem}</b>
                      <span className="tail-ink">{w.tail}</span>
                    </span>
                  </li>
                ),
            )}
          </ul>
          {word.example && <ExampleLine example={word.example} />}
        </div>
      )}

      <div className="next">
        {result ? (
          <button type="button" onClick={onNext}>
            다음
          </button>
        ) : (
          <>
            <Keypad onKey={onKey} onBack={onBack} />
            <div className="answers">
              <button type="button" className="plain" onClick={() => settle('', false)}>
                모르겠다
              </button>
              <button type="button" onClick={submit}>
                확인
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}
