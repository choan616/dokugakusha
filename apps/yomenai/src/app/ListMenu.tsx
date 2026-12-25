// 누르면 바로 아래에 목록이 열리는 버튼 — 카드의 묶음 알약과 단어장의 「볼 묶음」이 같이 쓴다 (2026-12-25)
//
// 모달이 아니다. 바깥을 누르거나 Escape 면 닫힌다.
import { useEffect, useRef, useState, type RefObject } from 'react'

export function ListMenu({
  current,
  items,
  label,
  className,
  buttonRef,
  onPick,
  extra,
}: {
  /** 지금 고른 항목 */
  current: string
  /** 고를 수 있는 항목 전부. `value` 가 키다 */
  items: readonly { value: string; text: string }[]
  /** 버튼의 접근성 이름 */
  label: string
  /** 버튼 모양 */
  className: string
  buttonRef?: RefObject<HTMLButtonElement | null>
  /** 지금 것과 다른 항목을 골랐을 때만 부른다 */
  onPick: (value: string) => void
  /** 목록 끝에 붙는 한 가지 일 */
  extra?: { text: string; onClick: () => void }
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const ownButton = useRef<HTMLButtonElement>(null)
  const button = buttonRef ?? ownButton
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    // 목록이 열리면 지금 항목(없으면 첫 항목)에 포커스를 둔다
    const on = menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    ;(on ?? menu.current?.querySelector<HTMLElement>('[role^="menuitem"]'))?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, button])

  const move = (dir: 1 | -1 | 'first' | 'last') => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    if (all.length === 0) return
    const at = all.indexOf(document.activeElement as HTMLElement)
    const next = dir === 'first' ? 0 : dir === 'last' ? all.length - 1 : (at + dir + all.length) % all.length
    all[next]?.focus()
  }

  return (
    <span className="tag-pick" ref={root}>
      <button
        ref={button}
        type="button"
        className={`${className} tag-pick-btn`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="tag-pick-text">{items.find((i) => i.value === current)?.text ?? current}</span>
      </button>
      {open && (
        <div
          ref={menu}
          className="tag-menu"
          role="menu"
          aria-label="묶음"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') move(1)
            else if (e.key === 'ArrowUp') move(-1)
            else if (e.key === 'Home') move('first')
            else if (e.key === 'End') move('last')
            else if (e.key === 'Tab') setOpen(false)
            else return
            if (e.key !== 'Tab') e.preventDefault()
          }}
        >
          {items.map((i) => (
            <button
              key={i.value}
              type="button"
              role="menuitemradio"
              aria-checked={i.value === current}
              tabIndex={-1}
              onClick={() => {
                setOpen(false)
                if (i.value !== current) onPick(i.value)
                button.current?.focus()
              }}
            >
              {i.text}
            </button>
          ))}
          {extra && (
            <button type="button" role="menuitem" className="tag-menu-rename" tabIndex={-1} onClick={extra.onClick}>
              {extra.text}
            </button>
          )}
        </div>
      )}
    </span>
  )
}
