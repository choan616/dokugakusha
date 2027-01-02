// 기기 키보드로 읽기를 치는 입력칸 — 설정에서 「기기 키보드」를 고른 손가락 기기에만 나온다. 받아쓰기와 음성 입력이 이 길로 들어온다
import { useEffect, useRef } from 'react'
import { typeText } from '../romaji.ts'

/** 키보드가 올라오면 보이는 높이에 화면을 맞춘다. 아이폰은 키보드가 떠도 dvh 가 줄지 않아 문제가 위로 밀려난다 */
function useVisibleHeight() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    const fit = () => {
      root.style.setProperty('--visible', `${Math.round(view.height)}px`)
      if (window.scrollY > 0 && document.body.scrollHeight <= view.height + 1) window.scrollTo(0, 0)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      root.style.removeProperty('--visible')
    }
  }, [])
}

export function KanaInput({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  useVisibleHeight()
  useEffect(() => input.current?.focus(), [])
  return (
    <input
      ref={input}
      className="find-input kana-input"
      type="text"
      name="reading"
      // 영문 키보드를 부른다. 한자 변환 줄이 뜨지 않고, 이메일이나 이름으로 여겨 채워 넣지도 않는다
      inputMode="url"
      lang="en"
      autoCapitalize="none"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      placeholder="읽는 법 (히라가나)"
      aria-label="읽기 입력"
      value={value}
      onChange={(e) => {
        // 커서 앞쪽만 바꾼다. 가운데에 친 n 이 뒤의 글자 때문에 바로 ん 이 되지 않게 한다
        const el = e.target
        const at = el.selectionEnd ?? el.value.length
        const head = typeText(el.value.slice(0, at))
        const next = head + el.value.slice(at)
        if (next !== el.value) {
          el.value = next
          el.setSelectionRange(head.length, head.length)
        }
        onChange(next)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
        e.preventDefault()
        if (!e.repeat) onEnter()
      }}
    />
  )
}
