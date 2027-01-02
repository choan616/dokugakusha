// 읽기 문제의 채점과 단계, 수준 진단의 규칙
import type { Dict, KanjiCard, Word } from './dict/types.ts'

/** other 는 그 표기의 다른 읽기를 댄 것이다. 틀린 것으로 세지 않고 다시 묻는다 */
export type Grade = 'right' | 'other' | 'wrong'

/** 답은 한자의 읽기만 써도 되고 꼬리까지 써도 된다 */
export function gradeOf(word: Word, siblings: readonly Word[], answer: string): Grade {
  const fits = (reading: string) => answer === reading || answer + word.tail === reading
  if (fits(word.reading)) return 'right'
  const others = [...(word.also ?? []), ...siblings.filter((w) => w.headword === word.headword).map((w) => w.reading)]
  return others.some(fits) ? 'other' : 'wrong'
}

/* ── 단계 */

export type Level = 1 | 2 | 3 | 4
export const LEVELS: readonly Level[] = [1, 2, 3, 4]
export const LEVEL_NAME: Record<Level, string> = {
  1: '초등 1~3학년 한자',
  2: '초등 4~6학년 한자',
  3: '중학교 한자',
  4: '드물게 쓰는 말',
}

/** 흔한 말은 한자를 배우는 학년으로, 사전이 흔하다고 표시하지 않은 말은 따로 가른다 */
export function levelOf(card: KanjiCard, word: Word): Level {
  if (!word.common) return 4
  return card.grade === null || card.grade > 6 ? 3 : card.grade > 3 ? 2 : 1
}

export const shuffle = <T>(list: readonly T[], random: () => number): T[] =>
  list.map((v) => ({ v, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.v)

/* ── 진단. 요메나이의 진입 진단과 같은 방식이다: 단계마다 결론이 서면 멈추고, 흔들리는 단계에서 끝낸다 */

export const PER_LEVEL = 12

/** 표기가 같고 읽기가 다른 말은 뜻만으로 못 가르므로 진단에는 내지 않는다 */
export function diagnosisWords(dict: Dict, level: Level, random: () => number): Word[] {
  const cards = shuffle(dict.cards.filter((c) => c.splits), random)
  const of = (c: KanjiCard) =>
    shuffle(c.words.filter((w) => levelOf(c, w) === level && !c.words.some((o) => o !== w && o.headword === w.headword)), random)
  if (level === 4) return cards.flatMap((c) => of(c).slice(0, 1)).slice(0, PER_LEVEL)
  return cards
    .flatMap((c) => {
      const words = of(c)
      const other = words.find((w) => w.stem !== words[0].stem)
      return other ? [words[0], other] : []
    })
    .slice(0, PER_LEVEL)
}

export interface LevelScore {
  level: Level
  seen: number
  correct: number
}

/** 마지막 진단 */
export interface Diagnosis {
  at: number
  scores: readonly LevelScore[]
}

const WRONG_STOP = 3
const MIN_SEEN = 8
const OK_RATE = 0.8

export function verdict({ seen, correct }: Pick<LevelScore, 'seen' | 'correct'>): 'more' | 'pass' | 'stop' {
  if (seen - correct >= WRONG_STOP) return 'stop'
  if (seen >= PER_LEVEL || (seen >= MIN_SEEN && correct / seen >= OK_RATE)) return 'pass'
  return 'more'
}

/** 흔들리는 첫 단계. 모두 안정되었으면 null */
export const firstShaky = (scores: readonly LevelScore[]): Level | null =>
  scores.find((s) => verdict(s) === 'stop' || s.correct / s.seen < OK_RATE)?.level ?? null

/* ── 활용형. 낯이 익은 말은 사전의 꼴 대신 예문에 나온 꼴로 묻는다 */

/** 자판과 함께 작은 아이폰 한 화면에 들어오는 길이 */
const FORM_TEXT_MAX = 30

export interface Form {
  /** 예문에 나온 꼬리 (焦げてる 의 げてる) */
  tail: string
}

/** 예문의 꼴로 물을 수 있으면 그 꼬리를 낸다. 꼬리가 바뀌어도 한자가 맡는 읽기는 그대로다 */
export function formOf(word: Word): Form | null {
  const e = word.example
  if (!e || e.kanaOnly || e.surface === word.headword || e.text.length > FORM_TEXT_MAX) return null
  const tail = e.surface.slice(1)
  return e.surface[0] === word.headword[0] && /^[ぁ-ん]{1,5}$/.test(tail) ? { tail } : null
}

/** 활용형까지 쳤으면 그 꼬리를 떼고 본다 */
export const withoutForm = (answer: string, form: Form | null) =>
  form && answer.length > form.tail.length && answer.endsWith(form.tail) ? answer.slice(0, -form.tail.length) : answer
