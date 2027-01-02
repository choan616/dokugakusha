// 첫 화면 — 검색창 하나와 오늘의 한자 하나
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { DIAGNOSE_HREF, PRACTICE_HREF, cardHref } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { search, type Hit } from '../search.ts'
import { kanjiOfDay, splitTails } from '../today.ts'
import { useVotes } from '../votes.ts'
import { rise } from './rise.ts'
import { TabBar } from './TabBar.tsx'
import { usePool } from './usePool.ts'

export function Find({ dict, query, onQuery }: { dict: Dict; query: string; onQuery: (q: string) => void }) {
  const votes = useVotes()
  const pool = usePool(dict)
  const diagnosed = useDiagnosis() !== null
  const log = useLog()
  const [now] = useState(() => Date.now())
  const due = useMemo(() => countDue(pool, replay(log), endOfDay(now)), [pool, log, now])
  const q = useDeferredValue(query)
  const found = useMemo(() => search(dict, q, (w) => koOf(w, votes)), [dict, q, votes])

  return (
    <main className="page tabbed find">
      <search>
        <label htmlFor="q" className="sr-only">
          한자, 가나, 한국어 뜻으로 찾기
        </label>
        <input
          id="q"
          type="search"
          className="find-input"
          placeholder="한자, 가나, 뜻으로 찾기"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
        />
      </search>

      {q.trim() === '' ? (
        <Today dict={dict} koText={(w) => koOf(w, votes)} />
      ) : (
        <section aria-label="찾은 한자">
          {found.hits.map((h) => (
            <HitRow key={h.card.kanji} hit={h} koText={(w) => koOf(w, votes)} />
          ))}
          {found.missing.length > 0 && (
            <p className="quiet">
              <span lang="ja">{found.missing.join('・')}</span> 카드는 없어요. 이 사전에는 한자 하나에 가나 꼬리가 붙는 말만 있어요.
            </p>
          )}
          {found.hits.length === 0 && found.missing.length === 0 && (
            <p className="quiet">찾은 말이 없어요. 책에서 본 말이면 한자 한 글자만 넣어도 돼요.</p>
          )}
        </section>
      )}

      {q.trim() === '' && (
        <a href={diagnosed ? PRACTICE_HREF : DIAGNOSE_HREF} className="main-action">
          {diagnosed ? '읽기 연습' : '수준 진단 시작'}
          {diagnosed && due > 0 && <small>복습할 말 {due}</small>}
        </a>
      )}
      <TabBar at="find" />
    </main>
  )
}

function Today({ dict, koText }: { dict: Dict; koText: (w: Word) => string | null }) {
  const [card] = useState<KanjiCard>(() => kanjiOfDay(dict.cards, new Date()))
  const { first, more } = useMemo(() => splitTails(card.words), [card])
  const [opened, setOpened] = useState(0)
  const shown = more.slice(0, opened)
  const left = more.slice(opened).flat().length
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (box.current) rise(box.current, 850)
  }, [card])
  const tail = (w: Word, i: number, late = false) => (
    <span key={w.key} className={late ? 'in-turn' : undefined} style={late ? ({ '--i': i } as CSSProperties) : undefined}>
      <span lang="ja" className="tail-ink">
        {w.tail}
      </span>
      <small>{koText(w)?.split(',')[0]}</small>
    </span>
  )
  return (
    <section className={more.length > 0 ? 'today has-more' : 'today'} aria-labelledby="today-title">
      <h1 id="today-title" className="quiet">
        오늘의 한자
      </h1>
      <a
        href={cardHref(first[0].headword)}
        className="today-card"
        aria-label={`${card.kanji}, ${[...first, ...shown.flat()].map((w) => w.headword).join(', ')}`}
      >
        <span className="today-kanji" lang="ja">
          {card.kanji}
        </span>
        <span className="today-tails" ref={box}>
          {first.map((w, i) => tail(w, i))}
        </span>
        {opened > 0 && (
          <span className="today-tails today-rest">{shown.map((step) => step.map((w, i) => tail(w, i, true)))}</span>
        )}
      </a>
      {more.length > 0 && (
        <button type="button" className="text-button" aria-expanded={opened > 0} onClick={() => setOpened(left > 0 ? opened + 1 : 0)}>
          {left > 0 ? `더 보기 (${left}개 남음)` : '접기'}
        </button>
      )}
    </section>
  )
}

function HitRow({ hit, koText }: { hit: Hit; koText: (w: Hit['words'][number]) => string | null }) {
  return (
    <article className="box hit">
      <h2 lang="ja">{hit.card.kanji}</h2>
      <ul>
        {hit.words.map((w) => {
          const ko = koText(w)
          return (
            <li key={w.key}>
              <a href={cardHref(w.headword)}>
                <span className="hit-word tail-ink" lang="ja">
                  <span className="sr-only">{hit.card.kanji}</span>
                  {w.tail}
                </span>
                {ko ? <span>{ko}</span> : <span lang="en" className="en">{w.en.slice(0, 2).join(', ')}</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </article>
  )
}
