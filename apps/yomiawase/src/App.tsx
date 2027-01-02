// 기록을 기다렸다가 주소에 맞는 화면을 고르는 뼈대
import { useLayoutEffect, useRef, useState } from 'react'
import { useRoute } from './route.ts'
import { kindOf, type Kind } from './state.ts'
import { load, useFailed, useSnapshot } from './store.ts'
import { KanjiView } from './views/KanjiView.tsx'
import { MapView } from './views/MapView.tsx'

export type Filter = Kind | 'all'

export function App() {
  const snapshot = useSnapshot()
  const failed = useFailed()
  const route = useRoute()
  const [filter, setFilter] = useState<Filter>('all')
  const mapScroll = useRef(0)

  const place = route.view === 'kanji' ? route.kanji : ''
  const ready = snapshot !== null
  // 한자를 보고 돌아오면 지도의 보던 자리로 간다
  useLayoutEffect(() => {
    if (!ready) return
    window.scrollTo(0, place ? 0 : mapScroll.current)
    if (place) return
    const remember = () => {
      // 주소가 먼저 바뀌고 화면이 줄어들며 생기는 스크롤은 적지 않는다
      if (!location.hash.startsWith('#/k/')) mapScroll.current = window.scrollY
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [place, ready])

  if (!snapshot) {
    if (!failed) return <main className="page" aria-busy="true" />
    return (
      <main className="page notice">
        <p>이 브라우저에서 두 앱의 기록을 불러오지 못했어요. 사생활 보호 모드라면 끄고 다시 시도해 주세요.</p>
        <button type="button" className="main-action" onClick={() => void load()}>
          다시 시도
        </button>
      </main>
    )
  }

  const shown = snapshot.entries.filter((e) => filter === 'all' || kindOf(e.state) === filter)
  const entry = route.view === 'kanji' ? snapshot.entries.find((e) => e.card.kanji === route.kanji) : undefined
  if (entry) {
    // 걸러 본 목록에 없는 한자를 주소로 열었으면 전체에서 앞뒤를 찾는다
    const list = shown.includes(entry) ? shown : snapshot.entries
    return <KanjiView key={entry.card.kanji} entry={entry} records={snapshot.records} list={list} />
  }
  return <MapView snapshot={snapshot} filter={filter} onFilter={setFilter} shown={shown} />
}
