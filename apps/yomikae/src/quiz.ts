// 읽기 문제의 채점과 단계, 수준 진단의 규칙
import type { Dict, Word } from './dict/types.ts'

/** other 는 그 표기의 다른 읽기를 댄 것이다. 틀린 것으로 세지 않고 다시 묻는다 */
export type Grade = 'right' | 'other' | 'wrong'

/** 답은 한자의 읽기만 써도 되고 꼬리까지 써도 된다 */
export function gradeOf(word: Word, siblings: readonly Word[], answer: string): Grade {
  const fits = (reading: string) => answer === reading || answer + word.tail === reading
  if (fits(word.reading)) return 'right'
  const others = [...(word.also ?? []), ...siblings.filter((w) => w.headword === word.headword).map((w) => w.reading)]
  return others.some(fits) ? 'other' : 'wrong'
}

/* ── 코스. 한자를 배우는 학년이 아니라 말의 난이도로 가른다. 쉬운 한자에도 어려운 말이 있다 (集まる 와 集う) */

export type Level = 1 | 2 | 3 | 4 | 5
export const LEVEL_RULE = 2
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5]
/** 이름은 요메나이의 코스와 같다 */
export const LEVEL_NAME: Record<Level, string> = { 1: '산책로', 2: '뒷산', 3: '중턱', 4: '능선', 5: '정상' }
/** JLPT 는 공식 어휘 목록이 없어 어림이다 */
export const LEVEL_HINT: Record<Level, string> = { 1: 'N5·N4쯤', 2: 'N3쯤', 3: 'N2쯤', 4: 'N1쯤', 5: 'N1보다 드문 말' }

/** 난이도를 매기지 않은 말은 단어장에 담았을 때만 나온다 */
export const levelOf = (word: Word): Level => (word.level as Level | undefined) ?? (word.common ? 3 : 5)

export const shuffle = <T>(list: readonly T[], random: () => number): T[] =>
  list.map((v) => ({ v, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.v)

/* ── 진단. 요메나이의 진입 진단과 같은 방식이다: 단계마다 결론이 서면 멈추고, 흔들리는 단계에서 끝낸다 */

export const PER_LEVEL = 12

/** 표기가 같고 읽기가 다른 말은 뜻만으로 못 가르므로 진단에는 내지 않는다. 같은 코스에 읽기가 다른 짝이 있으면 이어 낸다 */
export function diagnosisWords(dict: Dict, level: Level, random: () => number): Word[] {
  return shuffle(dict.cards.filter((c) => c.splits), random)
    .flatMap((c) => {
      const words = shuffle(c.words.filter((w) => levelOf(w) === level && !c.words.some((o) => o !== w && o.headword === w.headword)), random)
      const other = words.find((w) => w.stem !== words[0].stem)
      return other ? [words[0], other] : words.slice(0, 1)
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
  /** 코스를 가르는 규칙의 판. 한자의 학년으로 가르던 때의 결과는 뜻이 달라 쓰지 않는다 */
  rule: typeof LEVEL_RULE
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
