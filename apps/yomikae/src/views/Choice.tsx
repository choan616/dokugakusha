// 고르는 문제 한 장 — 꼬리 고르기는 한자와 뜻을, 소리가 같은 말은 소리와 뜻을 보고 바른 표기를 고른다
import { useEffect, useState, type CSSProperties } from 'react'
import { blanked } from '../choices.ts'
import type { KanjiCard, Word } from '../dict/types.ts'
import { MISTAKE, mistakeOf } from '../mistakes.ts'
import { koOf } from '../review.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine, Ruby } from './Example.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { Verdict } from './Verdict.tsx'
import { VoicePair, VoiceTag, mateOf } from './Voice.tsx'
import { WordStand } from './WordStand.tsx'

interface Props {
  kind: 'tail' | 'sound'
  card: KanjiCard
  word: Word
  /** 표기. 사전에 없는 것(경계를 잘못 끊은 꼬리)도 섞여 있다 */
  options: readonly string[]
  /** 답한 뒤 견줄 말 — 보기 가운데 사전에 있는 것 */
  others: readonly Word[]
  note?: string
  onAnswer: (answer: string, ok: boolean, elapsedMs: number) => void
  onNext: () => void
}

export function Choice({ kind, card, word, options, others, note, onAnswer, onNext }: Props) {
  const votes = useVotes()
  const [shownAt] = useState(() => performance.now())
  const [picked, setPicked] = useState<string | null>(null)
  const done = picked !== null
  const ok = picked === word.headword

  const pick = (answer: string) => {
    if (done) return
    setPicked(answer)
    onAnswer(answer, answer === word.headword, Math.round(performance.now() - shownAt))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (done && e.key === 'Enter') {
        e.preventDefault()
        onNext()
      } else if (!done && options[Number(e.key) - 1]) pick(options[Number(e.key) - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const meaning = (
    <div className="senses">
      {note && <p className="quiet">{note}</p>}
      <p>
        {koOf(word, votes)} <VoiceTag word={word} />
      </p>
    </div>
  )
  const mate = mateOf(card, word)
  const beside = [word, ...others].filter((w) => !mate || (w !== word && w !== mate))
  const gap = kind === 'sound' && !done ? blanked(word) : null
  return (
    <>
      <div className={`stage quiz choice-stage${done ? ' done' : ''}`}>
        {done && <Verdict ok={ok} answer={picked} />}
        {kind === 'tail' && meaning}
        {done || kind === 'tail' ? (
          <div className="pick">
            <div className="word" role="img" aria-label={done ? `${word.headword}, 읽기 ${word.reading}` : `${card.kanji}, 꼬리를 골라 주세요`}>
              <WordStand word={done ? word : { ...word, headword: card.kanji, tail: '' }} ruby={done ? word.stem : ''} />
            </div>
            {!done && (
              <div className="tail-options" lang="ja" style={{ '--n': Math.max(...options.map((o) => o.length - 1)) } as CSSProperties}>
                {options.map((o, i) => (
                  <button key={o} type="button" className="in-turn tail-ink" style={{ '--i': i } as CSSProperties} aria-label={o} onClick={() => pick(o)}>
                    {o.slice(1)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="sound-word" lang="ja">
            {word.reading}
          </p>
        )}
        {kind === 'sound' && meaning}
        {done && <SpeakButton reading={word.reading} />}
      </div>

      {gap && (
        <p className="example" lang="ja">
          <span>
            <Ruby pieces={gap.before} />
            <span className="gap" role="img" aria-label="빈칸" />
            <Ruby pieces={gap.after} />
          </span>
        </p>
      )}

      {done && (
        <div className="after" aria-live="polite">
          {!ok && picked !== '' && <p className="quiet">{MISTAKE[mistakeOf(card, word, { cardType: kind, answer: picked })].why}</p>}
          <VoicePair card={card} word={word} reading koOf={(w) => koOf(w, votes)} />
          <ul className={`pair with-ko ${kind}`} hidden={beside.length === 0}>
            {beside.map((w) => (
              <li key={w.key}>
                <span className="hit-word" lang="ja">
                  {w.headword[0]}
                  <span className="tail-ink">{w.tail}</span>
                </span>
                {kind === 'tail' && (
                  <span lang="ja">
                    <b>{w.stem}</b>
                    <span className="tail-ink">{w.tail}</span>
                  </span>
                )}
                <small>{koOf(w, votes)}</small>
              </li>
            ))}
          </ul>
          {word.example && <ExampleLine example={word.example} />}
        </div>
      )}

      <div className="next">
        {done ? (
          <button type="button" onClick={onNext}>
            다음
          </button>
        ) : (
          <>
            {kind === 'sound' && (
              <div className="options" lang="ja">
                {options.map((o) => (
                  <button key={o} type="button" className="plain" onClick={() => pick(o)}>
                    {o[0]}
                    <span className="tail-ink">{o.slice(1)}</span>
                  </button>
                ))}
              </div>
            )}
            <button type="button" className="text-button quiet" onClick={() => pick('')}>
              모르겠어요
            </button>
          </>
        )}
      </div>
    </>
  )
}
