// 앱이 그리는 로마자 자판 — 아이폰은 마지막에 쓴 키보드를 띄워 한글 자판이 먼저 나온다. 배열과 누르는 느낌은 요메나이의 `RomajiKeypad.tsx` 와 같다
import { useEffect, useRef, useState } from 'react'
import { keyFeedback } from '../keyFeedback.ts'
import { canExtend } from '../romaji.ts'
import { useSettings, type Settings } from '../settings.ts'

/** compact 는 일본어 읽기에 쓰지 않는 l·q·v·x 를 뺀 것이다 */
const LAYOUTS: Record<Settings['layout'], readonly string[]> = {
  qwerty: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  compact: ['wertyuiop', 'asdfghjk', 'zcbnm'],
}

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
      // 입력칸에 치는 것은 입력칸이 받는다
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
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

/** 키의 가장자리에서 이만큼(px) 안에 닿으면 이웃 키를 누르려던 것일 수 있다 */
const EDGE = 10
/** 이 시간(ms) 안에 이어서 누르면 같은 키를 거듭 친 것으로 본다 */
const REPEAT = 300
/** 바로 앞에 누른 글자와 그 시각. 문제가 바뀌어도 이어진다 */
let last = { ch: '', at: 0 }

/** 가장자리를 눌렀으면 이웃 키와 견주어 음절이 되는 쪽을 고른다 */
function resolve(ch: string, text: string, e: React.PointerEvent): string {
  const el = e.currentTarget
  const box = el.getBoundingClientRect()
  const side = e.clientX - box.left < EDGE ? el.previousElementSibling : box.right - e.clientX < EDGE ? el.nextElementSibling : null
  const other = e.pointerType === 'touch' && side instanceof HTMLElement ? side.dataset.ch : undefined
  let key = ch
  if (other) {
    const [here, there] = [canExtend(text, ch), canExtend(text, other)]
    if (there && (!here || (last.ch === other && e.timeStamp - last.at < REPEAT))) key = other
  }
  last = { ch: key, at: e.timeStamp }
  return key
}

/** `text` 는 지금까지 친 글자다. 두 키 사이를 눌렀을 때 음절이 되는 쪽을 고르는 데 쓴다 */
export function Keypad({ text, onKey, onBack }: Pick<KeypadActions, 'onKey' | 'onBack'> & { text: string }) {
  const { layout } = useSettings()
  const [pressed, setPressed] = useState<string | null>(null)
  const rows = LAYOUTS[layout]
  const wide = layout === 'qwerty'

  // 누르는 순간 넣는다. click 은 손을 뗄 때 와서 늦게 느껴진다. detail 이 0 인 click 은 보조 기술이 보낸 것이다
  const press = (act: (e?: React.PointerEvent) => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      keyFeedback()
      act(e)
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) act()
    },
  })
  const release = () => setPressed(null)
  const letter = (ch: string) => (
    <button
      key={ch}
      type="button"
      data-ch={ch}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      {...press((e) => {
        const key = e ? resolve(ch, text, e) : ch
        if (e) setPressed(key)
        onKey(key)
      })}
    >
      {ch}
      {pressed === ch && (
        <span className="key-pop" aria-hidden="true">
          {ch}
        </span>
      )}
    </button>
  )
  return (
    <div className="keypad" role="group" aria-label="로마자 자판">
      {rows.map((row, i) => (
        <div key={row} className="keypad-row">
          {wide && i > 0 && <span className={i === 1 ? 'key-half' : 'key-shift'} />}
          {[...row].map(letter)}
          {wide && i === 1 && <span className="key-half" />}
          {i === rows.length - 1 && (
            <button type="button" className="wide" aria-label="지우기" {...press(onBack)}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
