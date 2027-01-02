// 단어장 — 담은 말과 메모를 책별로 보고 연습한다. 파일로 내보내기와 불러오기도 여기 있다
import { useMemo, useRef, useState } from 'react'
import { backupFilename, fromBackup, toBackup } from '../backup.ts'
import type { Dict } from '../dict/types.ts'
import { DEFAULT_LIST, listNames, mergeNotes, savedWords } from '../notes.ts'
import { rename, updateNotes, useNotes, useNotesSaved } from '../notesStore.ts'
import { importEvents, updateDiagnosis, useDiagnosis, useLog } from '../logStore.ts'
import { koOf } from '../review.ts'
import { browseListHref, cardHref, notesHref, practiceListHref, replaceHash } from '../route.ts'
import { saveFile } from '../saveFile.ts'
import { replay } from '../schedule.ts'
import { setVotes, useVotes } from '../votes.ts'
import { NameInput } from './BookPicker.tsx'

export function NotesView({ dict, list }: { dict: Dict; list: string | null }) {
  const notes = useNotes()
  const votes = useVotes()
  const log = useLog()
  const diagnosis = useDiagnosis()
  const saved = useNotesSaved()
  const [note, setNote] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [renaming, setRenaming] = useState(false)
  const names = listNames(notes)
  const states = useMemo(() => replay(log), [log])
  const words = useMemo(() => savedWords(notes, dict.cards, list ?? undefined), [notes, dict, list])
  const known = words.filter(({ word }) => states.get(word.key)?.missed === false).length
  const show = (name: string | null) => replaceHash(notesHref(name))

  const exportAll = async () => {
    const name = backupFilename(new Date())
    if (await saveFile(name, toBackup({ notes, votes, events: log, diagnosis }), 'application/json')) setNote(`${name} 로 내보냈다.`)
  }

  const importFile = async (file: File) => {
    const b = fromBackup(await file.text())
    if (!b) {
      setNote('yomikae에서 내보낸 파일이 아니다.')
      return
    }
    updateNotes((mine) => mergeNotes(mine, b.notes))
    const added = await importEvents(b.events)
    updateDiagnosis((mine) => ((mine?.at ?? 0) >= (b.diagnosis?.at ?? 0) ? mine : b.diagnosis))
    // 판정에는 때가 없다. 이 기기에서 이미 남긴 판정을 지키고 없는 것만 채운다
    const missing = Object.entries(b.votes).filter(([k]) => !votes[k])
    setVotes(Object.fromEntries(missing))
    setNote(`단어장 ${Object.keys(b.notes).length}개, 새 판정 ${missing.length}개, 새 답 기록 ${added}개를 합쳤다.`)
  }

  return (
    <main className="page notes">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
      </nav>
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
          <p className="big-count">
            {known}
            <small> / {words.length} 읽는 말</small>
          </p>
          <div className="links">
            <a href={practiceListHref(list)} className="text-button strong">
              이 말로 연습하기
            </a>
            <a href={browseListHref(list)} className="text-button strong">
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

      <section className="backup">
        <div className="export">
          {[notes, votes, log].some((x) => Object.keys(x).length > 0) && (
            <button type="button" className="text-button strong" onClick={() => void exportAll()}>
              파일로 내보내기
            </button>
          )}
          <button type="button" className="text-button strong" onClick={() => fileInput.current?.click()}>
            파일 불러오기
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void importFile(f)
            }}
          />
        </div>
        <p className="quiet">단어장과 뜻 판정, 답 기록은 이 기기에만 있다. 파일에는 모두 담기고, 불러오면 지금 것과 합친다.</p>
        <p className="quiet" aria-live="polite">
          {note}
        </p>
      </section>
    </main>
  )
}
