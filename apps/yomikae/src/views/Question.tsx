// 읽기 문제 한 장 — 한자와 꼬리와 뜻을 보고 한자의 읽기를 친다. 친 글자는 한자 위 읽기 자리에 바로 나온다
import { useState } from 'react'
import type { KanjiCard, Word } from '../dict/types.ts'
import { MISTAKE, classify } from '../mistakes.ts'
import { gradeOf, withoutForm, type Form } from '../quiz.ts'
import { koOf } from '../review.ts'
import { finishRomaji, typeRomaji } from '../romaji.ts'
import { useSettings } from '../settings.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { KanaInput } from './KanaInput.tsx'
import { Keypad, usePhysicalKeys } from './Keypad.tsx'
import { Verdict } from './Verdict.tsx'
import { VoicePair, VoiceTag, mateOf } from './Voice.tsx'
import { WordStand } from './WordStand.tsx'

/** 자판이 필요한 기기인가. 마우스가 있으면 물리 키보드도 있는 것으로 본다 */
const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches
/** 한자 위 읽기 자리에 들어가는 길이 */
const MAX = 8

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
  const device = useSettings().keyboard === 'system' && touch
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
      setHint('아직 가나가 되지 않은 글자가 있어요.')
      return
    }
    // 한글이나 한자를 오답으로 남기면 오답 유형과 복습 일정이 틀어진다
    if (/\p{sc=Hangul}/u.test(answer)) {
      setHint('한글이 섞였어요. 영문 키보드로 바꿔서 로마자로 입력해 주세요.')
      return
    }
    if (/[^ぁ-ゖー]/.test(answer)) {
      setHint('읽는 법을 히라가나로 입력해 주세요.')
      return
    }
    // 사전의 꼴로 답했을 수도 있으므로 먼저 그대로 본다
    const whole = gradeOf(word, card.words, answer)
    const grade = whole === 'wrong' ? gradeOf(word, card.words, withoutForm(answer, form)) : whole
    if (grade === 'other') {
      setHint(`「${answer}」도 맞는 읽기예요. 이 뜻일 때의 다른 읽기를 써 보세요.`)
      setTyped('')
      return
    }
    settle(answer, grade === 'right')
  }
  const onKey = (ch: string) => {
    if (result) return
    setHint(null)
    setTyped((t) => (t.length < MAX ? typeRomaji(t, ch) : t))
  }
  const onBack = () => !result && setTyped((t) => t.slice(0, -1))
  usePhysicalKeys({ onKey, onBack, onEnter: result ? onNext : submit })

  const ko = koOf(word, votes)
  // 자·타의 짝을 놓으면 이 말의 읽기가 거기에 나온다. 앞에 나온 말이 짝이 아닐 때만 견주는 줄을 따로 둔다
  const mate = mateOf(card, word)
  const beside = mate ? (before && before !== mate ? [before] : []) : [before, word]
  return (
    <>
      <div className={`stage quiz${result ? ' done' : ''}${form && !result ? ' form' : ''}`}>
        {result && <Verdict {...result} />}
        <div className="word" role="img" aria-label={`${form && !result ? word.headword[0] + form.tail : word.headword}, ${result ? `읽기 ${word.reading}` : `친 글자 ${typed || '없음'}`}`}>
          <WordStand word={form && !result ? { ...word, tail: form.tail } : word} ruby={result ? word.stem : typed} />
        </div>
        <div className="senses">
          {note && <p className="quiet">{note}</p>}
          <p>
            {ko ?? <span lang="en">{word.en.join(', ')}</span>} <VoiceTag word={word} />
          </p>
          {result && <SpeakButton reading={word.reading} />}
          {hint && (
            <p className="quiet" role="alert">
              {hint}
            </p>
          )}
        </div>
      </div>

      {form && !result && word.example && <ExampleLine example={word.example} hide={card.kanji} bare />}

      {result && (
        <div className="after" aria-live="polite">
          {!result.ok && result.answer !== '' && <p className="quiet">{MISTAKE[classify(card, word, withoutForm(result.answer, form))].why}</p>}
          <ul className="pair" lang="ja" hidden={beside.length === 0}>
            {beside.map(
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
          <VoicePair card={card} word={word} reading />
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
            {device ? (
              <KanaInput
                value={typed}
                onChange={(v) => {
                  setHint(null)
                  setTyped(v.slice(0, MAX))
                }}
                onEnter={submit}
              />
            ) : (
              <Keypad text={typed} onKey={onKey} onBack={onBack} />
            )}
            <div className="answers">
              <button type="button" className="plain" onClick={() => settle('', false)}>
                모르겠어요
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
