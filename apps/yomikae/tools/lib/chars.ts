// 사전이 화면에 내는 일본어 글자를 모으는 순수 함수 — 폰트를 만들 때와 빠진 글자를 찾을 때 함께 쓴다
import type { Dict } from '../../src/dict/types.ts'

const KANA = Array.from({ length: 0x30ff - 0x3041 + 1 }, (_, i) => String.fromCodePoint(0x3041 + i)).filter((c) =>
  /\p{Script=Hiragana}|\p{Script=Katakana}|[ー・]/u.test(c),
)

export function japaneseCharsOf(dict: Dict): Set<string> {
  const out = new Set<string>([...KANA, ...'〜、。「」『』…！？　'])
  for (const card of dict.cards) {
    for (const w of card.words) {
      for (const ch of w.headword + w.reading + (w.example?.text ?? '')) out.add(ch)
    }
  }
  return out
}
