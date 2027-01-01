// 앱이 그리는 로마자 자판 — 아이폰은 마지막에 쓴 키보드를 띄워 한글 자판이 먼저 나온다. 요메나이와 같은 방식이다
import { useEffect, useRef } from 'react'

/** 일본어 읽기에 쓰는 글자만 둔다 */
const ROWS = ['wertyuiop', 'asdfghjk', 'zcbnm']

export interface KeypadActions {
  onKey: (ch: string) => void
  onBack: () => void
  onEnter: () => void
}

/** 물리 키보드. 한글 상태여도 자리로 읽으므로 그대로 로마자가 된다 */
export function usePhysicalKeys(actions: KeypadActions) {
  const latest = useRef(actions)
  useEffect(() => {
    latest.current = actions
  })
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const letter = /^Key([A-Z])$/.exec(e.code)?.[1]
      if (letter) latest.current.onKey(letter.toLowerCase())
      else if (e.key === 'Backspace') latest.current.onBack()
      // 단추나 링크에 초점이 있으면 그것이 눌리게 둔다
      else if (e.key === 'Enter' && !e.repeat && !(e.target as Element).closest('a, button')) latest.current.onEnter()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onDown)
    return () => window.removeEventListener('keydown', onDown)
  }, [])
}

export function Keypad({ onKey, onBack }: Pick<KeypadActions, 'onKey' | 'onBack'>) {
  // 누르는 순간 넣는다. click 은 손을 뗄 때 와서 늦게 느껴진다. detail 이 0 인 click 은 보조 기술이 보낸 것이다
  const press = (act: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      act()
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) act()
    },
  })
  return (
    <div className="keypad" role="group" aria-label="로마자 자판">
      {ROWS.map((row, i) => (
        <div key={row} className="keypad-row">
          {[...row].map((ch) => (
            <button key={ch} type="button" {...press(() => onKey(ch))}>
              {ch}
            </button>
          ))}
          {i === ROWS.length - 1 && (
            <button type="button" className="wide" aria-label="지우기" {...press(onBack)}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
