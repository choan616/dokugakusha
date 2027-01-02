// 오답이 왜 나왔는지 답에서 가려낸다. 꼬리가 달라지면 읽기가 달라지는 말에서 생기는 실수들이다
import type { KanjiCard, Word } from './dict/types.ts'

export type Mistake = 'neighbor' | 'onyomi' | 'boundary' | 'sound' | 'other' | 'blank'

export const MISTAKE: Record<Mistake, { name: string; why: string }> = {
  neighbor: { name: '이웃 꼬리의 읽기', why: '같은 한자에 다른 꼬리가 붙었을 때의 읽기를 댔다.' },
  onyomi: { name: '음독에 끌림', why: '숙어에서 쓰는 음으로 읽었다. 꼬리가 붙으면 거의 훈독이다.' },
  boundary: { name: '꼬리와의 경계', why: '한자가 맡는 읽기와 꼬리 사이를 잘못 끊었다.' },
  sound: { name: '탁음·촉음·장음', why: '거의 맞았으나 소리 하나가 다르다.' },
  other: { name: '다른 읽기', why: '이 한자에서 나오지 않는 읽기를 댔다.' },
  blank: { name: '모르겠다', why: '답을 내지 않았다.' },
}

/** 탁점, 촉음, 장음을 걷어 낸 모양 */
const bare = (s: string) => s.normalize('NFD').replace(/[\u3099\u309aっうー]/g, '')

export function classify(card: KanjiCard, word: Word, answer: string): Mistake {
  if (answer === '') return 'blank'
  const cut = answer.endsWith(word.tail) ? answer.slice(0, -word.tail.length) : ''
  const said = (reading: string) => reading === answer || (cut !== '' && reading === cut)
  const siblings = card.words.filter((w) => w.stem !== word.stem)
  if (siblings.some((w) => said(w.stem) || w.reading === answer)) return 'neighbor'
  if (card.on.some(said)) return 'onyomi'
  const extra = answer.startsWith(word.stem) ? answer.slice(word.stem.length) : ''
  if ((extra !== '' && word.tail.startsWith(extra)) || (answer.length > 1 && word.stem.startsWith(answer))) return 'boundary'
  if ([answer, cut].some((a) => a !== '' && bare(a) === bare(word.stem))) return 'sound'
  return 'other'
}
