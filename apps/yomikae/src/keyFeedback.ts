// 자판을 누를 때의 소리와 진동 — 기기 키보드를 안 쓰면 키 소리도 함께 사라져 앱이 낸다. 요메나이의 `study/keyFeedback.ts` 에서 옮겼다
import { getSettings } from './settings.ts'

/** 아이폰의 브라우저에는 진동을 내는 길이 없다 */
export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

let ctx: AudioContext | null = null

/** 짧은 클릭음을 만들어 낸다. 누르는 동작 안에서 처음 불러야 아이폰이 소리를 열어 준다 */
function click() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = 1180
  gain.gain.setValueAtTime(0.06, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012)
  osc.connect(gain).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.014)
}

export function keyFeedback() {
  const { feedback } = getSettings()
  try {
    if (feedback === 'sound') click()
    else if (feedback === 'haptic') navigator.vibrate?.(8)
  } catch {
    // 소리를 못 열어도 글자는 들어가야 한다
  }
}
