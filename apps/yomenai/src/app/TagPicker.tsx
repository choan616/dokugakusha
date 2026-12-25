// 단어장 카드 머리의 묶음 알약 — 눌러서 이 카드를 다른 묶음으로 옮기고, 알약 자리에서 묶음 이름을 바꾼다 (2026-10-13)
//
// 모달이 아니다. 알약 바로 아래에 붙는 목록이고, 바깥을 누르거나 Escape 면 닫힌다.
// 「지금 담는 묶음」(찾기의 + 가 들어갈 곳)은 여기서 안 바꾼다 — 그건 단어장 위의 줄이 한다.
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_LIST } from '../core/types.ts'
import { ListMenu } from './ListMenu.tsx'

export function TagPicker({
  name,
  lists,
  onMove,
  onRename,
}: {
  /** 이 카드가 든 묶음 */
  name: string
  /** 고를 수 있는 묶음 이름 전부 */
  lists: readonly string[]
  /** 이 카드만 다른 묶음으로 옮긴다 */
  onMove: (list: string) => void
  /** 이 묶음 전체의 이름을 바꾼다 */
  onRename: (next: string) => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(name)
  const root = useRef<HTMLSpanElement>(null)
  const pill = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  /** 저장·취소가 한 번 끝난 뒤 따라오는 blur 가 다시 저장하지 않게 한다 */
  const settled = useRef(false)

  // `기본` 은 늘 있어야 하는 자리라 리스트 보기와 같이 이름을 못 바꾼다
  const canRename = name !== DEFAULT_LIST

  // 이름 바꾸는 중 바깥을 누르면 거기서 저장한다.
  // iOS 는 빈 곳을 눌러도 입력이 blur 되지 않는다 — 직접 내려서 저장 경로를 탄다
  useEffect(() => {
    if (!renaming) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) input.current?.blur()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [renaming])

  const finishRename = (save: boolean) => {
    if (settled.current) return
    settled.current = true
    const next = draft.trim()
    if (save && next !== '' && next !== name) onRename(next)
    setRenaming(false)
  }

  if (renaming) {
    return (
      <span className="tag-pick" ref={root}>
        <input
          ref={input}
          className="tag tag-rename"
          value={draft}
          autoFocus
          enterKeyHint="done"
          aria-label={`${name} 묶음 이름`}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => finishRename(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              finishRename(true)
              pill.current?.focus()
            } else if (e.key === 'Escape') {
              finishRename(false)
              // 입력이 사라진 뒤 알약이 다시 서야 포커스를 줄 수 있다
              requestAnimationFrame(() => pill.current?.focus())
            }
          }}
        />
      </span>
    )
  }

  return (
    <ListMenu
      current={name}
      items={lists.map((list) => ({ value: list, text: list }))}
      label={`${name} 묶음 옮기기·이름 바꾸기`}
      className="tag"
      buttonRef={pill}
      onPick={onMove}
      {...(canRename
        ? {
            extra: {
              text: '이름 바꾸기',
              onClick: () => {
                settled.current = false
                setDraft(name)
                setRenaming(true)
              },
            },
          }
        : {})}
    />
  )
}
