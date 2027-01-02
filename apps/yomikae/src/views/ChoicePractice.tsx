// 꼬리 고르기와 소리가 같은 말 — 고르는 문제를 한 묶음 낸다. 틀린 말은 끝에 한 번 더 나온다
import { useState } from 'react'
import { soundGroups, soundOptions, soundPool, tailOptions, tailPool } from '../choices.ts'
import type { Dict, KanjiCard, Word } from '../dict/types.ts'
import { saveAnswer, useLog, useLogSaved } from '../logStore.ts'
import { counterpart } from '../mistakes.ts'
import { koOf } from '../review.ts'
import { REPORT_HREF } from '../route.ts'
import { makeDrill, replay, type Pool } from '../schedule.ts'
import { getSettings } from '../settings.ts'
import { useVotes } from '../votes.ts'
import { Choice } from './Choice.tsx'
import { MissedList } from './Missed.tsx'
import { SessionBar } from './SessionBar.tsx'
import { usePool } from './usePool.ts'

const TITLE = { tail: '꼬리 고르기', sound: '소리가 같은 말' }

export function ChoicePractice({ dict, kind }: { dict: Dict; kind: 'tail' | 'sound' }) {
  const [round, setRound] = useState(0)
  return <Session key={round} dict={dict} kind={kind} onAgain={() => setRound(round + 1)} />
}

interface Item {
  card: KanjiCard
  word: Word
  options: string[]
  others: Word[]
}

function Session({ dict, kind, onAgain }: { dict: Dict; kind: 'tail' | 'sound'; onAgain: () => void }) {
  const log = useLog()
  const saved = useLogSaved()
  const votes = useVotes()
  const pool = usePool(dict)
  const [first] = useState<Item[]>(() => {
    const ko = (w: Word) => koOf(w, votes)
    const cardOf = new Map(dict.cards.map((c) => [c.kanji, c]))
    const groups = soundGroups(dict)
    const from: Pool = kind === 'tail' ? tailPool(pool, ko) : soundPool(groups, ko)
    return makeDrill(from, replay(log, kind), Date.now(), Math.random, getSettings().kanji * 2).map((word) => {
      const card = cardOf.get(word.headword[0])!
      if (kind === 'sound') {
        const words = soundOptions(groups, word, ko, Math.random)
        return { card, word, options: words.map((w) => w.headword), others: words.filter((w) => w !== word) }
      }
      const options = tailOptions(card, word, ko, Math.random).map((t) => card.kanji + t)
      const others = options.flatMap((o) => (o === word.headword ? [] : (counterpart(card, word, o) ?? [])))
      return { card, word, options, others }
    })
  })
  const [missed, setMissed] = useState<{ item: Item; answer: string }[]>([])
  const [at, setAt] = useState(0)
  const queue = [...first, ...missed.map((m) => m.item)]
  const item = queue[at]
  const again = at >= first.length

  return (
    <main className="page practice">
      <SessionBar at={item && at} total={item && queue.length} />
      {item ? (
        <Choice
          key={at}
          kind={kind}
          {...item}
          note={again ? '한 번 더' : undefined}
          onAnswer={(answer, correct, elapsedMs) => {
            const { word } = item
            saveAnswer({ idiomId: word.key, cardType: kind, answer, expected: word.headword, correct, elapsedMs, source: again ? 'retry' : 'practice' })
            if (!correct && !again) setMissed([...missed, { item, answer }])
          }}
          onNext={() => setAt(at + 1)}
        />
      ) : (
        <>
          <h1>{TITLE[kind]}</h1>
          <div className="summary">
            <p className="lead">{missed.length === 0 ? `${first.length}개를 모두 한 번에 맞혔어요.` : `${first.length}개 중 ${first.length - missed.length}개를 한 번에 맞혔어요.`}</p>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${(100 * (first.length - missed.length)) / first.length}%` }} />
            </div>
          </div>
          <MissedList title="틀린 말이에요. 다음에 먼저 나와요" missed={missed.map((m) => ({ word: m.item.word, answer: m.answer }))} />
          {!saved && <p role="alert">이 브라우저가 저장을 막고 있어 기록이 남지 않아요.</p>}
          <p className="quiet">
            왜 틀렸는지는{' '}
            <a href={REPORT_HREF} className="inline-link">
              리포트
            </a>
            에 모여요.
          </p>
          <div className="next">
            <button type="button" onClick={onAgain}>
              이어서 풀기
            </button>
          </div>
        </>
      )}
    </main>
  )
}
