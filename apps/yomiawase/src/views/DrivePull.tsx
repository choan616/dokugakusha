// Drive 에서 두 앱의 기록을 가져오는 단추와 그 결과
import { useEffect } from 'react'
import { prepareDrive } from '../drive.ts'
import { pullNow, usePull } from '../pullRun.ts'

const WHEN = new Intl.DateTimeFormat('ko', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Result() {
  const { failed, message } = usePull()
  return (
    <p className="quiet" role={failed ? 'alert' : 'status'} hidden={!message}>
      {message}
    </p>
  )
}

/** 비어 있는 지도의 첫 동작 */
export function PullButton({ hint }: { hint: string }) {
  const { running, message } = usePull()
  // 실패해도 누를 때 다시 받고 그때 알린다
  useEffect(() => void prepareDrive().catch(() => {}), [])
  return (
    <>
      <button type="button" className="main-action" disabled={running} onClick={() => void pullNow()}>
        {running ? '가져오는 중…' : 'Google Drive에서 기록 가져오기'}
      </button>
      {!message && <p className="quiet">{hint}</p>}
      <Result />
    </>
  )
}

/** 지도가 칠해진 뒤에 새 기록을 받는 줄 */
export function PullLine({ at }: { at: number | null }) {
  const { running } = usePull()
  useEffect(() => void prepareDrive().catch(() => {}), [])
  return (
    <section className="pull" aria-label="기록">
      <p className="pull-line">
        <span className="quiet">{at === null ? '이 브라우저에서 푼 기록이에요.' : `${WHEN.format(at)}에 가져왔어요.`}</span>
        <button type="button" className="pill" disabled={running} onClick={() => void pullNow()}>
          {running ? '가져오는 중…' : 'Drive에서 가져오기'}
        </button>
      </p>
      <Result />
    </section>
  )
}
