// 설정 — 화면 모양, 연습, 소리, 백업, 데이터 출처
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { backupFilename, fromBackup, toBackup } from '../backup.ts'
import type { Dict } from '../dict/types.ts'
import { useLog } from '../logStore.ts'
import { absorb, collect } from '../records.ts'
import { isReviewable, voteOf } from '../review.ts'
import { reviewHref } from '../route.ts'
import { saveFile } from '../saveFile.ts'
import { setSetting, useSettings, type Settings } from '../settings.ts'
import { canSpeak, listVoices, onVoices, speak } from '../speech.ts'
import { driveReady, prepareDrive } from '../sync/drive.ts'
import { backUp, useLastBackup, useSync } from '../sync/run.ts'
import { useVotes } from '../votes.ts'
import { TabBar } from './TabBar.tsx'

/** 홈 화면에 설치한 앱으로 열었는가. 사파리는 옛 방식으로만 알려 주는 판이 있다 */
const installed =
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function SettingsView({ dict }: { dict: Dict }) {
  const s = useSettings()
  const votes = useVotes()
  const drafts = useMemo(() => dict.cards.flatMap((c) => c.words).filter(isReviewable), [dict])
  const judged = drafts.filter((w) => voteOf(w, votes)).length
  const pick = <K extends keyof Settings>(key: K, label: string, options: readonly (readonly [Settings[K], string])[]) => (
    <Choice label={label} value={s[key]} options={options} onPick={(v) => setSetting(key, v)} />
  )
  return (
    <main className="page tabbed settings">
      <h1>설정</h1>

      <section>
        <h2>화면</h2>
        {pick('theme', '밝기', [['system', '기기에 맞춤'], ['light', '밝게'], ['dark', '어둡게']])}
        {pick('scale', '글자 크기', [['sm', '작게'], ['md', '보통'], ['lg', '크게']])}
      </section>

      <section>
        <h2>연습</h2>
        {pick('kanji', '한 번에 푸는 양', [[3, '6문제'], [5, '10문제'], [10, '20문제']])}
        {pick('cover', '다시보기의 읽기', [[true, '가려 둠'], [false, '바로 보임']])}
      </section>

      {canSpeak && (
        <section>
          <h2>소리</h2>
          {pick('rate', '빠르기', [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']])}
          <Voice value={s.voice} />
          <button type="button" className="text-button strong" onClick={() => speak('あせる')}>
            들어 보기
          </button>
        </section>
      )}

      <BackupSection />

      {drafts.length > 0 && (
        <section>
          <h2>한국어 뜻</h2>
          <p className="quiet">번역 초안이다. 맞는지 보고 고칠 수 있다. 지금까지 {drafts.length}개 중 {judged}개를 보았다.</p>
          <a href={reviewHref()} className="text-button strong">
            뜻 검수
          </a>
        </section>
      )}

      {!installed && (
        <section>
          <h2>홈 화면에 설치</h2>
          <p className="quiet">
            아이폰은 사파리의 공유 단추에서 「홈 화면에 추가」를 누른다. 안드로이드는 크롬 메뉴의 「홈 화면에 추가」다. 설치한
            앱은 연결이 없어도 열린다.
          </p>
          <p className="quiet">
            아이폰에서는 설치한 앱과 사파리의 저장소가 다르다. 여기서 남긴 기록은 위의 백업으로 옮긴다.
          </p>
        </section>
      )}

      <section>
        <h2>데이터 출처</h2>
        <p className="quiet">
          단어와 영어 뜻은 JMdict, 상용한자 구분과 음독은 KANJIDIC2다. Electronic Dictionary Research and Development Group의
          자료이며 CC BY-SA 4.0으로 쓴다. 예문은 Tatoeba의 문장이며 CC BY 2.0으로 쓴다. 문장 번호는 한자 카드의 예문 아래에 있다. 글꼴은 Noto
          Serif JP다(SIL Open Font License 1.1).
        </p>
        <p className="quiet">{dict.source} 판</p>
      </section>
      <TabBar at="settings" />
    </main>
  )
}

function Choice<T extends string | number | boolean>(props: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      <span className="quiet">{props.label}</span>
      <div className="books">
        {props.options.map(([v, text]) => (
          <button key={String(v)} type="button" aria-pressed={v === props.value} onClick={() => props.onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** 음성 목록은 브라우저가 늦게 채운다 */
function Voice({ value }: { value: string }) {
  const count = useSyncExternalStore(onVoices, () => listVoices().length)
  if (count < 2) return null
  return (
    <label className="book-picker">
      <span className="quiet">음성</span>
      <select value={value} onChange={(e) => setSetting('voice', e.target.value)}>
        <option value="">알아서 고름</option>
        {listVoices().map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </select>
    </label>
  )
}

const WHEN = new Intl.DateTimeFormat('ko', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function BackupSection() {
  const log = useLog()
  const sync = useSync()
  const last = useLastBackup()
  const [note, setNote] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const since = log.filter((e) => e.at > (last ?? 0)).length

  useEffect(() => {
    if (driveReady) prepareDrive().catch(() => {})
  }, [])

  const exportAll = async () => {
    const name = backupFilename(new Date())
    if (await saveFile(name, toBackup(collect()), 'application/json')) setNote(`${name} 로 내보냈다.`)
  }
  const importFile = async (file: File) => {
    const b = fromBackup(await file.text())
    if (!b) return setNote('yomikae에서 내보낸 파일이 아니다.')
    const n = await absorb(b)
    setNote(`새로 합친 것은 단어장 ${n.notes}개, 판정 ${n.votes}개, 답 기록 ${n.events}개다.`)
  }

  return (
    <section className="backup">
      <h2>백업</h2>
      <p className="quiet">기록은 이 기기에만 있다. 백업에는 단어장, 뜻 판정, 답 기록이 모두 담기고, 불러오면 지금 것과 합친다.</p>
      {driveReady && (
        <>
          <button type="button" className="text-button strong" disabled={sync.running} onClick={() => void backUp()}>
            {sync.running ? '백업하는 중' : 'Google Drive와 맞추기'}
          </button>
          <p className="quiet" role={sync.failed ? 'alert' : undefined} aria-live="polite">
            {sync.message ?? (last === null ? '아직 백업하지 않았다.' : `${WHEN.format(last)}에 백업했다.${since > 0 ? ` 그 뒤에 푼 답 ${since}개.` : ''}`)}
          </p>
        </>
      )}
      <div className="links">
        <button type="button" className="text-button strong" onClick={() => void exportAll()}>
          파일로 내보내기
        </button>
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
      <p className="quiet" aria-live="polite">
        {note}
      </p>
    </section>
  )
}
