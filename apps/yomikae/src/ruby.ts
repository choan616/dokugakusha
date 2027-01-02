// 읽기를 단 예문 「彼[かれ]はまだ生[い]きている。」을 조각으로 나누는 순수 함수
export interface Piece {
  text: string
  reading?: string
}

const PIECE = /([\u3400-\u9fff々〆ヶ]+)\[([^\]]+)\]|[^[\]]/gu

export function parseRuby(ruby: string): Piece[] {
  const out: Piece[] = []
  for (const [all, kanji, reading] of ruby.matchAll(PIECE)) {
    const last = out.at(-1)
    if (kanji) out.push({ text: kanji, reading })
    else if (last && last.reading === undefined) last.text += all
    else out.push({ text: all })
  }
  return out
}

/** 읽기를 뺀 문장의 `from` 부터 `to` 까지. 읽기가 걸친 한자를 가르면 그 읽기는 버린다 */
export function slicePieces(pieces: readonly Piece[], from: number, to = Infinity): Piece[] {
  const out: Piece[] = []
  let at = 0
  for (const p of pieces) {
    const text = p.text.slice(Math.max(0, from - at), Math.max(0, to - at))
    if (text !== '') out.push(text === p.text ? p : { text })
    at += p.text.length
  }
  return out
}
