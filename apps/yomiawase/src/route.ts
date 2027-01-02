// 주소의 # 뒤를 화면으로 바꾼다. 휴대폰의 뒤로 가기가 그대로 듣는다
import { useMemo, useSyncExternalStore } from 'react'

export type Route = { view: 'map' } | { view: 'kanji'; kanji: string }

export function parseRoute(hash: string): Route {
  try {
    const [view, kanji] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
    if (view === 'k' && kanji) return { view: 'kanji', kanji: [...kanji][0] }
  } catch {
    // 깨진 주소는 지도로 간다
  }
  return { view: 'map' }
}

export const kanjiHref = (kanji: string) => `#/k/${encodeURIComponent(kanji)}`

/** 세 앱은 같은 주소 아래 나란히 있다 */
const SITE = '/dokugakusha'
export const YOMENAI_URL = `${SITE}/yomenai/`
export const YOMIKAE_URL = `${SITE}/yomikae/`
export const YOMIKAE_DIAGNOSE_URL = `${YOMIKAE_URL}#/diagnose`
export const yomikaeCardUrl = (headword: string) => `${YOMIKAE_URL}#/k/${encodeURIComponent(headword)}`

const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f)
  return () => window.removeEventListener('hashchange', f)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return useMemo(() => parseRoute(hash), [hash])
}
