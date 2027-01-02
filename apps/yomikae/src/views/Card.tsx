// 한자 카드 — 한자는 그대로 있고 아래에서 고른 꼬리가 뒤에 붙는다. 읽기는 눌러야 보인다
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dict, Word } from '../dict/types.ts'
import { MEMO_MAX, listNames, listOf, savedAs } from '../notes.ts'
import { moveTo, setCurrentList, toggle as toggleNote, useCurrentList, useNotes, useNotesSaved, writeMemo } from '../notesStore.ts'
import { koOf } from '../review.ts'
import { useReviewMode } from '../reviewMode.ts'
import { cardHref, replaceHash } from '../route.ts'
import { useVotes } from '../votes.ts'
import { BookPicker } from './BookPicker.tsx'
import { ExampleLine } from './Example.tsx'
import { Judge } from './Judge.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { VoicePair, VoiceTag } from './Voice.tsx'
import { WordStand } from './WordStand.tsx'

export function CardView({ dict, headword }: { dict: Dict; headword: string }) {
  const votes = useVotes()
  const reviewing = useReviewMode()
  const notes = useNotes()
  const notesSaved = useNotesSaved()
  const currentList = useCurrentList()
  const card = dict.cards.find((c) => c.kanji === headword[0])
  /** 읽기를 연 단어. 꼬리를 오가며 견주도록 카드를 떠날 때까지 열어 둔다 */
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  /** 표기가 같고 읽기가 다른 말(弾く)에서 지금 보는 것 */
  const [picked, setPicked] = useState<string | null>(null)
  const activeTail = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeTail.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [headword])

  const tails = useMemo(() => {
    const groups = new Map<string, Word[]>()
    for (const w of card?.words ?? []) groups.set(w.headword, [...(groups.get(w.headword) ?? []), w])
    return [...groups.values()]
  }, [card])

  if (!card) {
    return (
      <main className="page notice">
        <p>
          <span lang="ja">{headword[0]}</span> 카드는 없어요.
        </p>
        <a href="#/" className="pill">
          찾기로
        </a>
      </main>
    )
  }

  const group = tails.find((g) => g[0].headword === headword) ?? tails[0]
  const word = group.find((w) => w.key === picked) ?? group[0]
  const isOpen = open.has(word.key)
  const noted = savedAs(notes, word)
  const toggle = () =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(word.key)) next.add(word.key)
      return next
    })
  // 소리가 같은 말은 읽기를 그대로 말해 버리므로 읽기를 연 뒤에만 낸다
  const sameSound = isOpen
    ? dict.cards.flatMap((c) => (c.kanji === card.kanji ? [] : c.words.filter((w) => w.reading === word.reading)))
    : []

  return (
    <main className="page card">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
        <button type="button" className="pill" aria-pressed={noted !== null} onClick={() => toggleNote(noted ?? word.key, currentList)}>
          {noted ? '담았어요' : '담기'}
        </button>
      </nav>

      <div className="stage">
        <button
          type="button"
          className={isOpen ? 'word open' : 'word'}
          aria-expanded={isOpen}
          aria-label={`${word.headword}, ${isOpen ? `읽기 ${word.reading}` : '읽기 보기'}`}
          onClick={toggle}
        >
          <WordStand word={word} ruby={word.stem} room={Math.max(...tails.map((g) => g[0].tail.length))} />
        </button>
        <div className="senses">
          {group.map((w, i) => {
            const ko = koOf(w, votes)
            const on = w.key === word.key
            const text = ko ? <span>{ko}</span> : <span lang="en">{w.en.join(', ')}</span>
            return (
              <div key={w.key} className={on ? 'sense on' : 'sense'}>
                {group.length > 1 ? (
                  <button type="button" aria-pressed={on} onClick={() => setPicked(w.key)}>
                    <small>
                      읽기 {i + 1} <VoiceTag word={w} />
                    </small>
                    {text}
                  </button>
                ) : (
                  <p>
                    {text} <VoiceTag word={w} />
                  </p>
                )}
              </div>
            )
          })}
          {koOf(word, votes) === null && <p className="quiet">한국어 뜻은 아직 없어요.</p>}
        </div>
      </div>
      <div className="reveal">
        <p className="hint quiet" aria-live="polite">
          {isOpen ? <span lang="ja" className="reading">{word.stem}<span className="tail-ink">{word.tail}</span></span> : '읽기를 떠올린 뒤 한자를 눌러 보세요.'}
        </p>
        {isOpen && <SpeakButton reading={word.reading} />}
      </div>

      <VoicePair card={card} word={word} link />

      {word.example &&
        (word.example.kanaOnly && !isOpen ? (
          <p className="quiet">예문에 읽기가 그대로 나와요. 읽기를 열면 보여 드려요.</p>
        ) : (
          <ExampleLine example={word.example} hide={isOpen ? undefined : card.kanji} source />
        ))}

      {reviewing && (
        <div className="box">
          <Judge key={word.key} word={word} ask />
        </div>
      )}

      {noted && (
        <div className="box memo">
          <input
            key={noted}
            aria-label="메모"
            value={notes[noted].memo}
            onChange={(e) => writeMemo(noted, e.target.value)}
            maxLength={MEMO_MAX}
            placeholder="한 줄 메모"
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()}
          />
          <BookPicker
            value={listOf(notes[noted])}
            names={listNames(notes)}
            onPick={(name) => {
              moveTo(noted, name)
              setCurrentList(name)
            }}
          />
          {!notesSaved && <small role="alert">이 브라우저가 저장을 막고 있어 단어장이 남지 않아요.</small>}
        </div>
      )}

      {sameSound.length > 0 && (
        <section className="same">
          <h2>소리가 같은 다른 한자</h2>
          <ul className="box">
            {sameSound.map((w) => {
              const ko = koOf(w, votes)
              return (
                <li key={w.key}>
                  <a href={cardHref(w.headword)}>
                    <span className="hit-word" lang="ja">
                      {w.headword[0]}
                      <span className="tail-ink">{w.tail}</span>
                    </span>
                    {ko ? <span>{ko}</span> : <span lang="en" className="en">{w.en.slice(0, 2).join(', ')}</span>}
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="tails" role="group" aria-label="꼬리 고르기">
        {tails.map((g) => {
          const on = g === group
          const stems = g.filter((w) => open.has(w.key)).map((w) => w.stem)
          return (
            <button
              key={g[0].headword}
              ref={on ? activeTail : undefined}
              type="button"
              aria-pressed={on}
              aria-label={g[0].headword}
              onClick={() => {
                setPicked(null)
                replaceHash(cardHref(g[0].headword))
              }}
            >
              <span className="tail-stem" lang="ja">
                {stems.join('・')}
              </span>
              <span className="tail-ink" lang="ja">
                {g[0].tail}
              </span>
            </button>
          )
        })}
      </div>
    </main>
  )
}
