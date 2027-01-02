// 화면이 내는 일본어 글자를 모으는 순수 함수 — 폰트를 만들 때와 빠진 글자를 찾을 때 함께 쓴다
import type { KanjiMap } from '../../src/types.ts'

const KANA = Array.from({ length: 0x30ff - 0x3041 + 1 }, (_, i) => String.fromCodePoint(0x3041 + i)).filter((c) =>
  /\p{Script=Hiragana}|\p{Script=Katakana}|[ー・]/u.test(c),
)
const ASCII = Array.from({ length: 0x7e - 0x20 + 1 }, (_, i) => String.fromCharCode(0x20 + i))

export function japaneseCharsOf(map: KanjiMap): Set<string> {
  // 字 는 지도의 거르기 단추에 쓴다
  const out = new Set<string>([...KANA, '字', '·'])
  for (const card of map.cards) {
    for (const i of card.on.flatMap((r) => r.idioms)) for (const ch of i.headword) out.add(ch)
    for (const w of card.kun.flatMap((r) => r.words)) for (const ch of w.headword) out.add(ch)
  }
  return out
}

/** 한글 폰트에 담을 글자. 화면 소스의 글과 지도의 뜻을 통째로 받아 한글만 고르고, 로마자와 기호를 더한다 */
export function koreanCharsOf(...texts: string[]): Set<string> {
  const out = new Set<string>([...ASCII, ...'·「」…→×'])
  for (const text of texts) for (const ch of text.match(/\p{Script=Hangul}/gu) ?? []) out.add(ch)
  return out
}
