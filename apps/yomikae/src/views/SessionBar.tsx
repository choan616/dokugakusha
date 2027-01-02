// 문제를 푸는 화면의 윗줄 — 나가는 길과 얼마나 왔는지. 요메나이처럼 한 줄에 놓는다
import { TRAIN_HREF } from '../route.ts'

export function SessionBar({ at, total, label }: { at?: number; total?: number; label?: string }) {
  const counting = at !== undefined && total !== undefined
  return (
    <nav className="bar session">
      <a href={TRAIN_HREF} className="close" aria-label="연습으로 나가기" />
      {counting && (
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${(100 * at) / total}%` }} />
        </div>
      )}
      <span className="quiet">{label ?? (counting && `${at + 1} / ${total}`)}</span>
    </nav>
  )
}
