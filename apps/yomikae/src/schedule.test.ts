// 복습 일정과 연습 출제, 오답 분석, 리포트를 실제 사전으로 확인하는 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dict, Word } from './dict/types.ts'
import { answerEvent } from './events.fixture.ts'
import { mergeLog, newEventId, type ReviewEvent } from './events.ts'
import { classify } from './mistakes.ts'
import { LEVELS, levelOf } from './quiz.ts'
import { buildReport, wrongWords } from './report.ts'
import { KANJI_PER_SESSION, countDue, endOfDay, isDue, makeDrill, makePool, makeSession, replay, withMeetings } from './schedule.ts'

const dict = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'dict', 'words.json'), 'utf8')) as Dict
const splits = dict.cards.filter((c) => c.splits)
const pool = makePool(dict, new Set())
const all = splits.flatMap((c) => c.words)
const cardOf = (w: Word) => dict.cards.find((c) => c.kanji === w.headword[0])!
const find = (headword: string, reading: string) => all.find((w) => w.headword === headword && w.reading === reading)!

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

test('연습은 같은 한자의 다른 읽기를 두 문제씩 이어 내고, 짝은 한 코스 위까지만 붙인다', () => {
  for (const start of LEVELS) {
    for (let i = 1; i <= 30; i++) {
      const words = makeSession(pool, new Map(), start, T0, seeded(i))
      assert.equal(words.length, KANJI_PER_SESSION * 2)
      for (let p = 0; p < words.length; p += 2) {
        assert.equal(words[p].headword[0], words[p + 1].headword[0])
        assert.notEqual(words[p].stem, words[p + 1].stem)
      }
      for (const w of words) assert.ok(levelOf(w) <= start + 1, `${start} ${w.headword}`)
    }
  }
})

test('처음 보는 말은 먼저 보이고, 다른 한자를 사이에 두고 묻는다', () => {
  const show = (steps: ReturnType<typeof withMeetings>) => steps.map((s) => (s.kind === 'meet' ? '+' : '') + s.word.headword)
  const [さがる, おりる] = [find('下がる', 'さがる'), find('下りる', 'おりる')]
  const [あく, むなしい] = [find('空く', 'あく'), find('空しい', 'むなしい')]
  const words = [さがる, おりる, あく, むなしい]
  assert.deepEqual(show(withMeetings(words, () => false)), ['下がる', '下りる', '空く', '空しい'])
  assert.deepEqual(show(withMeetings(words, () => true)), ['+下がる', '+下りる', '+空く', '+空しい', '下がる', '下りる', '空く', '空しい'])
  // 한 말만 새것이면 그것만 보이고, 이미 아는 한자의 문제가 사이에 들어간다
  assert.deepEqual(show(withMeetings(words, (w) => w === おりる)), ['+下りる', '空く', '空しい', '下がる', '下りる'])
  assert.deepEqual(show(withMeetings([さがる], () => true)), ['+下がる', '下がる'])
})

test('틀린 말은 다음 연습에 반드시 나온다', () => {
  const word = splits[40].words[0]
  const states = replay([answerEvent(word.key, false, T0)])
  for (let i = 1; i <= 20; i++) assert.ok(makeSession(pool, states, 1, T0, seeded(i)).includes(word))
})

test('복습이 밀려 있어도 새 한자를 하나는 낸다', () => {
  const late = splits.slice(0, 30).flatMap((c) => c.words.map((w) => answerEvent(w.key, false, T0)))
  const states = replay(late)
  for (let i = 1; i <= 20; i++) {
    const words = makeSession(pool, states, 1, T0, seeded(i))
    const fresh = new Set(words.filter((w) => !states.has(w.key)).map((w) => w.headword[0])).size
    assert.ok(fresh >= 1 && fresh <= 2, `${fresh}`)
  }
})

test('날마다 두 번 연습하면 모든 말을 만나고 복습이 끝없이 쌓이지 않는다', () => {
  const random = seeded(7)
  const log: ReviewEvent[] = []
  for (let day = 0; day < 180; day++) {
    for (let s = 0; s < 2; s++) {
      const now = T0 + day * DAY + s * 3_600_000
      makeSession(pool, replay(log), 1, now, random).forEach((w, i) => log.push(answerEvent(w.key, true, now + i * 1000)))
    }
  }
  assert.equal(new Set(log.map((e) => e.idiomId)).size, all.length)
  const due = countDue(pool, replay(log), endOfDay(T0 + 180 * DAY))
  assert.ok(due < 60, `${due}`)
})

test('시작 단계가 있으면 그보다 쉬운 말은 짝으로만 나온다', () => {
  const words = makeSession(pool, new Map(), 3, T0, seeded(5))
  for (let p = 0; p < words.length; p += 2) assert.ok(words.slice(p, p + 2).some((w) => levelOf(w) >= 3))
})

test('오답의 까닭을 답에서 가려낸다', () => {
  const why = (headword: string, reading: string, answer: string) => {
    const w = find(headword, reading)
    return classify(cardOf(w), w, answer)
  }
  assert.equal(why('焦る', 'あせる', ''), 'blank')
  assert.equal(why('焦る', 'あせる', 'こ'), 'neighbor')
  assert.equal(why('焦る', 'あせる', 'こげる'), 'neighbor')
  assert.equal(why('焦る', 'あせる', 'しょう'), 'onyomi')
  assert.equal(why('焦る', 'あせる', 'しょうる'), 'onyomi')
  assert.equal(why('焦る', 'あせる', 'あ'), 'other')
  assert.equal(why('焦る', 'あせる', 'あぜ'), 'sound')
  assert.equal(why('焦る', 'あせる', 'ねむ'), 'other')
})

test('리포트는 맞힌 말과 오답을 세고, 한 번 더 푼 답은 세지 않는다', () => {
  const [a, b] = splits[0].words
  const log = [
    answerEvent(a.key, true, T0 - DAY),
    answerEvent(a.key, false, T0, { answer: b.stem }),
    answerEvent(b.key, false, T0 + 1),
    answerEvent(b.key, true, T0 + 2, { source: 'retry' }),
    answerEvent('없는 말', true, T0 + 3),
  ]
  const r = buildReport(dict, pool, log, replay(log), T0 + 10)
  assert.equal(r.everRight, 1)
  assert.equal(r.total, all.length)
  assert.equal(r.levels.reduce((n, l) => n + l.seen, 0), 3)
  assert.deepEqual(r.mistakes.map((m) => m.count).sort(), [1, 1])
  assert.equal(r.weak.length, 2)
  assert.equal(r.map[0].seen, 2)
  assert.equal(r.map[0].known, 0)
  assert.equal(r.days.length, 35)
  const today = r.days.find((d) => d.date.getDate() === 4 && d.date.getMonth() === 0)!
  assert.equal(today.count, 4)
  assert.equal(r.days.at(-1)!.count, null)
})

test('단어장의 새 말은 연습에 먼저 나오고, 읽기가 갈리지 않는 한자의 말도 들어온다', () => {
  const plain = dict.cards.find((c) => !c.splits)!.words[0]
  const hard = all.find((w) => levelOf(w) === 5)!
  const withSaved = makePool(dict, new Set([plain.key, hard.key]))
  for (let i = 1; i <= 20; i++) {
    const words = makeSession(withSaved, new Map(), 1, T0, seeded(i))
    assert.ok(words.includes(plain) && words.includes(hard))
  }
  assert.ok(!pool.some((x) => x.word === plain))
})

test('정해 둔 말의 연습은 그 말만, 틀린 말부터 낸다', () => {
  const book = pool.slice(0, 15)
  const last = book[14].word
  const words = makeDrill(book, replay([answerEvent(last.key, false, T0)]), T0, seeded(1))
  assert.equal(words.length, KANJI_PER_SESSION * 2)
  assert.ok(words.includes(last))
  assert.ok(words.every((w) => book.some((x) => x.word === w)))
  assert.deepEqual(makeDrill([], new Map(), T0, seeded(1)), [])
})

test('다시보기는 많이 틀린 말부터 낸 답과 함께 내고, 유형으로 거른다', () => {
  const w = find('焦る', 'あせる')
  const log = [
    answerEvent(all[0].key, false, T0),
    answerEvent(w.key, false, T0 + 1, { answer: 'こ' }),
    answerEvent(w.key, false, T0 + 2, { answer: 'こ' }),
    answerEvent(w.key, false, T0 + 3, { answer: 'しょう' }),
  ]
  const r = wrongWords(dict, log)
  assert.deepEqual(r.map((x) => [x.word.key, x.wrong, x.answers]), [[w.key, 3, ['こ', 'しょう']], [all[0].key, 1, []]])
  assert.deepEqual(wrongWords(dict, log, 'onyomi').map((x) => x.wrong), [1])
})
