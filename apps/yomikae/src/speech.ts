// 읽기를 기기의 일본어 음성으로 들려준다
import { getSettings } from './settings.ts'

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
export const canSpeak = synth !== null

/** 이름으로 어림한 자연스러움. 요메나이(study/tts.ts)의 어림과 같다 */
function score(v: SpeechSynthesisVoice): number {
  const name = `${v.name} ${v.voiceURI}`
  return (
    (/natural|neural/i.test(name) ? 100 : 0) + (/enhanced|premium|siri/i.test(name) ? 60 : 0) + (/google/i.test(name) ? 50 : 0) - (/desktop/i.test(name) ? 10 : 0)
  )
}

/** 일본어 음성. 자연스러울 것부터. 네트워크 음성은 연결이 없으면 소리 없이 실패하므로 그때는 뺀다 */
function voices(): SpeechSynthesisVoice[] {
  const ja = (synth?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith('ja'))
  const usable = navigator.onLine ? ja : ja.filter((v) => v.localService)
  return [...(usable.length > 0 ? usable : ja)].sort((a, b) => score(b) - score(a))
}

const idOf = (v: SpeechSynthesisVoice) => v.voiceURI || v.name

/** 아이폰은 이름이 같은 음성을 둘 내주기도 한다. 겹치면 번호를 붙인다 */
export function listVoices(): { id: string; label: string }[] {
  const names = voices().map((v) => v.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*Japanese.*$/i, '').trim())
  return voices().map((v, i) => {
    const same = names.filter((n) => n === names[i]).length > 1
    return { id: idOf(v), label: same ? `${names[i]} ${names.slice(0, i + 1).filter((n) => n === names[i]).length}` : names[i] }
  })
}

export function onVoices(listener: () => void): () => void {
  synth?.addEventListener('voiceschanged', listener)
  return () => synth?.removeEventListener('voiceschanged', listener)
}

const RATE = { slow: 0.75, normal: 0.9, fast: 1.05 }

/** 누른 자리에서 바로 불러야 아이폰에서 소리가 난다 */
export function speak(reading: string) {
  if (!synth) return
  const { voice, rate } = getSettings()
  synth.cancel()
  const u = new SpeechSynthesisUtterance(reading)
  u.lang = 'ja-JP'
  u.voice = voices().find((v) => idOf(v) === voice) ?? voices()[0] ?? null
  u.rate = RATE[rate]
  synth.speak(u)
}
