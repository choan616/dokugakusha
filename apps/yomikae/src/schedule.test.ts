// 복습 일정과 연습 출제를 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict, Word } from './dict/types.ts'
import { answerEvent } from './events.fixture.ts'
import { mergeLog, newEventId, type ReviewEvent } from './events.ts'
import { levelOf } from './quiz.ts'
import { KANJI_PER_SESSION, countDue, endOfDay, isDue, makeSession, replay } from './schedule.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const splits = dict.cards.filter((c) => c.splits)
const all = splits.flatMap((c) => c.words)
const cardOf = (w: Word) => dict.cards.find((c) => c.kanji === w.headword[0])!

const DAY = 86_400_000
const T0 = new Date(2027, 0, 4, 9).getTime()

function seeded(seed: number) {
  let s = seed
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff
}

test('이벤트 이름은 시간 순서대로 정렬된다', () => {
  const ids = [1, 35, 36, 1e9, T0, T0 + 1].map((at) => newEventId(at))
  assert.deepEqual([...ids].sort(), ids)
})

test('두 기기의 기록을 때 순서로 합치고 같은 답은 한 번만 남긴다', () => {
  const [x, y, z] = [1, 2, 3].map((at) => answerEvent(all[0].key, true, at))
  assert.deepEqual(mergeLog([x, z], [x, y]), [x, y, z])
})

test('맞힐수록 간격이 늘고, 틀리면 바로 다시 볼 말이 된다', () => {
  const k = all[0].key
  const log: ReviewEvent[] = []
  let at = T0
  const gaps: number[] = []
  for (let i = 0; i < 4; i++) {
    log.push(answerEvent(k, true, at))
    const due = replay(log).get(k)!.card.due.getTime()
    gaps.push((due - at) / DAY)
    at = due
  }
  assert.ok(gaps[0] >= 1, `${gaps}`)
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1], `${gaps}`)
  assert.ok(!isDue(replay(log).get(k), endOfDay(log.at(-1)!.at)))
  log.push(answerEvent(k, false, at))
  assert.ok(isDue(replay(log).get(k), at))
  // 바로 한 번 더 푼 답은 일정을 바꾸지 않는다
  const before = replay(log).get(k)
  assert.deepEqual(replay([...log, answerEvent(k, true, at + 1, { source: 'retry' })]).get(k), before)
})

test('연습은 같은 한자의 다른 읽기를 두 문제씩 이어 낸다', () => {
  for (let i = 1; i <= 50; i++) {
    const words = makeSession(dict, new Map(), 1, T0, seeded(i))
    assert.equal(words.length, KANJI_PER_SESSION * 2)
    for (let p = 0; p < words.length; p += 2) {
      assert.equal(words[p].headword[0], words[p + 1].headword[0])
      assert.notEqual(words[p].stem, words[p + 1].stem)
    }
  }
})

test('틀린 말은 다음 연습에 반드시 나온다', () => {
  const word = splits[40].words[0]
  const states = replay([answerEvent(word.key, false, T0)])
  for (let i = 1; i <= 20; i++) assert.ok(makeSession(dict, states, 1, T0, seeded(i)).includes(word))
})

test('복습이 밀려 있어도 새 한자를 하나는 낸다', () => {
  const late = splits.slice(0, 30).flatMap((c) => c.words.map((w) => answerEvent(w.key, false, T0)))
  const states = replay(late)
  for (let i = 1; i <= 20; i++) {
    const words = makeSession(dict, states, 1, T0, seeded(i))
    assert.equal(new Set(words.filter((w) => !states.has(w.key)).map((w) => w.headword[0])).size, 1)
  }
})

test('날마다 두 번 연습하면 모든 말을 만나고 복습이 끝없이 쌓이지 않는다', () => {
  const random = seeded(7)
  const log: ReviewEvent[] = []
  for (let day = 0; day < 180; day++) {
    for (let s = 0; s < 2; s++) {
      const now = T0 + day * DAY + s * 3_600_000
      makeSession(dict, replay(log), 1, now, random).forEach((w, i) => log.push(answerEvent(w.key, true, now + i * 1000)))
    }
  }
  assert.equal(new Set(log.map((e) => e.idiomId)).size, all.length)
  const due = countDue(dict, replay(log), endOfDay(T0 + 180 * DAY))
  assert.ok(due < 60, `${due}`)
})

test('시작 단계가 있으면 그보다 쉬운 말은 짝으로만 나온다', () => {
  const words = makeSession(dict, new Map(), 3, T0, seeded(5))
  for (let p = 0; p < words.length; p += 2) assert.ok(words.slice(p, p + 2).some((w) => levelOf(cardOf(w), w) >= 3))
})
