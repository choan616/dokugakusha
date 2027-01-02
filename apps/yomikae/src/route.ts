// 주소의 # 뒤를 화면으로 바꾼다 — 휴대폰의 뒤로 가기가 그대로 듣고, 카드마다 주소가 생긴다
import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'find' }
  | { view: 'card'; headword: string }
  | { view: 'review'; kanji: string | null }
  | { view: 'notes' }
  | { view: 'practice' }
  | { view: 'diagnose' }
  | { view: 'report' }

export function parseRoute(hash: string): Route {
  let parts: string[]
  try {
    parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  } catch {
    return { view: 'find' }
  }
  if (parts[0] === 'k' && parts[1]) return { view: 'card', headword: parts[1] }
  if (parts[0] === 'review') return { view: 'review', kanji: parts[1] || null }
  if (parts[0] === 'notes') return { view: 'notes' }
  if (parts[0] === 'practice') return { view: 'practice' }
  if (parts[0] === 'diagnose') return { view: 'diagnose' }
  if (parts[0] === 'report') return { view: 'report' }
  return { view: 'find' }
}

export const NOTES_HREF = '#/notes'
export const PRACTICE_HREF = '#/practice'
export const DIAGNOSE_HREF = '#/diagnose'
export const REPORT_HREF = '#/report'
export const cardHref = (headword: string) => `#/k/${encodeURIComponent(headword)}`
export const reviewHref = (kanji?: string) => (kanji ? `#/review/${encodeURIComponent(kanji)}` : '#/review')

/** 같은 카드 안에서 꼬리만 바꿀 때 쓴다. 뒤로 가기가 꼬리를 하나씩 되짚지 않는다 */
export function replaceHash(href: string) {
  history.replaceState(null, '', href)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f)
  return () => window.removeEventListener('hashchange', f)
}

export const useRoute = (): Route => parseRoute(useSyncExternalStore(subscribe, () => location.hash))
