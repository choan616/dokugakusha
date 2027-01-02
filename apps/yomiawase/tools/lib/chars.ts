// 화면이 내는 일본어 글자를 모으는 순수 함수 — 폰트를 만들 때와 빠진 글자를 찾을 때 함께 쓴다
import type { KanjiMap } from '../../src/types.ts'

const KANA = Array.from({ length: 0x30ff - 0x3041 + 1 }, (_, i) => String.fromCodePoint(0x3041 + i)).filter((c) =>
  /\p{Script=Hiragana}|\p{Script=Katakana}|[ー・]/u.test(c),
)

export function japaneseCharsOf(map: KanjiMap): Set<string> {
  // 字 는 지도의 거르기 단추에 쓴다
  const out = new Set<string>([...KANA, '字', '·'])
  for (const card of map.cards) {
    for (const i of card.on.flatMap((r) => r.idioms)) for (const ch of i.headword) out.add(ch)
    for (const w of card.kun.flatMap((r) => r.words)) for (const ch of w.headword) out.add(ch)
  }
  return out
}
