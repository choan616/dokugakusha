// 어느 책에서 만난 말인지 고른다. 새 이름을 적으면 그 책이 생긴다
import { useState } from 'react'
import { DEFAULT_LIST, LIST_MAX } from '../notes.ts'

const NEW = '\u0000new'

export function BookPicker({ value, names, onPick }: { value: string; names: readonly string[]; onPick: (name: string) => void }) {
  const [naming, setNaming] = useState(false)
  if (naming) return <NameInput initial="" label="새 책 이름" onDone={(name) => (setNaming(false), name && onPick(name))} />
  return (
    <label className="book-picker">
      <span className="quiet">책</span>
      <select value={value} onChange={(e) => (e.target.value === NEW ? setNaming(true) : onPick(e.target.value))}>
        {[...new Set([DEFAULT_LIST, value, ...names])].map((n) => (
          <option key={n}>{n}</option>
        ))}
        <option value={NEW}>새 책 이름 적기</option>
      </select>
    </label>
  )
}

/** 비우고 마치면 아무것도 바꾸지 않는다 */
export function NameInput({ initial, label, onDone }: { initial: string; label: string; onDone: (name: string) => void }) {
  return (
    <input
      autoFocus
      className="name-input"
      aria-label={label}
      placeholder={label}
      defaultValue={initial}
      maxLength={LIST_MAX}
      autoComplete="off"
      enterKeyHint="done"
      onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()}
      onBlur={(e) => onDone(e.currentTarget.value.trim())}
    />
  )
}
