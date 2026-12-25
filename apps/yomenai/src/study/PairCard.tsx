// 세션 중간 쉬어 가는 짝 카드 — 한 한자를 다르게 읽는 풀어 본 말을 가려 두고 눌러서 보여 준다. 입력·채점·기록 없음 (PLAN §11 S4)
import { useEffect, useState } from 'react'
import { appendStar } from '../app/star.ts'
import type { KanjiPair } from '../core/kanjiPair.ts'
import { replay } from '../core/replay.ts'
import type { LearningEvent } from '../core/types.ts'
import { PAIR_STAR_LIST, markPairStarHintSeen, pairStarHintSeen } from './pairSession.ts'
import { useEnterForNext } from './useEnterForNext.ts'

interface Props {
  pair: KanjiPair
  /** 다 봤을 때와 건너뛸 때 모두 이 하나다. 결과는 어디에도 안 남는다 */
  onFinish: () => void
  /** 이미 담긴 표현을 ★ 로 시작하려고 세션이 읽은 기록 */
  events: { prior: LearningEvent[]; session: LearningEvent[] }
}

/** 표기에서 겹친 한자만 옅게 짚는다 — 눈이 가는 자리를 알려 줄 뿐 답은 아니다 */
function Headword({ text, kanji }: { text: string; kanji: string }) {
  return (
    <span className="pair-word" lang="ja">
      {[...text].map((ch, i) =>
        ch === kanji ? (
          <span key={i} className="pair-k">
            {ch}
          </span>
        ) : (
          ch
        ),
      )}
    </span>
  )
}

export function PairCard({ pair, onFinish, events }: Props) {
  /** 읽기를 연 뒤인가. 처음엔 가려서 한 번 떠올려 볼 틈을 둔다 */
  const [revealed, setRevealed] = useState(false)
  /** 단어장에 담긴 표현. 연 뒤 줄을 누르면 담고 뺀다 — 짝 카드는 안 남겨도 이 표시는 사용자의 뜻이라 남긴다 */
  const [starred, setStarred] = useState<ReadonlySet<string>>(
    () => replay([...events.prior, ...events.session]).starred,
  )
  /** 안내는 처음 한 번만 — 마운트 때 정한다 */
  const [showHint] = useState(() => !pairStarHintSeen())
  useEffect(() => {
    if (showHint && revealed) markPairStarHintSeen()
  }, [showHint, revealed])

  const toggleStar = (id: string) => {
    const on = !starred.has(id)
    setStarred((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
    void appendStar(id, on, PAIR_STAR_LIST)
  }

  // PC 물리 키보드 — 처음 Enter 는 열기, 다음 Enter 는 계속
  useEnterForNext(true, revealed ? onFinish : () => setRevealed(true))

  return (
    <div className="card pair-card">
      <div className="card-head">
        <span className="tag">잠깐, 한 글자 여러 읽기</span>
        <button type="button" className="skip-btn" onClick={onFinish}>
          건너뛰기
        </button>
      </div>

      <div className="card-body">
        <p className="prompt-q">말마다 어떻게 읽을까요?</p>
        <p className="pair-kanji" lang="ja">
          {pair.kanji}
        </p>
        <ul className="pair-rows" aria-label="같은 글자를 쓰는 말">
          {pair.words.map((w) => (
            <li key={w.idiomId}>
              <button
                type="button"
                className="btn pair-row"
                aria-pressed={revealed ? starred.has(w.idiomId) : undefined}
                onClick={() => (revealed ? toggleStar(w.idiomId) : setRevealed(true))}
              >
                <Headword text={w.headword} kanji={pair.kanji} />
                {/* 가려도 자리는 지킨다 — 열 때 줄이 밀리지 않게 */}
                <span
                  className={`pair-reading${revealed ? '' : ' is-hidden'}`}
                  aria-hidden={revealed ? undefined : true}
                >
                  <span lang="ja">{w.reading}</span>
                  <span className="pair-base" lang="ja">
                    {pair.kanji}={w.base}
                  </span>
                </span>
                {revealed &&
                  (starred.has(w.idiomId) ? (
                    <span className="pair-star" role="img" aria-label="담았어요">
                      ★
                    </span>
                  ) : (
                    // 담을 수 있다는 단서 — 상태는 버튼의 aria-pressed 가 말하므로 읽지 않는다
                    <span className="pair-star is-off" aria-hidden="true">
                      ☆
                    </span>
                  ))}
              </button>
            </li>
          ))}
        </ul>
        {showHint && (
          <p className={`pair-hint${revealed ? '' : ' is-hidden'}`} aria-hidden={revealed ? undefined : true}>
            모르는 표현은 눌러서 담아요
          </p>
        )}
      </div>

      <div className="card-bottom">
        <div className="answer-row">
          <span className="slot" aria-hidden="true" />
          {revealed ? (
            <button type="button" className="btn-primary" onClick={onFinish}>
              계속
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={() => setRevealed(true)}>
              읽기 보기
            </button>
          )}
          <span className="slot" aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}
