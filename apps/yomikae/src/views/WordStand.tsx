// 가로로 놓인 한자와 꼬리, 한자 위의 읽기 자리 — 한자 카드와 문제가 함께 쓴다
import type { CSSProperties } from 'react'
import type { Word } from '../dict/types.ts'

export function WordStand({ word, ruby }: { word: Word; ruby: string }) {
  return (
    // --n 은 꼬리의 글자 수. 긴 꼬리가 화면을 넘지 않게 CSS 가 글자 크기를 정한다
    <span className="stand" lang="ja" aria-hidden="true" style={{ '--n': Math.max(1, word.tail.length) } as CSSProperties}>
      <span className="word-kanji">
        {word.headword[0]}
        <span key={word.key} className="ruby">
          {/* 慮る(おもんぱかる)처럼 길면 한자 폭을 넘지 않게 줄인다 */}
          <span className="ruby-text" style={ruby.length > 3 ? { fontSize: `${3.6 / ruby.length}em` } : undefined}>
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
