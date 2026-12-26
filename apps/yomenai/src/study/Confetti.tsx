// 세션 완료 화면의 콘페티 — 양쪽 아래에서 솟았다가 떨어지는 종이 조각. 한 번 나오고 끝난다 (2026-12-26 사용자 결정)
import type { CSSProperties } from 'react'

const PIECES = 44
/** study.css 의 `--k0`~`--k4` */
const COLORS = 5

/** 조각마다 다른 값(0~1). 다시 그려도 같은 값이라 도중에 조각이 튀지 않는다 */
function spread(i: number, k: number): number {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}

/** 가로·세로 거리는 화면 크기에 대한 비율(cqw·cqh)이라 폰과 PC 에서 같은 모양이 된다 */
export function Confetti({ delayMs }: { delayMs: number }) {
  // 움직임이 전부인 장식이라 「동작 줄이기」에서는 아예 안 그린다
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        const left = i % 2 === 0
        const style = {
          left: left ? '-6px' : '100%',
          '--color': `var(--k${Math.floor(i / 2) % COLORS})`,
          '--wait': `${Math.round(delayMs + spread(i, 1) * 150)}ms`,
          '--dur': `${Math.round(1700 + spread(i, 2) * 800)}ms`,
          '--turn': `${Math.round((spread(i, 3) - 0.5) * 1080)}deg`,
          '--dx': `${(left ? 1 : -1) * Math.round(7 + spread(i, 4) * 43)}cqw`,
          '--up': `${-Math.round(45 + spread(i, 5) * 45)}cqh`,
        } as CSSProperties
        return (
          <span key={i} style={style}>
            <i />
          </span>
        )
      })}
    </div>
  )
}
