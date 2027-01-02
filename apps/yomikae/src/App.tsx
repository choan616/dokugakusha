// 사전을 받아 주소에 맞는 화면을 고르는 뼈대
import { useCallback, useEffect, useState } from 'react'
import { applyUpdate, useUpdateReady } from './appUpdate.ts'
import type { Dict } from './dict/types.ts'
import { loadLog } from './logStore.ts'
import { useRoute } from './route.ts'
import { Browse } from './views/Browse.tsx'
import { CardView } from './views/Card.tsx'
import { ChoicePractice } from './views/ChoicePractice.tsx'
import { Diagnose } from './views/Diagnose.tsx'
import { Find } from './views/Find.tsx'
import { NotesView } from './views/Notes.tsx'
import { Practice } from './views/Practice.tsx'
import { Report } from './views/Report.tsx'
import { SettingsView } from './views/SettingsView.tsx'
import { Train } from './views/Train.tsx'
import { Review } from './views/Review.tsx'

export function App() {
  const updateReady = useUpdateReady()
  return (
    <>
      {updateReady && (
        <div className="update" role="status">
          <span>새 버전이 준비됐어요.</span>
          <button type="button" className="text-button strong" onClick={applyUpdate}>
            바꾸기
          </button>
        </div>
      )}
      <Screen />
    </>
  )
}

function Screen() {
  const [dict, setDict] = useState<Dict | null>(null)
  const [failed, setFailed] = useState(false)
  /** 카드를 보고 돌아왔을 때 검색 결과가 남아 있게 여기서 들고 있는다 */
  const [query, setQuery] = useState('')
  const route = useRoute()

  const load = useCallback(() => {
    const words = fetch(`${import.meta.env.BASE_URL}dict/words.json`).then((r) =>
      r.ok ? (r.json() as Promise<Dict>) : Promise.reject(new Error(String(r.status))),
    )
    // 기록이 오기 전에 연습을 짜면 이미 푼 말이 새 말로 나온다
    Promise.all([words, loadLog()])
      .then(([d]) => setDict(d))
      .catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])
  const retry = () => {
    setFailed(false)
    load()
  }

  // 화면이 바뀌면 맨 위에서 시작한다. 카드 안에서 꼬리만 바꿀 때는 그대로 둔다
  const place = route.view === 'card' ? `card${route.headword[0]}` : route.view === 'review' ? `review${route.kanji}` : route.view
  // 새 크롬에서는 스크롤 함수가 Promise 를 돌려준다. 그대로 반환하면 정리 함수로 불려 화면이 죽는다
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [place])

  if (failed) {
    return (
      <main className="page notice">
        <p>사전을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</p>
        <button type="button" className="text-button strong" onClick={retry}>
          다시 시도
        </button>
      </main>
    )
  }
  if (!dict) return <main className="page" aria-busy="true" />
  if (route.view === 'card') return <CardView key={route.headword[0]} dict={dict} headword={route.headword} />
  if (route.view === 'review') return <Review key={route.kanji} dict={dict} kanji={route.kanji} />
  if (route.view === 'notes') return <NotesView dict={dict} list={route.list} />
  if (route.view === 'practice') {
    const { of } = route
    if (of.kind === 'tail' || of.kind === 'sound') return <ChoicePractice key={of.kind} dict={dict} kind={of.kind} />
    return <Practice key={JSON.stringify(of)} dict={dict} of={of} />
  }
  if (route.view === 'train') return <Train dict={dict} />
  if (route.view === 'browse') return <Browse key={JSON.stringify(route.of)} dict={dict} of={route.of} />
  if (route.view === 'settings') return <SettingsView dict={dict} />
  if (route.view === 'report') return <Report dict={dict} />
  if (route.view === 'diagnose') return <Diagnose dict={dict} />
  return <Find dict={dict} query={query} onQuery={setQuery} />
}
