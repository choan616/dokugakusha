// 문제를 푸는 화면의 윗줄 — 나가는 길과 얼마나 왔는지
import { TRAIN_HREF } from '../route.ts'

export function SessionBar({ at, total, label }: { at?: number; total?: number; label?: string }) {
  const counting = at !== undefined && total !== undefined
  return (
    <div>
      <nav className="bar">
        <a href={TRAIN_HREF} className="text-button">
          연습
        </a>
        <span className="quiet">{label ?? (counting && `${at + 1} / ${total}`)}</span>
      </nav>
      {counting && (
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${(100 * at) / total}%` }} />
        </div>
      )}
    </div>
  )
}
