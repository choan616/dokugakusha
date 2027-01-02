// 첫 화면 — 검색창 하나와 오늘의 한자 하나
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { DIAGNOSE_HREF, PRACTICE_HREF, cardHref } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { search, type Hit } from '../search.ts'
import { dayFrom, kanjiOfDay, tailPages } from '../today.ts'
import { useVotes } from '../votes.ts'
import { calm, rise } from './rise.ts'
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

/** 한자는 제자리에 두고 꼬리만 옆으로 넘긴다. 넘김은 손가락을 따라오도록 브라우저의 스크롤에 맡긴다 */
function Today({ dict, koText }: { dict: Dict; koText: (w: Word) => string | null }) {
  const [card] = useState<KanjiCard>(() => kanjiOfDay(dict.cards, dayFrom(location.search, new Date())))
  const pages = useMemo(() => tailPages(card.words), [card])
  const [at, setAt] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const firstPage = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (firstPage.current) rise(firstPage.current, 850)
  }, [card])
  const width = () => firstPage.current!.parentElement!.offsetWidth
  const turnTo = (i: number) => track.current?.scrollTo({ left: i * width(), behavior: calm() ? 'auto' : 'smooth' })
  return (
    <section className="today" aria-labelledby="today-title">
      <h1 id="today-title" className="quiet">
        오늘의 한자
      </h1>
      <div className="today-card">
        <div className="today-track" ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / width()))}>
          <div className="today-row">
            {/* 같은 곳으로 가는 링크가 옆 장에 있어 읽어 주는 기기에는 숨긴다 */}
            <a href={cardHref(pages[at][0].headword)} className="today-kanji" lang="ja" aria-hidden="true" tabIndex={-1}>
              {card.kanji}
            </a>
            {pages.map((page, p) => (
              <a
                key={p}
                href={cardHref(page[0].headword)}
                className="today-page"
                aria-label={`${card.kanji}, ${page.map((w) => w.headword).join(', ')}`}
                onFocus={() => turnTo(p)}
              >
                <span className="today-tails" ref={p === 0 ? firstPage : undefined}>
                  {page.map((w, i) => (
                    <span key={w.key} style={{ '--i': i } as CSSProperties}>
                      <span lang="ja" className="tail-ink">
                        {w.tail}
                      </span>
                      <small>{koText(w)?.split(',')[0]}</small>
                    </span>
                  ))}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
      {pages.length > 1 && (
        <div className="dots" role="group" aria-label="꼬리 넘기기">
          {pages.map((_, p) => (
            <button key={p} type="button" aria-label={`${pages.length}장 중 ${p + 1}장`} aria-current={p === at || undefined} onClick={() => turnTo(p)} />
          ))}
        </div>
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
