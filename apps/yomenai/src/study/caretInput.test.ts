// 커서 앞쪽만 가나로 바꾸는 규칙 — 찾기에서 중간을 고칠 때 값과 커서가 어긋나지 않게 (2026-12-29)
import { describe, expect, it } from 'vitest'
import { convertAtCaret } from './caretInput.ts'

/** `こka|き` 처럼 커서를 `|` 로 적는다 */
const at = (marked: string): string => {
  const caret = marked.indexOf('|')
  const r = convertAtCaret(marked.replace('|', ''), caret)
  return `${r.value.slice(0, r.caret)}|${r.value.slice(r.caret)}`
}

describe('convertAtCaret', () => {
  it('맨 뒤에서는 전체를 바꾼다', () => {
    expect(at('kouki|')).toBe('こうき|')
    expect(at('こうk|')).toBe('こうk|')
  })

  it('중간에서는 커서 앞만 바꾸고 커서는 바뀐 글자 뒤에 선다', () => {
    expect(at('こka|き')).toBe('こか|き')
    expect(at('こkya|き')).toBe('こきゃ|き')
    expect(at('こtta|き')).toBe('こった|き')
  })

  it('중간의 n 하나는 아직 바꾸지 않는다 — 뒤에 모음이 올 수 있다', () => {
    expect(at('こn|き')).toBe('こn|き')
    expect(at('こna|き')).toBe('こな|き')
    expect(at('こnn|き')).toBe('こん|き')
  })

  it('한자와 커서 뒤는 그대로 둔다', () => {
    expect(at('交|渉')).toBe('交|渉')
    expect(at('|kか')).toBe('|kか')
  })
})
