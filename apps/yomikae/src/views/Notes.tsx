// 내 노트 — 담은 한자와 메모의 목록, 파일로 내보내기와 불러오기
import { useMemo, useRef, useState } from 'react'
import { backupFilename, fromBackup, toBackup } from '../backup.ts'
import type { Dict } from '../dict/types.ts'
import { listNotes, mergeNotes } from '../notes.ts'
import { updateNotes, useNotes, useNotesSaved } from '../notesStore.ts'
import { updateDiagnosis, updateLog, useDiagnosis, useLog } from '../logStore.ts'
import { mergeLog } from '../quiz.ts'
import { cardHref } from '../route.ts'
import { saveFile } from '../saveFile.ts'
import { setVotes, useVotes } from '../votes.ts'

export function NotesView({ dict }: { dict: Dict }) {
  const notes = useNotes()
  const votes = useVotes()
  const log = useLog()
  const diagnosis = useDiagnosis()
  const saved = useNotesSaved()
  const [note, setNote] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const cards = useMemo(() => new Map(dict.cards.map((c) => [c.kanji, c])), [dict])
  const list = listNotes(notes)
  const total = Object.keys(notes).length

  const exportAll = async () => {
    const name = backupFilename(new Date())
    if (await saveFile(name, toBackup({ notes, votes, log, diagnosis }), 'application/json')) setNote(`${name} 로 내보냈다.`)
  }

  const importFile = async (file: File) => {
    const b = fromBackup(await file.text())
    if (!b) {
      setNote('yomikae에서 내보낸 파일이 아니다.')
      return
    }
    updateNotes((mine) => mergeNotes(mine, b.notes))
    updateLog((mine) => mergeLog(mine, b.log))
    updateDiagnosis((mine) => ((mine?.at ?? 0) >= (b.diagnosis?.at ?? 0) ? mine : b.diagnosis))
    // 판정에는 때가 없다. 이 기기에서 이미 남긴 판정을 지키고 없는 것만 채운다
    const missing = Object.entries(b.votes).filter(([k]) => !votes[k])
    setVotes(Object.fromEntries(missing))
    setNote(`노트 ${Object.keys(b.notes).length}개, 새 판정 ${missing.length}개, 답 기록 ${b.log.length}개를 합쳤다.`)
  }

  return (
    <main className="page notes">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
      </nav>
      <h1>내 노트</h1>
      {total > 0 ? (
        <p className="big-count">
          {total}
          <small> 지금까지 담은 한자</small>
        </p>
      ) : (
        <p>한자 카드에서 「담기」를 누르면 여기에 모인다.</p>
      )}
      {!saved && <p role="alert">이 브라우저가 저장을 막아 노트가 남지 않는다.</p>}

      <ul className="note-list">
        {list.map(({ kanji, note: n }) => {
          const card = cards.get(kanji)
          if (!card) return null
          const tails = [...new Map(card.words.map((w) => [w.headword, w.tail])).values()]
          return (
            <li key={kanji}>
              <a href={cardHref(card.words[0].headword)}>
                <span className="note-kanji" lang="ja">
                  {kanji}
                </span>
                <span>
                  <span className="note-tails tail-ink" lang="ja">
                    {tails.join('・')}
                  </span>
                  {n.memo !== '' && <span className="note-memo">{n.memo}</span>}
                </span>
              </a>
            </li>
          )
        })}
      </ul>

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
        <p className="quiet">노트와 뜻 판정, 답 기록은 이 기기에만 있다. 파일에는 모두 담기고, 불러오면 지금 것과 합친다.</p>
        <p className="quiet" aria-live="polite">
          {note}
        </p>
      </section>
    </main>
  )
}
