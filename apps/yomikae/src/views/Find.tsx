// 첫 화면 — 검색창 하나와 오늘의 한자 하나
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { DIAGNOSE_HREF, PRACTICE_HREF, cardHref } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { search, type Hit } from '../search.ts'
import { kanjiOfDay } from '../today.ts'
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
  const tails = card.words.filter((w, i, all) => all.findIndex((x) => x.headword === w.headword) === i)
  // 生 처럼 꼬리가 많으면 뜻을 빼고 꼬리만 모은다
  const many = tails.length > 4
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    // 많으면 간격을 줄여 오래 기다리지 않게 한다
    if (box.current) rise(box.current, many ? 2600 / tails.length : 850)
  }, [many, tails.length])
  return (
    <section className={many ? 'today many' : 'today'} aria-labelledby="today-title">
      <h1 id="today-title" className="quiet">
        오늘의 한자
      </h1>
      <a
        href={cardHref(tails[0].headword)}
        className="today-card"
        aria-label={`${card.kanji}, ${tails.map((w) => w.headword).join(', ')}`}
      >
        <span className="today-kanji" lang="ja">
          {card.kanji}
        </span>
        <span className="today-tails" ref={box}>
          {tails.map((w) => (
            <span key={w.key}>
              <span lang="ja" className="tail-ink">
                {w.tail}
              </span>
              {!many && <small>{koText(w)?.split(',')[0]}</small>}
            </span>
          ))}
        </span>
      </a>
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
