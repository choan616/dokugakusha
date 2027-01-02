// 다시보기 — 틀린 말이나 단어장의 말을 채점 없이 한 장씩 넘겨 본다. 넘김은 브라우저의 스크롤 스냅이 한다
import { useMemo, useState } from 'react'
import type { Dict } from '../dict/types.ts'
import { useLog } from '../logStore.ts'
import { MISTAKE } from '../mistakes.ts'
import { savedWords } from '../notes.ts'
import { useNotes } from '../notesStore.ts'
import { wrongWords } from '../report.ts'
import { koOf } from '../review.ts'
import { REPORT_HREF, cardHref, notesHref, type BrowseOf } from '../route.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { WordStand } from './WordStand.tsx'

export function Browse({ dict, of }: { dict: Dict; of: BrowseOf }) {
  const log = useLog()
  const notes = useNotes()
  const votes = useVotes()
  const [at, setAt] = useState(0)
  const items = useMemo(
    () =>
      of.kind === 'list'
        ? savedWords(notes, dict.cards, of.name ?? undefined).map(({ card, word }) => ({ card, word, answers: [] as string[] }))
        : wrongWords(dict, log, of.type ?? undefined),
    [dict, log, notes, of],
  )
  const title = of.kind === 'list' ? (of.name ?? '단어장') : of.type ? MISTAKE[of.type].name : '틀린 말'

  return (
    <main className="page browse">
      <nav className="bar">
        <a href={of.kind === 'list' ? notesHref(of.name) : REPORT_HREF} className="text-button">
          {of.kind === 'list' ? '단어장' : '리포트'}
        </a>
        <span className="quiet">
          {title} {items.length > 0 && `${Math.min(at + 1, items.length)} / ${items.length}`}
        </span>
      </nav>
      {items.length === 0 ? (
        <p>넘겨 볼 말이 없다.</p>
      ) : (
        <ul
          className="track"
          tabIndex={0}
          aria-label={title}
          onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {items.map(({ card, word, answers }) => {
            const others = card.words.filter((w) => w.stem !== word.stem)
            return (
              <li key={word.key}>
                <div className={`stage quiz done${word.tail.length > 3 ? ' long' : ''}`}>
                  <div className="senses">
                    <p>{koOf(word, votes) ?? <span lang="en">{word.en.join(', ')}</span>}</p>
                    {answers.length > 0 && (
                      <p className="quiet">
                        내가 낸 답 <s lang="ja">{answers.join('・')}</s>
                      </p>
                    )}
                    <SpeakButton reading={word.reading} />
                  </div>
                  <a className="word" href={cardHref(word.headword)} aria-label={`${word.headword}, 읽기 ${word.reading}`}>
                    <WordStand word={word} ruby={word.stem} />
                  </a>
                </div>
                {others.length > 0 && (
                  <ul className="pair" lang="ja">
                    {others.slice(0, 3).map((w) => (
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
                    ))}
                  </ul>
                )}
                {word.example && <ExampleLine example={word.example} />}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
