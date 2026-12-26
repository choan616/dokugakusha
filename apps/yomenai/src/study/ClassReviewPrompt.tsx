// 지연 검수 질문 — 미확정 분류 숙어가 카드 풀에 처음 들어올 때 뜻을 알았는지 묻는다 (Phase 3/4)
import type { RuntimeIdiom } from '../dict/load.ts'

interface Props {
  idiom: RuntimeIdiom
  onAnswer: (known: boolean) => void
}

export function ClassReviewPrompt({ idiom, onAnswer }: Props) {
  return (
    <div className="card">
      {/* 이름표 없이 자리만 — 다른 카드와 글자 높이를 맞춘다 */}
      <div className="card-head" />
      <div className="card-body">
        <p className="prompt-q">이 숙어, 뜻은 알고 있었어요?</p>
        <p className="headword" lang="ja">
          {idiom.headword}
        </p>
      </div>
      <div className="card-bottom">
        <div className="answer-row choice">
          <button type="button" className="btn" onClick={() => onAnswer(false)}>
            몰랐다
          </button>
          <button type="button" className="btn-primary" onClick={() => onAnswer(true)}>
            알고 있었다
          </button>
        </div>
      </div>
    </div>
  )
}
