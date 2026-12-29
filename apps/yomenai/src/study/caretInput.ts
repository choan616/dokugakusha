// 앱 자판이 입력창의 커서 자리에 넣고 지우는 도우미 — 학습 화면(KanaInput)과 찾기(Search)가 같이 쓴다
import { toKana } from 'wanakana'
import { trailingRomaji } from './romajiPrefix.ts'

/**
 * 자판 버튼이 누른 글자를 입력창에 넣는다. 값을 직접 대입하지 않고 `execCommand` 로 넣는 이유는
 * **가나 변환이 input 이벤트에서 일어나기 때문**이다 — 대입은 이벤트를 안 내서 로마자가 그대로 남는다.
 * execCommand 는 네이티브 beforeinput/input 을 내고 캐럿 위치도 알아서 옮긴다.
 * 실패하면(지원 안 하는 환경) 같은 자리를 직접 바꾸고 합성 이벤트를 낸다
 */
export function typeInto(el: HTMLInputElement, text: string): void {
  el.focus()
  if (document.execCommand('insertText', false, text)) return
  const [start, end] = selection(el)
  replace(el, text, start, end, 'insertText')
}

/** 고른 부분이 있으면 그것을, 없으면 커서 앞 한 글자를 지운다 */
export function deleteBack(el: HTMLInputElement): void {
  el.focus()
  if (document.execCommand('delete')) return
  const [start, end] = selection(el)
  const before = [...el.value.slice(0, start)].at(-1) ?? ''
  replace(el, '', start === end ? start - before.length : start, end, 'deleteContentBackward')
}

function selection(el: HTMLInputElement): [number, number] {
  const end = el.selectionEnd ?? el.value.length
  return [el.selectionStart ?? end, end]
}

function replace(el: HTMLInputElement, text: string, start: number, end: number, inputType: string): void {
  // `el.value = …` 로 넣으면 React 가 이미 아는 값으로 보고 onChange 를 안 부른다
  el.setRangeText(text, start, end, 'end')
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data: text || null }))
}

/** 커서 바로 앞에 아직 가나로 안 바뀌고 남은 로마자 — 자판이 다음 글자를 고르는 근거다 */
export function romajiBeforeCaret(el: HTMLInputElement): string {
  return trailingRomaji(el.value.slice(0, selection(el)[0]))
}

/**
 * 커서 **앞쪽만** 가나로 바꾼다. 값 전체를 바꾸면 중간에 친 `n` 이 뒤의 가나 때문에 곧장 ん 이 되어
 * な 를 칠 수 없다(`こn|き` → `こんき`). 바뀐 뒤의 커서는 바뀐 앞쪽의 끝이다
 */
export function convertAtCaret(value: string, caret: number): { value: string; caret: number } {
  const head = toKana(value.slice(0, caret), { IMEMode: 'toHiragana' })
  return { value: head + value.slice(caret), caret: head.length }
}

/**
 * 입력창의 값을 가나로 바꾸고 커서를 제자리에 둔 뒤 그 값을 돌려준다. 값을 React 가 쥔 입력창에서 쓴다 —
 * 바뀐 값을 React 가 써 넣게 두면 커서가 맨 뒤로 튀므로, 여기서 먼저 써 두고 같은 값을 state 로 넘긴다
 */
export function applyKana(el: HTMLInputElement): string {
  const next = convertAtCaret(el.value, selection(el)[1])
  if (next.value !== el.value) {
    el.value = next.value
    el.setSelectionRange(next.caret, next.caret)
  }
  return next.value
}
