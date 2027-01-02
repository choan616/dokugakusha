// 설정 — 화면 모양, 연습, 소리, 백업, 데이터 출처
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { backupFilename, fromBackup, toBackup } from '../backup.ts'
import type { Dict } from '../dict/types.ts'
import { canVibrate } from '../keyFeedback.ts'
import { useLog } from '../logStore.ts'
import { absorb, collect } from '../records.ts'
import { isReviewable, voteOf } from '../review.ts'
import { setReviewMode, useReviewMode, useUnlock } from '../reviewMode.ts'
import { reviewHref } from '../route.ts'
import { saveFile } from '../saveFile.ts'
import { RANGE, setSetting, useSettings } from '../settings.ts'
import { canSpeak, listVoices, onVoices, speak } from '../speech.ts'
import { driveReady, prepareDrive } from '../sync/drive.ts'
import { backUp, useLastBackup, useSync } from '../sync/run.ts'
import { useVotes } from '../votes.ts'
import { MoreRow, PickRow, RangeRow, Row, SwitchRow } from './Row.tsx'
import { TabBar } from './TabBar.tsx'

/** 홈 화면에 설치한 앱으로 열었는가. 사파리는 옛 방식으로만 알려 주는 판이 있다 */
const installed =
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function SettingsView({ dict }: { dict: Dict }) {
  const s = useSettings()
  const votes = useVotes()
  const reviewing = useReviewMode()
  const unlock = useUnlock()
  const drafts = useMemo(() => dict.cards.flatMap((c) => c.words).filter(isReviewable), [dict])
  const judged = drafts.filter((w) => voteOf(w, votes)).length
  return (
    <main className="page tabbed settings">
      <h1>설정</h1>

      <section>
        {/* 이 제목을 길게 누르면 검수 모드가 열린다. 눈에 띄는 표시는 두지 않는다 */}
        <h2 className="unlock" {...unlock}>
          화면
        </h2>
        <div className="box">
          <PickRow
            label="밝기"
            value={s.theme}
            options={[['system', '기기에 맞춤'], ['light', '밝게'], ['dark', '어둡게']] as const}
            onPick={(v) => setSetting('theme', v)}
          />
          <RangeRow label="글자 크기" value={s.scale} {...RANGE.scale} show={(v) => `${v}%`} onCommit={(v) => setSetting('scale', v)} />
          <SwitchRow label="예문에 읽기 달기" on={s.ruby} onToggle={(v) => setSetting('ruby', v)} />
        </div>
      </section>

      <section>
        <h2>연습</h2>
        <div className="box">
          <RangeRow label="문제 수" value={s.kanji} {...RANGE.kanji} show={(v) => `${v * 2}개`} onCommit={(v) => setSetting('kanji', v)} />
          <SwitchRow label="처음 보는 말 먼저 익히기" on={s.meet} onToggle={(v) => setSetting('meet', v)} />
          <SwitchRow label="다시보기에서 읽기 가리기" on={s.cover} onToggle={(v) => setSetting('cover', v)} />
        </div>
      </section>

      <section>
        <h2>입력</h2>
        <div className="box">
          <PickRow label="키보드" value={s.keyboard} options={[['app', '앱 자판'], ['system', '기기 키보드']] as const} onPick={(v) => setSetting('keyboard', v)} />
          <PickRow label="자판 배열" value={s.layout} options={[['qwerty', 'QWERTY 26키'], ['compact', '간결 22키']] as const} onPick={(v) => setSetting('layout', v)} />
          <PickRow
            label="자판 입력 피드백"
            value={s.feedback}
            options={[['off', '없음'], ['sound', '소리'], ['haptic', '진동', !canVibrate]] as const}
            onPick={(v) => setSetting('feedback', v)}
          />
        </div>
        <p className="row-note">
          받아쓰기·음성 입력은 기기 키보드로 해요. 배열과 피드백은 앱 자판에만 적용돼요. {canVibrate ? '무음이면 소리는 안 나요.' : '이 기기는 진동을 못 써요.'}
        </p>
      </section>

      {canSpeak && (
        <section>
          <h2>소리</h2>
          <div className="box">
            <RangeRow label="빠르기" value={s.rate} {...RANGE.rate} show={(v) => `${v.toFixed(2)}배`} onCommit={(v) => setSetting('rate', v)} />
            <Voice value={s.voice} />
            <Row label="들어보기" value={<span lang="ja">あせる</span>} onClick={() => speak('あせる')} />
          </div>
        </section>
      )}

      <BackupSection />

      {reviewing && (
        <section>
          <h2>검수</h2>
          <div className="box">
            <Row label="뜻 검수" value={`${drafts.length}개 중 ${judged}개`} href={reviewHref()} />
            <SwitchRow label="검수 모드" on onToggle={setReviewMode} />
          </div>
        </section>
      )}

      <section>
        <h2>앱 정보</h2>
        <div className="box">
          {!installed && (
            <MoreRow label="홈 화면에 설치">
              <p>아이폰은 사파리의 공유 단추에서, 안드로이드는 크롬 메뉴에서 「홈 화면에 추가」를 눌러 주세요. 설치한 앱은 인터넷이 없어도 열려요.</p>
              <p>아이폰은 설치한 앱과 사파리의 저장소가 달라요. 여기서 남긴 기록은 위의 백업으로 옮겨 주세요.</p>
            </MoreRow>
          )}
          <MoreRow label="데이터 출처">
            <p>
              단어와 영어 뜻은 JMdict({dict.source.replace('JMdict ', '')} 판), 상용한자 구분과 음독은 KANJIDIC2예요. Electronic Dictionary Research and
              Development Group의 자료이며 CC BY-SA 4.0으로 써요.
            </p>
            <p>예문은 Tatoeba의 문장이며 CC BY 2.0으로 써요. 문장 번호는 한자 카드의 예문 아래에 있어요. 읽기와 한국어 해석은 이 앱에서 붙인 초안이에요.</p>
            <p>글꼴은 Noto Sans JP와 Pretendard를 줄인 것이에요(SIL Open Font License 1.1).</p>
          </MoreRow>
        </div>
      </section>
      <TabBar at="settings" />
    </main>
  )
}

/** 음성 목록은 브라우저가 늦게 채운다 */
function Voice({ value }: { value: string }) {
  const count = useSyncExternalStore(onVoices, () => listVoices().length)
  if (count < 2) return null
  const options = [['', '자동'], ...listVoices().map((v) => [v.id, v.label])] as [string, string][]
  return <PickRow label="음성" value={options.some(([id]) => id === value) ? value : ''} options={options} onPick={(v) => setSetting('voice', v)} />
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
    if (await saveFile(name, toBackup(collect()), 'application/json')) setNote(`${name} 로 내보냈어요.`)
  }
  const importFile = async (file: File) => {
    const b = fromBackup(await file.text())
    if (!b) return setNote('yomikae에서 내보낸 파일이 아니에요.')
    const n = await absorb(b)
    setNote(`단어장 ${n.notes}개, 판정 ${n.votes}개, 답 기록 ${n.events}개를 새로 합쳤어요.`)
  }

  // 백업한 뒤에 푼 것이 있을 때만 알린다
  const behind = last !== null && since > 0 ? `백업한 뒤에 푼 답 ${since}개는 아직 안 올렸어요.` : null
  return (
    <section>
      <h2>백업</h2>
      <div className="box">
        {driveReady && (
          <Row
            label="Google Drive 동기화"
            value={sync.running ? '동기화 중…' : last === null ? '아직 안 했어요' : WHEN.format(last)}
            disabled={sync.running}
            onClick={() => void backUp()}
          />
        )}
        <Row label="파일로 내보내기" onClick={() => void exportAll()} />
        <Row label="파일 불러오기" onClick={() => fileInput.current?.click()} />
      </div>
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
      <p className="row-note" role={sync.failed ? 'alert' : undefined} aria-live="polite">
        {note ?? sync.message ?? behind ?? '기록은 이 기기에만 있어요. 불러오면 지금 것과 합쳐요.'}
      </p>
    </section>
  )
}
