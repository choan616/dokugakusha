// 이름은 왼쪽, 값은 오른쪽에 놓는 한 줄 — 설정과 카드, 목록 끝의 이동 줄이 함께 쓴다
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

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

export function PickRow<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string, disabled?: boolean])[]; onPick: (v: T) => void }) {
  return (
    <label className="row pick-row">
      <span>{label}</span>
      <select value={options.findIndex(([v]) => v === value)} onChange={(e) => onPick(options[Number(e.target.value)][0])}>
        {options.map(([v, text, disabled], i) => (
          <option key={String(v)} value={i} disabled={disabled}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

/** 켜고 끄는 줄 */
export function SwitchRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: (on: boolean) => void }) {
  return (
    <label className="row">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="switch" checked={on} onChange={(e) => onToggle(e.target.checked)} />
    </label>
  )
}

interface RangeProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  show: (v: number) => string
  onCommit: (v: number) => void
}

/** 밀어서 맞추는 줄. 미는 동안은 값만 보이고 놓을 때 적용한다. 글자 크기를 바로 바꾸면 손가락 아래에서 줄이 움직인다 */
export function RangeRow({ label, value, min, max, step, show, onCommit }: RangeProps) {
  const input = useRef<HTMLInputElement>(null)
  const [moving, setMoving] = useState<number | null>(null)
  const now = moving ?? value
  // React 의 onChange 는 미는 내내 불린다. 놓는 순간은 브라우저의 change 로만 알 수 있다
  useEffect(() => {
    const el = input.current!
    const commit = () => {
      onCommit(el.valueAsNumber)
      setMoving(null)
    }
    el.addEventListener('change', commit)
    return () => el.removeEventListener('change', commit)
  })
  return (
    <label className="row range-row">
      <span>{label}</span>
      <input
        ref={input}
        type="range"
        min={min}
        max={max}
        step={step}
        value={now}
        aria-valuetext={show(now)}
        style={{ '--at': (now - min) / (max - min) } as CSSProperties}
        onChange={(e) => setMoving(e.target.valueAsNumber)}
      />
      <output className="row-value">{show(now)}</output>
    </label>
  )
}

/** 평소에는 접어 두는 긴 설명. 하나를 펼치면 다른 것은 접힌다 */
export function MoreRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details name="more">
      <summary className="row">{label}</summary>
      <div className="more quiet">
        <div>{children}</div>
      </div>
    </details>
  )
}
