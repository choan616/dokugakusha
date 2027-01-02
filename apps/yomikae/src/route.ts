// 주소의 # 뒤를 화면으로 바꾼다 — 휴대폰의 뒤로 가기가 그대로 듣고, 카드마다 주소가 생긴다
import { useMemo, useSyncExternalStore } from 'react'
import { MISTAKE, type Mistake } from './mistakes.ts'

/** all 은 오늘의 연습, again 은 아직 못 읽는 말, list 는 단어장의 말(name 이 null 이면 모든 책) */
export type ReadingOf = { kind: 'all' } | { kind: 'again' } | { kind: 'list'; name: string | null }
/** tail 은 꼬리 고르기, sound 는 소리가 같은 말 */
export type PracticeOf = ReadingOf | { kind: 'tail' } | { kind: 'sound' }
export type BrowseOf = { kind: 'wrong'; type: Mistake | null } | { kind: 'list'; name: string | null }

export type Route =
  | { view: 'find' }
  | { view: 'card'; headword: string }
  | { view: 'review'; kanji: string | null }
  | { view: 'train' }
  | { view: 'notes'; list: string | null }
  | { view: 'practice'; of: PracticeOf }
  | { view: 'browse'; of: BrowseOf }
  | { view: 'diagnose' }
  | { view: 'report' }
  | { view: 'settings' }

export function parseRoute(hash: string): Route {
  let parts: string[]
  try {
    parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  } catch {
    return { view: 'find' }
  }
  if (parts[0] === 'k' && parts[1]) return { view: 'card', headword: parts[1] }
  if (parts[0] === 'review') return { view: 'review', kanji: parts[1] || null }
  if (parts[0] === 'notes') return { view: 'notes', list: parts[1] || null }
  const name = parts[2] || null
  if (parts[0] === 'practice') {
    return { view: 'practice', of: parts[1] === 'list' ? { kind: 'list', name } : { kind: parts[1] === 'again' || parts[1] === 'tail' || parts[1] === 'sound' ? parts[1] : 'all' } }
  }
  if (parts[0] === 'browse') {
    if (parts[1] === 'list') return { view: 'browse', of: { kind: 'list', name } }
    return { view: 'browse', of: { kind: 'wrong', type: parts[1] in MISTAKE ? (parts[1] as Mistake) : null } }
  }
  if (parts[0] === 'train') return { view: 'train' }
  if (parts[0] === 'diagnose') return { view: 'diagnose' }
  if (parts[0] === 'settings') return { view: 'settings' }
  if (parts[0] === 'report') return { view: 'report' }
  return { view: 'find' }
}

export const NOTES_HREF = '#/notes'
export const TRAIN_HREF = '#/train'
export const PRACTICE_HREF = '#/practice'
export const AGAIN_HREF = '#/practice/again'
export const TAIL_HREF = '#/practice/tail'
export const SOUND_HREF = '#/practice/sound'
const withName = (base: string, name: string | null) => (name === null ? base : `${base}/${encodeURIComponent(name)}`)
export const notesHref = (name: string | null) => withName(NOTES_HREF, name)
export const practiceListHref = (name: string | null) => withName('#/practice/list', name)
export const browseListHref = (name: string | null) => withName('#/browse/list', name)
export const browseWrongHref = (type?: Mistake) => (type ? `#/browse/${type}` : '#/browse')
export const DIAGNOSE_HREF = '#/diagnose'
export const REPORT_HREF = '#/report'
export const SETTINGS_HREF = '#/settings'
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

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return useMemo(() => parseRoute(hash), [hash])
}
