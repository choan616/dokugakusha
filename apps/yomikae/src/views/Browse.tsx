// 다시보기 — 틀린 말이나 단어장의 말을 채점 없이 한 장씩 넘겨 본다. 넘김은 브라우저의 스크롤 스냅이 한다
import { useMemo, useState } from 'react'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { useLog } from '../logStore.ts'
import { MISTAKE } from '../mistakes.ts'
import { savedWords } from '../notes.ts'
import { useNotes } from '../notesStore.ts'
import { wrongWords } from '../report.ts'
import { koOf } from '../review.ts'
import { REPORT_HREF, cardHref, notesHref, type BrowseOf } from '../route.ts'
import { useSettings } from '../settings.ts'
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
        <p>아직 다시 볼 게 없어요.</p>
      ) : (
        <ul
          className="track"
          tabIndex={0}
          aria-label={title}
          onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {items.map(({ card, word, answers }) => (
            <Slide key={word.key} card={card} word={word} answers={answers} ko={koOf(word, votes)} />
          ))}
        </ul>
      )}
    </main>
  )
}

function Slide({ card, word, answers, ko }: { card: KanjiCard; word: Word; answers: readonly string[]; ko: string | null }) {
  const { cover } = useSettings()
  const [open, setOpen] = useState(false)
  const shown = open || !cover
  const others = card.words.filter((w) => w.stem !== word.stem)
  const stand = <WordStand word={word} ruby={shown ? word.stem : ''} />
  return (
    <li>
      <div className={`stage quiz${shown ? ' done' : ''}`}>
        {shown ? (
          <a className="word" href={cardHref(word.headword)} aria-label={`${word.headword}, 읽기 ${word.reading}`}>
            {stand}
          </a>
        ) : (
          <button type="button" className="word" aria-label={`${word.headword}, 읽기 보기`} onClick={() => setOpen(true)}>
            {stand}
          </button>
        )}
        <div className="senses">
          <p>{ko ?? <span lang="en">{word.en.join(', ')}</span>}</p>
          {answers.length > 0 && (
            <p className="quiet">
              내가 낸 답 <s lang="ja">{answers.join('・')}</s>
            </p>
          )}
          {shown && <SpeakButton reading={word.reading} />}
        </div>
      </div>
      {!shown && <p className="quiet">읽기를 떠올린 뒤 한자를 눌러 보세요.</p>}
      {shown && others.length > 0 && (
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
      {word.example && (shown || !word.example.kanaOnly) && <ExampleLine example={word.example} hide={shown ? undefined : word.headword[0]} />}
    </li>
  )
}
