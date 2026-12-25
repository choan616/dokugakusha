// 숫자가 이전 값에서 새 값으로 올라가는 표시 — 세션 요약의 「읽게 된 말」이 쓴다 (2026-12-25 사용자 승인)
import { useEffect, useState } from 'react'
import { ROLL_DELAY_MS, rollAt } from './rollNumber.ts'

export function RollNumber({ from, to }: { from: number; to: number }) {
  const [value, setValue] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? to : from,
  )

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const start = performance.now() + ROLL_DELAY_MS
    const tick = (now: number) => {
      const v = rollAt(from, to, now - start)
      setValue(v)
      if (v !== to) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [from, to])

  return <span className="roll-number">{value}</span>
}
