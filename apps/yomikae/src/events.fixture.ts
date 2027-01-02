// 테스트에서 쓰는 답 기록 하나
import { USER_ID, newEventId, type ReviewEvent } from './events.ts'

export const answerEvent = (idiomId: string, correct: boolean, at: number, more: Partial<ReviewEvent> = {}): ReviewEvent => ({
  id: newEventId(at, () => 0.5), userId: USER_ID, deviceId: 'd', at, type: 'review', idiomId, cardType: 'reading', mistakeType: null,
  deletedAt: null, grade: correct ? 3 : 1, answer: '', expected: '', correct, elapsedMs: 1000, source: 'practice', ...more,
})
