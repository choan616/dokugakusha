// 검수 모드 — 뜻 검수를 이 기기에서 열지. 요메나이(app/reviewMode.ts)와 같은 방식이다
//
// 인증이 아니라 정돈이다. 판정은 파일을 사전에 반영할 때만 모두에게 닿으므로, 보통 학습자에게 검수 도구를 보이지 않는 것까지가 목적이다.
import { useRef } from 'react'
import { createStore } from './store.ts'

const store = createStore<boolean>('yomikae:reviewMode', false)
export const useReviewMode = store.use
export const setReviewMode = (on: boolean) => store.update(() => on)

/** 실수로 열리지 않을 만큼 길게 누른다 */
const HOLD_MS = 1200

/** 길게 누르면 검수 모드가 열리는 자리에 붙인다 */
export function useUnlock() {
  const timer = useRef<number | undefined>(undefined)
  const end = () => window.clearTimeout(timer.current)
  return {
    onPointerDown: () => {
      timer.current = window.setTimeout(() => setReviewMode(true), HOLD_MS)
    },
    onPointerUp: end,
    onPointerLeave: end,
    onPointerCancel: end,
  }
}
