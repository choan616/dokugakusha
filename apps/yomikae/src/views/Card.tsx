// 한자 카드 — 한자는 그대로 서 있고 아래에서 고른 꼬리가 매달린다. 읽기는 눌러야 보인다
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dict, Word } from '../dict/types.ts'
import { MEMO_MAX } from '../notes.ts'
import { toggle as toggleNote, useNotes, useNotesSaved, writeMemo } from '../notesStore.ts'
import { koOf } from '../review.ts'
import { cardHref, replaceHash } from '../route.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { Judge } from './Judge.tsx'

export function CardView({ dict, headword }: { dict: Dict; headword: string }) {
  const votes = useVotes()
  const notes = useNotes()
  const notesSaved = useNotesSaved()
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
          <span lang="ja">{headword[0]}</span> 카드는 없다.
        </p>
        <a href="#/" className="text-button strong">
          찾기로
        </a>
      </main>
    )
  }

  const group = tails.find((g) => g[0].headword === headword) ?? tails[0]
  const word = group.find((w) => w.key === picked) ?? group[0]
  const isOpen = open.has(word.key)
  const noted = notes[card.kanji]?.on ?? false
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
        <button type="button" className="text-button strong" onClick={() => toggleNote(card.kanji)}>
          {noted ? '담음' : '담기'}
        </button>
      </nav>

      {/* 가장 긴 꼬리만큼 자리를 잡아 둔다 — 꼬리를 바꿔도 아래 예문이 들썩이지 않는다 */}
      <div className="stage" style={{ minHeight: 140 + 54 * Math.max(...card.words.map((w) => w.tail.length)) }}>
        <div className="senses">
          {group.map((w, i) => {
            const ko = koOf(w, votes)
            const on = w.key === word.key
            const text = ko ? <span>{ko}</span> : <span lang="en">{w.en.join(', ')}</span>
            return (
              <div key={w.key} className={on ? 'sense on' : 'sense'}>
                {group.length > 1 ? (
                  <button type="button" aria-pressed={on} onClick={() => setPicked(w.key)}>
                    <small>읽기 {i + 1}</small>
                    {text}
                  </button>
                ) : (
                  <p>{text}</p>
                )}
              </div>
            )
          })}
          <Judge key={word.key} word={word} />
          {koOf(word, votes) === null && <p className="quiet">한국어 뜻은 아직 없다.</p>}
        </div>

        <button
          type="button"
          className={isOpen ? 'word open' : 'word'}
          aria-expanded={isOpen}
          aria-label={`${word.headword}, ${isOpen ? `읽기 ${word.reading}` : '읽기 보기'}`}
          onClick={toggle}
        >
          <span className="v" lang="ja" aria-hidden="true">
            <span className="word-kanji">
              {card.kanji}
              <span key={word.key} className="ruby">
                <span className={word.stem.length > 4 ? 'ruby-text long' : 'ruby-text'}>{word.stem}</span>
              </span>
            </span>
            <span key={word.headword} className="word-tail">
              {word.tail}
            </span>
          </span>
        </button>
      </div>
      <p className="hint quiet" aria-live="polite">
        {isOpen ? <span lang="ja" className="reading">{word.stem}<span className="tail-ink">{word.tail}</span></span> : '읽기를 떠올리고 한자를 누른다'}
      </p>

      {word.example &&
        (word.example.kanaOnly && !isOpen ? (
          <p className="quiet">예문에 읽기가 그대로 나온다. 읽기를 열면 보인다.</p>
        ) : (
          <ExampleLine example={word.example} />
        ))}

      {noted && (
        <label className="memo">
          <span className="sr-only">{card.kanji} 메모</span>
          <input
            value={notes[card.kanji].memo}
            onChange={(e) => writeMemo(card.kanji, e.target.value)}
            maxLength={MEMO_MAX}
            placeholder="한 줄 메모"
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()}
          />
          {!notesSaved && <small role="alert">이 브라우저가 저장을 막아 노트가 남지 않는다.</small>}
        </label>
      )}

      {sameSound.length > 0 && (
        <section className="same">
          <h2>소리가 같은 다른 한자</h2>
          <ul>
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
              <span className="v tail-ink" lang="ja">
                {g[0].tail}
              </span>
            </button>
          )
        })}
      </div>
    </main>
  )
}
