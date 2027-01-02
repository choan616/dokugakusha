// 오답이 왜 나왔는지 답에서 가려낸다. 꼬리가 달라지면 읽기가 달라지는 말에서 생기는 실수들이다
import type { KanjiCard, Word } from './dict/types.ts'
import type { ReviewEvent } from './events.ts'

export type Mistake = 'neighbor' | 'onyomi' | 'boundary' | 'sound' | 'voice' | 'tail' | 'homophone' | 'other' | 'blank'

export const MISTAKE: Record<Mistake, { name: string; why: string }> = {
  neighbor: { name: '이웃 꼬리와 헷갈림', why: '같은 한자에 다른 꼬리가 붙은 말과 바뀌었어요.' },
  onyomi: { name: '음독에 끌림', why: '숙어에서 쓰는 음으로 읽었어요. 꼬리가 붙으면 거의 훈독이에요.' },
  boundary: { name: '꼬리와의 경계', why: '한자가 맡는 읽기와 꼬리 사이를 다른 데서 끊었어요.' },
  sound: { name: '탁음·촉음·장음', why: '거의 맞았는데 소리 하나가 달라요.' },
  voice: { name: '자동사와 타동사', why: '저절로 되는 말(자동사)과 무엇을 하는 말(타동사)이 바뀌었어요.' },
  tail: { name: '꼬리의 길이', why: '한자 밖으로 내보내는 가나의 길이가 달라요.' },
  homophone: { name: '소리가 같은 말', why: '소리는 같은데 뜻이 다른 한자예요.' },
  other: { name: '다른 읽기', why: '이 한자에는 없는 읽기예요.' },
  blank: { name: '넘김', why: '답을 내지 않고 넘겼어요.' },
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

const isVoicePair = (a: Word, b: Word) => a.voice !== undefined && b.voice !== undefined && a.voice !== b.voice

/** 그 표기의 말. 읽기가 둘이면(開ける あける·ひらける) 자동사와 타동사의 짝이 되는 쪽을 고른다 */
export function counterpart(card: KanjiCard, word: Word, headword: string): Word | undefined {
  const same = card.words.filter((w) => w.headword === headword)
  return same.find((w) => isVoicePair(word, w)) ?? same[0]
}

/** 꼬리 고르기에서 고른 표기가 왜 틀렸는가 */
export function classifyTail(card: KanjiCard, word: Word, picked: string): Mistake {
  if (picked === '') return 'blank'
  const other = counterpart(card, word, picked)
  if (!other) return 'tail'
  return isVoicePair(word, other) ? 'voice' : 'neighbor'
}

export const mistakeOf = (card: KanjiCard, word: Word, e: Pick<ReviewEvent, 'cardType' | 'answer'>): Mistake =>
  e.answer === '' ? 'blank' : e.cardType === 'reading' ? classify(card, word, e.answer) : e.cardType === 'tail' ? classifyTail(card, word, e.answer) : 'homophone'
