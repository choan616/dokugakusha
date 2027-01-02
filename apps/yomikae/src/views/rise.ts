// 첫 화면의 꼬리가 나오는 움직임 — 첫 꼬리는 한자의 세로 가운데에서 나오고, 다음 것이 아래에서 나올 때마다 앞의 것이 밀려 올라간다
const EASE = 'cubic-bezier(0.22, 0.8, 0.3, 1)'
const SLOW = 620
const START = 250

/** 꼬리 m 개가 나와 있는 동안 그 m 개가 가운데에 오도록 묶음을 내려 둘 거리 */
export function shifts(items: readonly { top: number; height: number }[], full: number): number[] {
  return items.map(({ top, height }) => (full - top - height) / 2)
}

/** 묶음이 올라가는 때. 한 번 움직인 뒤 다음 것이 나올 때까지 멈춘다. 때가 뒤로 가면 브라우저가 움직임을 거절하므로 간격보다 짧게 움직인다 */
export function steps(down: readonly number[], gap: number): { end: number; frames: { offset: number; y: number }[] } {
  const move = Math.min(SLOW, gap * 0.9)
  const end = START + (down.length - 1) * gap + SLOW
  const frames = [{ offset: 0, y: down[0] }]
  for (let i = 1; i < down.length; i++) {
    const t = START + i * gap
    frames.push({ offset: t / end, y: down[i - 1] }, { offset: (t + move) / end, y: down[i] })
  }
  return { end, frames }
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function rise(box: HTMLElement, gap: number): void {
  if (calm()) return
  const items = [...box.children] as HTMLElement[]
  const down = shifts(
    items.map((x) => ({ top: x.offsetTop - items[0].offsetTop, height: x.offsetHeight })),
    box.offsetHeight,
  )
  const { end, frames } = steps(down, gap)
  // 자리는 처음부터 다 잡혀 있어 한자와 아래 단추는 움직이지 않는다
  box.animate(
    frames.map(({ offset, y }) => ({ offset, transform: `translateY(${y}px)`, easing: EASE })),
    end,
  )
  items.forEach((x, i) =>
    x.animate([{ opacity: 0, transform: 'translateY(18px)' }, {}], { duration: SLOW, delay: START + i * gap, easing: EASE, fill: 'backwards' }),
  )
}
