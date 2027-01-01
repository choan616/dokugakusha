// 세로로 선 한자와 거기 매달린 꼬리 — 누르면 오른쪽에 읽기가 걷힌다. 한자 카드와 연습이 함께 쓴다
import type { Word } from '../dict/types.ts'

export function WordStand({ word, open, onClick }: { word: Word; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={open ? 'word open' : 'word'}
      aria-expanded={open}
      aria-label={`${word.headword}, ${open ? `읽기 ${word.reading}` : '읽기 보기'}`}
      onClick={onClick}
    >
      <span className="v" lang="ja" aria-hidden="true">
        <span className="word-kanji">
          {word.headword[0]}
          <span key={word.key} className="ruby">
            <span className={word.stem.length > 4 ? 'ruby-text long' : 'ruby-text'}>{word.stem}</span>
          </span>
        </span>
        <span key={word.headword} className="word-tail">
          {word.tail}
        </span>
      </span>
    </button>
  )
}

/** 무대의 높이. 가장 긴 꼬리만큼 잡아 두면 꼬리가 바뀌어도 아래가 들썩이지 않는다 */
export const stageHeight = (words: readonly Word[]) => 140 + 54 * Math.max(...words.map((w) => w.tail.length))
