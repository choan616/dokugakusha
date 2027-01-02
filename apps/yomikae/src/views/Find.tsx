// 첫 화면 — 검색창 하나와 오늘의 한자 하나
import { useDeferredValue, useMemo, useState } from 'react'
import type { Dict, KanjiCard } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { DIAGNOSE_HREF, PRACTICE_HREF, cardHref } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { search, type Hit } from '../search.ts'
import { kanjiOfDay } from '../today.ts'
import { useVotes } from '../votes.ts'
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
        <Today dict={dict} />
      ) : (
        <section aria-label="찾은 한자">
          {found.hits.map((h) => (
            <HitRow key={h.card.kanji} hit={h} koText={(w) => koOf(w, votes)} />
          ))}
          {found.missing.length > 0 && (
            <p className="quiet">
              <span lang="ja">{found.missing.join('・')}</span> 카드는 없다. 이 사전에는 한자 하나에 가나 꼬리가 붙는 말만 있다.
            </p>
          )}
          {found.hits.length === 0 && found.missing.length === 0 && (
            <p className="quiet">찾은 말이 없다. 책에서 본 말이면 한자 한 글자만 넣어도 된다.</p>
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

function Today({ dict }: { dict: Dict }) {
  const [card] = useState<KanjiCard>(() => kanjiOfDay(dict.cards, new Date()))
  const tails = [...new Map(card.words.map((w) => [w.headword, w])).values()]
  const stems = new Set(card.words.map((w) => w.stem)).size
  return (
    <section className={tails.length > 4 ? 'today many' : 'today'} aria-labelledby="today-title">
      <div>
        <h1 id="today-title">오늘의 한자</h1>
        <p className="quiet">
          꼬리 {tails.length}개
          <br />
          읽기 {stems}가지
        </p>
      </div>
      <a href={cardHref(tails[0].headword)} className="today-card" aria-label={`${card.kanji}, ${tails.map((w) => w.headword).join(', ')}`}>
        <span className="today-kanji" lang="ja">
          {card.kanji}
        </span>
        <span className="today-tails" lang="ja">
          {tails.map((w) => (
            <span key={w.key} className="v tail-ink">
              {w.tail}
            </span>
          ))}
        </span>
      </a>
    </section>
  )
}

function HitRow({ hit, koText }: { hit: Hit; koText: (w: Hit['words'][number]) => string | null }) {
  return (
    <article className="hit">
      <h2 lang="ja">{hit.card.kanji}</h2>
      <ul>
        {hit.words.map((w) => {
          const ko = koText(w)
          return (
            <li key={w.key}>
              <a href={cardHref(w.headword)}>
                <span className="hit-word" lang="ja">
                  {hit.card.kanji}
                  <span className="tail-ink">{w.tail}</span>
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
