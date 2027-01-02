// 이름은 왼쪽, 값은 오른쪽에 놓는 한 줄 — 설정과 카드, 목록 끝의 이동 줄이 함께 쓴다
import type { ReactNode } from 'react'

/** href 가 있으면 이동하는 줄, 없으면 누르는 줄이다. 이동하는 줄에만 꺾쇠가 붙는다 */
export function Row({ label, value, href, disabled, onClick }: { label: string; value?: ReactNode; href?: string; disabled?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <span>{label}</span>
      {value !== undefined && <span className="row-value">{value}</span>}
    </>
  )
  return href ? (
    <a href={href} className="row go">
      {inner}
    </a>
  ) : (
    <button type="button" className="row" disabled={disabled} onClick={onClick}>
      {inner}
    </button>
  )
}

export function PickRow<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <label className="row pick-row">
      <span>{label}</span>
      <select value={options.findIndex(([v]) => v === value)} onChange={(e) => onPick(options[Number(e.target.value)][0])}>
        {options.map(([v, text], i) => (
          <option key={String(v)} value={i}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

/** 평소에는 접어 두는 긴 설명 */
export function MoreRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details>
      <summary className="row">{label}</summary>
      <div className="more quiet">{children}</div>
    </details>
  )
}
