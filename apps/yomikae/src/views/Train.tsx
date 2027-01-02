// 연습 고르기 — 문제마다 무엇을 묻는지 견본을 앞에 놓는다
import { useMemo, useState, type ReactNode } from 'react'
import type { Dict } from '../dict/types.ts'
import { useDiagnosis, useLog } from '../logStore.ts'
import { LEVEL_NAME, firstShaky } from '../quiz.ts'
import { AGAIN_HREF, DIAGNOSE_HREF, PRACTICE_HREF, SOUND_HREF, TAIL_HREF } from '../route.ts'
import { countDue, endOfDay, replay } from '../schedule.ts'
import { TabBar } from './TabBar.tsx'
import { usePool } from './usePool.ts'

export function Train({ dict }: { dict: Dict }) {
  const log = useLog()
  const pool = usePool(dict)
  const diagnosis = useDiagnosis()
  const [now] = useState(() => Date.now())
  const { due, missed } = useMemo(() => {
    const states = replay(log)
    return { due: countDue(pool, states, endOfDay(now)), missed: pool.filter((x) => states.get(x.word.key)?.missed).length }
  }, [pool, log, now])
  const shaky = diagnosis && firstShaky(diagnosis.scores)

  const diagnose = (
    <Row href={DIAGNOSE_HREF} title="수준 진단" specimen="段">
      {!diagnosis ? '어느 코스부터 읽기가 흔들리는지 찾아요' : shaky ? `지난번에는 「${LEVEL_NAME[shaky]}」부터 흔들렸어요` : '지난번에는 다섯 코스가 모두 안정이었어요'}
    </Row>
  )
  return (
    <main className="page tabbed">
      <h1>연습</h1>
      <ul className="box trains">
        {!diagnosis && diagnose}
        <Row
          href={PRACTICE_HREF}
          title="읽기 연습"
          specimen={
            <span>
              <span className="sideline">焦</span>
              <span className="tail-ink">る</span>
            </span>
          }
        >
          {due > 0 ? `오늘 복습할 말 ${due}개` : '꼬리를 보고 한자의 읽기를 써요'}
        </Row>
        <Row
          href={TAIL_HREF}
          title="꼬리 고르기"
          specimen={
            <span>
              優<span className="tail-slot" />
            </span>
          }
        >
          뜻에 맞는 꼬리를 골라요
        </Row>
        <Row
          href={SOUND_HREF}
          title="소리가 같은 말"
          specimen={
            <span className="small">
              あける
              <br />
              開明空
            </span>
          }
        >
          같은 소리에 맞는 한자를 골라요
        </Row>
        {missed > 0 && (
          <Row
            href={AGAIN_HREF}
            title="못 읽는 말 다시 풀기"
            specimen={<s>弾</s>}
          >
            마지막에 틀린 말 {missed}개
          </Row>
        )}
        {diagnosis && diagnose}
      </ul>
      <TabBar at="train" />
    </main>
  )
}

function Row({ href, title, specimen, children }: { href: string; title: string; specimen: ReactNode; children: ReactNode }) {
  return (
    <li>
      <a href={href}>
        <span className="specimen" lang="ja" aria-hidden="true">
          {specimen}
        </span>
        <span>
          <b>{title}</b>
          <span className="quiet">{children}</span>
        </span>
      </a>
    </li>
  )
}
