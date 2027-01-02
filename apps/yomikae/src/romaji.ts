// 자판으로 친 로마자를 히라가나로 바꾼다 — 음절이 덜 된 글자는 그대로 두었다가 다음 글자와 합친다
const VOWELS = ['a', 'i', 'u', 'e', 'o']
const ROWS: Record<string, string> = {
  '': 'あ い う え お', k: 'か き く け こ', s: 'さ し す せ そ', t: 'た ち つ て と', n: 'な に ぬ ね の',
  h: 'は ひ ふ へ ほ', m: 'ま み む め も', r: 'ら り る れ ろ', g: 'が ぎ ぐ げ ご', z: 'ざ じ ず ぜ ぞ',
  d: 'だ ぢ づ で ど', b: 'ば び ぶ べ ぼ', p: 'ぱ ぴ ぷ ぺ ぽ', c: 'か し く せ こ', w: 'わ うぃ う うぇ を',
  f: 'ふぁ ふぃ ふ ふぇ ふぉ', j: 'じゃ じ じゅ じぇ じょ', y: 'や い ゆ いぇ よ',
  sh: 'しゃ し しゅ しぇ しょ', ch: 'ちゃ ち ちゅ ちぇ ちょ', ts: 'つぁ つぃ つ つぇ つぉ',
}
const Y_HEADS: Record<string, string> = { ky: 'き', sy: 'し', ty: 'ち', cy: 'ち', ny: 'に', hy: 'ひ', my: 'み', ry: 'り', gy: 'ぎ', zy: 'じ', jy: 'じ', dy: 'ぢ', by: 'び', py: 'ぴ' }

const SYLLABLES = new Map<string, string>()
for (const [head, row] of Object.entries(ROWS)) row.split(' ').forEach((kana, i) => SYLLABLES.set(head + VOWELS[i], kana))
for (const [head, kana] of Object.entries(Y_HEADS)) ['ゃ', 'ぃ', 'ゅ', 'ぇ', 'ょ'].forEach((y, i) => SYLLABLES.set(head + VOWELS[i], kana + y))

/** 지금까지 친 글자에 하나를 더한다. `text` 는 가나 뒤에 덜 된 로마자가 붙은 모양이다 (しゅk) */
export function typeRomaji(text: string, ch: string): string {
  const at = text.search(/[a-z]*$/)
  const kana = text.slice(0, at)
  const rest = text.slice(at) + ch
  const done = SYLLABLES.get(rest)
  if (done) return kana + done
  // 같은 자음이 겹치면 촉음이다 (tt → っt). tch 도 그렇다
  if (/^([^aiueon])\1$/.test(rest) || rest === 'tc') return `${kana}っ${ch}`
  // n 다음에 모음도 y 도 아닌 글자가 오면 ん 이 끝난 것이다. nn 으로 친 사람의 둘째 n 은 걷는다 (annji → あんじ)
  if (/^n[^aiueoy]$/.test(rest)) return kana.endsWith('ん') ? kana + ch : `${kana}ん${ch}`
  return kana + rest
}

/** 답을 낼 때의 마무리 — 끝에 남은 n 은 ん 이다. hon 과 honn 이 모두 ほん 이 된다 */
export const finishRomaji = (text: string) => text.replace(/んn$/, 'ん').replace(/n$/, 'ん')

/** 기기 키보드로 들어온 글을 바꾼다. 받아쓰기는 가나를 바로 넣고 가타카나로 넣기도 한다 */
export const typeText = (text: string) =>
  [...text.toLowerCase()].reduce((t, c) => (/[a-z]/.test(c) ? typeRomaji(t, c) : t + c.replace(/[ァ-ヶ]/, (k) => String.fromCharCode(k.charCodeAt(0) - 0x60))), '')

/** 이 글자를 붙여도 음절이 되어 가는가. 자판이 이웃한 두 키 사이에서 고르는 근거다 */
export function canExtend(text: string, ch: string): boolean {
  const rest = /[a-z]*$/.exec(typeRomaji(text, ch))![0]
  // yy 와 ww 로 촉음을 치는 일은 없다. 이웃 키를 잘못 누른 것이다
  if (/[yw]/.test(ch) && text.endsWith(ch)) return false
  return rest === '' || [...SYLLABLES.keys()].some((k) => k.startsWith(rest))
}
