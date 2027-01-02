// 단어장 — 담은 말과 메모를 책별로 보고 연습한다
import { useMemo, useState } from 'react'
import type { Dict } from '../dict/types.ts'
import { DEFAULT_LIST, listNames, savedWords } from '../notes.ts'
import { rename, useNotes, useNotesSaved } from '../notesStore.ts'
import { useLog } from '../logStore.ts'
import { koOf } from '../review.ts'
import { browseListHref, cardHref, notesHref, practiceListHref, replaceHash } from '../route.ts'
import { replay } from '../schedule.ts'
import { useVotes } from '../votes.ts'
import { NameInput } from './BookPicker.tsx'
import { TabBar } from './TabBar.tsx'

export function NotesView({ dict, list }: { dict: Dict; list: string | null }) {
  const notes = useNotes()
  const votes = useVotes()
  const log = useLog()
  const saved = useNotesSaved()
  const [renaming, setRenaming] = useState(false)
  const names = listNames(notes)
  const states = useMemo(() => replay(log), [log])
  const words = useMemo(() => savedWords(notes, dict.cards, list ?? undefined), [notes, dict, list])
  const known = words.filter(({ word }) => states.get(word.key)?.missed === false).length
  const show = (name: string | null) => replaceHash(notesHref(name))

  return (
    <main className="page tabbed notes">
      <h1>단어장</h1>
      {names.length > 1 && (
        <div className="books" role="group" aria-label="책 고르기">
          {[null, ...names].map((n) => (
            <button key={n ?? ''} type="button" aria-pressed={n === list} onClick={() => show(n)}>
              {n ?? '모두'}
            </button>
          ))}
        </div>
      )}
      {words.length > 0 ? (
        <>
          <div className="summary">
            <p className="lead">
              {words.length}개 중 {known}개를 읽는다.
            </p>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${(100 * known) / words.length}%` }} />
            </div>
          </div>
          <div className="actions">
            <a href={practiceListHref(list)} className="main-action">
              이 말로 연습하기
            </a>
            <a href={browseListHref(list)} className="main-action plain">
              넘겨 보기
            </a>
            {list !== null && list !== DEFAULT_LIST && !renaming && (
              <button type="button" className="text-button strong" onClick={() => setRenaming(true)}>
                책 이름 바꾸기
              </button>
            )}
          </div>
          {renaming && list !== null && (
            <NameInput
              initial={list}
              label="책 이름"
              onDone={(name) => {
                setRenaming(false)
                if (name === '' || name === list) return
                rename(list, name)
                show(name)
              }}
            />
          )}
        </>
      ) : (
        <p>{list === null ? '한자 카드에서 「담기」를 누르면 여기에 모인다. 담은 말은 연습에 먼저 나온다.' : '이 책에 담은 말이 없다.'}</p>
      )}
      {!saved && <p role="alert">이 브라우저가 저장을 막아 단어장이 남지 않는다.</p>}

      <section className="same">
        <ul>
          {words.map(({ word: w, note: n }) => (
            <li key={w.key}>
              <a href={cardHref(w.headword)}>
                <span className="hit-word" lang="ja">
                  {w.headword[0]}
                  <span className="tail-ink">{w.tail}</span>
                </span>
                <span>
                  {koOf(w, votes) ?? <span lang="en">{w.en.slice(0, 2).join(', ')}</span>}
                  {n.memo !== '' && <small className="note-memo">{n.memo}</small>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <TabBar at="notes" />
    </main>
  )
}
