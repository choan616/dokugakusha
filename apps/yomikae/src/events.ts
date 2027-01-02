// 학습 기록의 모양 — 요메나이의 채점 이벤트와 같은 칸을 쓴다. 두 앱의 기록을 그대로 합칠 수 있게 하려는 것이다
export const USER_ID = 'local'

export type CardType = 'reading' | 'tail' | 'sound'

export interface ReviewEvent {
  /** 시간순으로 정렬되는 이름. 기기 사이에서 합칠 때의 열쇠다 */
  id: string
  userId: string
  deviceId: string
  at: number
  type: 'review'
  /** 단어 key (`{JMdict id}:{표기}`). 칸 이름은 요메나이를 따른다 */
  idiomId: string
  /** reading 한자의 읽기, tail 꼬리 고르기, sound 소리가 같은 말 가르기. 요메나이와 겹치는 것은 reading 뿐이다 */
  cardType: CardType
  /** 오답 유형은 답에서 그때그때 계산한다 (mistakes.ts). 여기에는 남기지 않는다 */
  mistakeType: null
  deletedAt: number | null
  /** 1 틀림, 3 맞음 */
  grade: 1 | 3
  /** 낸 답. 모르겠다고 했으면 빈 글자. 읽기 문제는 가나, 나머지는 고른 표기다 */
  answer: string
  expected: string
  correct: boolean
  elapsedMs: number
  /** retry 는 연습에서 틀려 바로 한 번 더 낸 것이다. 방금 답을 보았으므로 일정과 통계에 넣지 않는다 */
  source: 'diagnosis' | 'practice' | 'retry'
}

/** 쌓기만 한다. 복습 일정과 리포트는 언제나 이 기록에서 다시 계산한다 */
export type Log = readonly ReviewEvent[]

/** 요메나이와 같은 규칙 — 시각을 고정 폭으로 적어 글자 순서가 곧 시간 순서다 */
export function newEventId(at: number, random: () => number = Math.random): string {
  const tail = Array.from({ length: 10 }, () => Math.floor(random() * 36).toString(36)).join('')
  return `${Math.floor(at).toString(36).padStart(13, '0')}-${tail}`
}

const byTime = (a: ReviewEvent, b: ReviewEvent) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** 두 기록을 합친다. 같은 이름이면 같은 기록이다 */
export const mergeLog = (mine: Log, theirs: Log): Log =>
  [...new Map([...mine, ...theirs].map((e) => [e.id, e])).values()].sort(byTime)

/** 다시 푼 것을 뺀, 실력을 말해 주는 답 */
export const firstTries = (log: Log, type?: CardType) => log.filter((e) => e.source !== 'retry' && (type === undefined || e.cardType === type))
