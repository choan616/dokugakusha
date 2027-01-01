// 뜻 검수 — 한자 하나씩 초안을 보고 판정을 남긴다. 판정은 파일로 내보내 사전에 반영한다
import { useMemo, useState } from 'react'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { REVIEW_FILENAME, isReviewable, koOf, reviewOrder, toTsv, voteOf, type Votes } from '../review.ts'
import { reviewHref } from '../route.ts'
import { setVotes, useVotes, useVotesSaved } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { Judge } from './Judge.tsx'

const pending = (c: KanjiCard, votes: Votes) => c.words.filter((w): w is Word & { ko: string } => isReviewable(w) && !voteOf(w, votes))

export function Review({ dict, kanji }: { dict: Dict; kanji: string | null }) {
  const order = useMemo(() => reviewOrder(dict.cards), [dict])
  const at = order.findIndex((c) => c.kanji === kanji)
  return at < 0 ? <Overview dict={dict} order={order} /> : <OneKanji order={order} at={at} />
}

function Overview({ dict, order }: { dict: Dict; order: KanjiCard[] }) {
  const votes = useVotes()
  const saved = useVotesSaved()
  const [note, setNote] = useState<string | null>(null)
  const all = order.flatMap((c) => c.words).filter(isReviewable)
  const judged = all.flatMap((w) => voteOf(w, votes) ?? [])
  const count = (v: string) => judged.filter((x) => x.verdict === v).length
  const next = order.find((c) => pending(c, votes).length > 0)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toTsv(dict.cards, votes))
      setNote(`판정 ${judged.length}개를 복사했다. Claude와의 대화에 붙여 넣으면 사전에 반영한다.`)
    } catch {
      setNote('복사하지 못했다. 파일로 내보낸다.')
    }
  }

  const exportFile = async () => {
    const file = new File(['\uFEFF' + toTsv(dict.cards, votes)], REVIEW_FILENAME, { type: 'text/tab-separated-values' })
    // 휴대폰은 내려받은 파일을 찾기 어렵다. 공유 창이 있으면 바로 보낼 곳을 고른다
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        setNote(`판정 ${judged.length}개를 내보냈다.`)
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = REVIEW_FILENAME
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNote(`판정 ${judged.length}개를 ${REVIEW_FILENAME} 로 내려받았다.`)
  }

  return (
    <main className="page review">
      <nav className="bar">
        <a href="#/" className="text-button">
          찾기
        </a>
      </nav>
      <h1>뜻 검수</h1>
      {all.length === 0 ? (
        <p>검수할 초안이 없다.</p>
      ) : (
        <>
          <p className="big-count">
            {judged.length}
            <small> / {all.length}</small>
          </p>
          <p className="quiet">
            맞음 {count('ok')}, 애매 {count('unsure')}, 고침 {count('fix')}
          </p>
          <p>
            {next ? (
              <a href={reviewHref(next.kanji)} className="text-button strong">
                {judged.length === 0 ? '검수 시작' : '이어서 보기'}
              </a>
            ) : (
              '모두 보았다.'
            )}
          </p>
          <p>헷갈릴 만한 뜻이 있는 한자부터 나온다. 고친 뜻은 이 기기의 카드에 바로 보이고, 내보낸 판정을 반영하면 사전이 바뀐다.</p>
          {!saved && <p role="alert">이 브라우저가 저장을 막아 판정이 남지 않는다. 창을 닫기 전에 내보낸다.</p>}
          {judged.length > 0 && (
            <div className="export">
              <button type="button" className="text-button strong" onClick={() => void copy()}>
                판정 복사
              </button>
              <button type="button" className="text-button strong" onClick={() => void exportFile()}>
                파일로 내보내기
              </button>
            </div>
          )}
          <p className="quiet" aria-live="polite">
            {note}
          </p>
        </>
      )}
    </main>
  )
}

function OneKanji({ order, at }: { order: KanjiCard[]; at: number }) {
  const votes = useVotes()
  const card = order[at]
  const rest = pending(card, votes)
  const words = card.words.filter(isReviewable)

  const goNext = () => {
    if (rest.length > 0) setVotes(Object.fromEntries(rest.map((w) => [w.key, { verdict: 'ok' as const, draft: w.ko }])))
    const after = [...order.slice(at + 1), ...order.slice(0, at)].find((c) => pending(c, votes).length > 0)
    location.hash = reviewHref(after?.kanji)
  }

  return (
    <main className="page review">
      <nav className="bar">
        <a href={reviewHref()} className="text-button">
          검수 현황
        </a>
        <span className="quiet">
          {at + 1} / {order.length}
        </span>
        {at > 0 && (
          <a href={reviewHref(order[at - 1].kanji)} className="text-button">
            이전
          </a>
        )}
      </nav>
      <h1 className="review-kanji" lang="ja">
        {card.kanji}
      </h1>
      <ul className="review-list">
        {words.map((w) => (
          <li key={w.key}>
            <h2>
              <span className="hit-word" lang="ja">
                {card.kanji}
                <span className="tail-ink">{w.tail}</span>
              </span>
              <span lang="ja" className="reading">
                {w.reading}
              </span>
              {w.doubt && <small>헷갈릴 만한 뜻</small>}
            </h2>
            <p className="review-ko">{koOf(w, votes)}</p>
            {voteOf(w, votes)?.fix && <p className="quiet">초안은 「{w.ko}」</p>}
            <p lang="en" className="en">
              {w.en.join(', ')}
            </p>
            {w.example && <ExampleLine example={w.example} />}
            <Judge word={w} />
          </li>
        ))}
      </ul>
      <div className="next">
        <button type="button" onClick={goNext}>
          {rest.length === 0 ? '다음 한자' : rest.length === words.length ? '모두 맞음, 다음' : `나머지 ${rest.length}개 맞음, 다음`}
        </button>
      </div>
    </main>
  )
}
