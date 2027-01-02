// 첫 화면 — 검색창 하나와 오늘의 한자 하나
import { useDeferredValue, useMemo, useState } from 'react'
import type { Dict, KanjiCard } from '../dict/types.ts'
import { isReviewable, koOf, voteOf } from '../review.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { useNotes } from '../notesStore.ts'
import { savedWords } from '../notes.ts'
import { DIAGNOSE_HREF, NOTES_HREF, PRACTICE_HREF, REPORT_HREF, cardHref, reviewHref } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { search, type Hit } from '../search.ts'
import { kanjiOfDay } from '../today.ts'
import { useVotes } from '../votes.ts'
import { usePool } from './usePool.ts'

/** 홈 화면에 설치한 앱으로 열었는가. 사파리는 옛 방식으로만 알려 주는 판이 있다 */
const installed =
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function Find({ dict, query, onQuery }: { dict: Dict; query: string; onQuery: (q: string) => void }) {
  const votes = useVotes()
  const notes = useNotes()
  const noteCount = useMemo(() => savedWords(notes, dict.cards).length, [notes, dict])
  const pool = usePool(dict)
  const diagnosed = useDiagnosis() !== null
  const log = useLog()
  const [now] = useState(() => Date.now())
  const due = useMemo(() => countDue(pool, replay(log), endOfDay(now)), [pool, log, now])
  const q = useDeferredValue(query)
  const found = useMemo(() => search(dict, q, (w) => koOf(w, votes)), [dict, q, votes])
  const drafts = useMemo(() => dict.cards.flatMap((c) => c.words).filter(isReviewable), [dict])
  const seen = drafts.filter((w) => voteOf(w, votes)).length

  return (
    <main className="page find">
      <search>
        <label htmlFor="q" className="sr-only">
          한자, 가나, 한국어 뜻으로 찾기
        </label>
        <input
          id="q"
          type="search"
          className="find-input"
          placeholder="한자, 가나, 뜻"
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

      <footer className="foot">
        {q.trim() === '' && (
          <a href={diagnosed ? PRACTICE_HREF : DIAGNOSE_HREF} className="main-action">
            {diagnosed ? '읽기 연습' : '수준 진단 시작'}
            {diagnosed && due > 0 && <small>복습할 말 {due}</small>}
          </a>
        )}
        <nav className="links">
          <a href={diagnosed ? REPORT_HREF : PRACTICE_HREF} className="text-button strong">
            {diagnosed ? '리포트' : '읽기 연습'}
          </a>
          <a href={NOTES_HREF} className="text-button strong">
            단어장{noteCount > 0 && ` ${noteCount}`}
          </a>
          {drafts.length > 0 && (
            <a href={reviewHref()} className="text-button strong">
              뜻 검수 {seen}/{drafts.length}
            </a>
          )}
        </nav>
        {!installed && (
          <details>
            <summary>홈 화면에 설치</summary>
            <p>
              아이폰은 사파리의 공유 단추에서 「홈 화면에 추가」를 누른다. 안드로이드는 크롬 메뉴의 「홈 화면에 추가」다. 설치한
              앱은 연결이 없어도 열린다.
            </p>
            <p>
              아이폰에서는 설치한 앱과 사파리의 저장소가 다르다. 여기서 남긴 기록은 「단어장」에서 파일로 내보내 설치한
              앱에서 불러온다.
            </p>
          </details>
        )}
        <details>
          <summary>데이터 출처</summary>
          <p>
            단어와 영어 뜻은 JMdict, 상용한자 구분은 KANJIDIC2다. Electronic Dictionary Research and Development Group의
            자료이며 CC BY-SA 4.0으로 쓴다. 예문은 Tatoeba의 문장이며 CC BY 2.0으로 쓴다. 문장 번호는 예문 옆에 있다. 글꼴은
            Noto Serif JP다(SIL Open Font License 1.1).
          </p>
          <p>{dict.source} 판</p>
        </details>
      </footer>
    </main>
  )
}

function Today({ dict }: { dict: Dict }) {
  const [card] = useState<KanjiCard>(() => kanjiOfDay(dict.cards, new Date()))
  const tails = [...new Map(card.words.map((w) => [w.headword, w])).values()]
  const stems = new Set(card.words.map((w) => w.stem)).size
  return (
    <section className="today" aria-labelledby="today-title">
      <h1 id="today-title">오늘의 한자</h1>
      <a href={cardHref(tails[0].headword)} className="today-card">
        <span className="today-kanji" lang="ja">
          {card.kanji}
        </span>
        <span className="today-tails" lang="ja" aria-label={tails.map((w) => w.headword).join(', ')}>
          {tails.map((w) => (
            <span key={w.key} className="v tail-ink" aria-hidden="true">
              {w.tail}
            </span>
          ))}
        </span>
      </a>
      <p className="quiet">
        꼬리 {tails.length}개, 한자 읽기 {stems}가지
      </p>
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
