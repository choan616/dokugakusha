// 예문 한 줄 — 한자에 읽기를 달고 배우는 말을 꼬리 색으로 짚는다. 아래에 해석을 놓는다
import type { Example } from '../dict/types.ts'
import { parseRuby, slicePieces, type Piece } from '../ruby.ts'
import { useSettings } from '../settings.ts'

/** hide 는 읽기를 달지 않을 한자다. 답하기 전이나 읽기를 가린 카드에서 답이 새지 않게 한다 */
export function Ruby({ pieces, hide }: { pieces: readonly Piece[]; hide?: string }) {
  const shown = useSettings().ruby
  return pieces.map((p, i) =>
    shown && p.reading && !(hide && p.text.includes(hide)) ? (
      <ruby key={i}>
        {p.text}
        <rt>{p.reading}</rt>
      </ruby>
    ) : (
      p.text
    ),
  )
}

export const piecesOf = (e: Example): Piece[] => (e.ruby ? parseRuby(e.ruby) : [{ text: e.text }])

interface Props {
  example: Example
  hide?: string
  /** 자판 위에 들어가게 줄인다. 해석도 뺀다 */
  bare?: boolean
  /** Tatoeba 문장 번호를 붙인다. 문제를 푸는 화면에서는 눈에 걸리므로 뺀다 */
  source?: boolean
}

export function ExampleLine({ example, hide, bare = false, source = false }: Props) {
  const at = example.text.indexOf(example.surface)
  const to = at + example.surface.length
  const pieces = piecesOf(example)
  return (
    <p className={bare ? 'example bare' : 'example'}>
      <span lang="ja">
        {at < 0 ? (
          <Ruby pieces={pieces} hide={hide} />
        ) : (
          <>
            <Ruby pieces={slicePieces(pieces, 0, at)} hide={hide} />
            <em>
              <Ruby pieces={slicePieces(pieces, at, to)} hide={hide} />
            </em>
            <Ruby pieces={slicePieces(pieces, to)} hide={hide} />
          </>
        )}
      </span>
      {!bare && example.ko && <span className="example-ko">{example.ko}</span>}
      {source && <small>Tatoeba {example.tatoeba}</small>}
    </p>
  )
}
