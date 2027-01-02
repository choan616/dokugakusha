// 리포트 — 어느 단계에서 흔들리는지, 왜 틀리는지, 한자마다 어디까지 읽는지
import { useMemo, useState } from 'react'
import type { Dict } from '../dict/types.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { MISTAKE } from '../mistakes.ts'
import { LEVEL_NAME } from '../quiz.ts'
import { AGAIN_HREF, DIAGNOSE_HREF, PRACTICE_HREF, browseWrongHref, cardHref } from '../route.ts'
import { koOf } from '../review.ts'
import { useVotes } from '../votes.ts'
import { ENOUGH, buildReport } from '../report.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { usePool } from './usePool.ts'

const WEAK_SHOWN = 5
/** 아직 못 읽는 한자도 알아볼 수 있는 진하기 */
const MAP_FLOOR = 45

export function Report({ dict }: { dict: Dict }) {
  const log = useLog()
  const diagnosis = useDiagnosis()
  const votes = useVotes()
  const pool = usePool(dict)
  const [now] = useState(() => Date.now())
  const { r, today, week } = useMemo(() => {
    const states = replay(log)
    const due = countDue(pool, states, endOfDay(now))
    return { r: buildReport(dict, pool, log, states, now), today: due, week: countDue(pool, states, endOfDay(now, 7)) - due }
  }, [dict, pool, log, now])

  const shaky = r.levels.find((l) => l.seen >= ENOUGH && l.correct / l.seen < 0.8)
  const judged = r.levels.some((l) => l.seen >= ENOUGH)
  const top = Math.max(1, ...r.mistakes.map((m) => m.count))

  return (
    <main className="page report">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
        <a href={DIAGNOSE_HREF} className="text-button">
          {diagnosis ? '다시 진단' : '수준 진단'}
        </a>
      </nav>

      <section>
        <h1>리포트</h1>
        <p className="big-count">
          {r.everRight}
          <small> / {r.total} 지금까지 맞힌 말</small>
        </p>
        <p className="quiet">
          오늘 복습할 말 {today}개, 앞으로 한 주에 {week}개
        </p>
      </section>

      <section>
        <h2>단계</h2>
        <p className="lead">
          {shaky ? `「${LEVEL_NAME[shaky.level]}」에서 흔들린다.` : judged ? '지금까지 푼 단계는 안정되어 있다.' : '아직 판정할 만큼 풀지 않았다.'}
        </p>
        <ul className="levels">
          {r.levels.map((l) => (
            <li key={l.level}>
              <span>{LEVEL_NAME[l.level]}</span>
              <span className="quiet">{l.seen === 0 ? '풀지 않음' : `최근 ${l.seen}개 중 ${l.correct}개`}</span>
              <span className="meter" aria-hidden="true">
                <span style={{ width: l.seen > 0 ? `${(100 * l.correct) / l.seen}%` : 0 }} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      {r.mistakes.length > 0 && (
        <section>
          <h2>왜 틀리는가</h2>
          <ul className="mistakes">
            {r.mistakes.map((m) => (
              <li key={m.type}>
                <a href={browseWrongHref(m.type)} className="inline-link">
                  {MISTAKE[m.type].name}
                </a>
                <span className="quiet">{m.count}번</span>
                <span className="meter" aria-hidden="true">
                  <span style={{ width: `${(100 * m.count) / top}%` }} />
                </span>
                <span className="why quiet">
                  {MISTAKE[m.type].why}{' '}
                  <a href={cardHref(m.word.headword)} lang="ja">
                    {m.word.headword[0]}
                    <span className="tail-ink">{m.word.tail}</span> {m.answer !== '' && <s>{m.answer}</s>} {m.word.stem}
                  </a>
                </span>
              </li>
            ))}
          </ul>
          <a href={browseWrongHref()} className="text-button strong">
            틀린 말 넘겨 보기
          </a>
        </section>
      )}

      {r.weak.length > 0 && (
        <section className="same">
          <h2>아직 못 읽는 말</h2>
          <ul>
            {r.weak.slice(0, WEAK_SHOWN).map(({ word: w, wrong }) => (
              <li key={w.key}>
                <a href={cardHref(w.headword)}>
                  <span className="hit-word" lang="ja">
                    {w.headword[0]}
                    <span className="tail-ink">{w.tail}</span>
                  </span>
                  <span>
                    {koOf(w, votes) ?? <span lang="en">{w.en[0]}</span>} <small>{wrong}번 틀림</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {r.weak.length > WEAK_SHOWN && <p className="quiet">그 밖에 {r.weak.length - WEAK_SHOWN}개. 모두 다음 연습에 먼저 나온다.</p>}
          <a href={AGAIN_HREF} className="text-button strong">
            이 말만 다시 풀기
          </a>
        </section>
      )}

      <section>
        <h2>학습한 날</h2>
        <div className="week">
          {[...'일월화수목금토'].map((d) => (
            <span key={d} className="head">
              {d}
            </span>
          ))}
          {r.days.map(({ date, count }) => (
            <span
              key={date.getTime()}
              className={`${count ? 'did' : ''}${date.toDateString() === new Date(now).toDateString() ? ' now' : ''}`}
              style={{ '--heat': `${Math.min(45, 10 + (count ?? 0) * 0.7)}%` } as React.CSSProperties}
              aria-label={`${date.getMonth() + 1}월 ${date.getDate()}일${count ? `, ${count}문제` : ''}`}
            >
              {count === null ? '' : date.getDate()}
            </span>
          ))}
        </div>
      </section>

      <section>
        <h2>읽기 지도</h2>
        <p className="quiet">꼬리에 따라 읽기가 갈리는 한자다. 읽을 수 있는 꼬리가 늘수록 진해진다.</p>
        <div className="map" lang="ja">
          {r.map.map(({ card, known }) => (
            <a
              key={card.kanji}
              href={cardHref(card.words[0].headword)}
              style={{ '--heat': `${MAP_FLOOR + ((100 - MAP_FLOOR) * known) / card.words.length}%` } as React.CSSProperties}
              aria-label={`${card.kanji}, 꼬리 ${card.words.length}개 중 ${known}개`}
            >
              {card.kanji}
            </a>
          ))}
        </div>
      </section>

      <div className="next">
        <a href={PRACTICE_HREF}>읽기 연습</a>
      </div>
    </main>
  )
}
