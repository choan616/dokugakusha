// 세로로 선 한자와 거기 매달린 꼬리, 한자 오른쪽의 읽기 자리 — 한자 카드와 문제가 함께 쓴다
import type { Word } from '../dict/types.ts'

export function WordStand({ word, ruby }: { word: Word; ruby: string }) {
  return (
    <span className="v" lang="ja" aria-hidden="true">
      <span className="word-kanji">
        {word.headword[0]}
        <span key={word.key} className="ruby">
          {/* 慮る(おもんぱかる)처럼 길면 한자 높이를 넘지 않게 줄인다 */}
          <span className="ruby-text" style={ruby.length > 4 ? { fontSize: `${4.4 / ruby.length}em` } : undefined}>
            {ruby}
          </span>
        </span>
      </span>
      <span key={word.headword} className="word-tail">
        {word.tail}
      </span>
    </span>
  )
}
