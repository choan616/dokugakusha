// 읽기를 기기의 일본어 음성으로 들려준다
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
export const canSpeak = synth !== null

/** 이름으로 어림한 자연스러움. 요메나이(study/tts.ts)의 어림과 같다 */
function score(v: SpeechSynthesisVoice): number {
  const name = `${v.name} ${v.voiceURI}`
  return (
    (/natural|neural/i.test(name) ? 100 : 0) + (/enhanced|premium|siri/i.test(name) ? 60 : 0) + (/google/i.test(name) ? 50 : 0) - (/desktop/i.test(name) ? 10 : 0)
  )
}

/** 네트워크 음성은 연결이 없으면 소리 없이 실패하므로 그때는 뺀다 */
function pickVoice(): SpeechSynthesisVoice | null {
  const ja = (synth?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith('ja'))
  const usable = navigator.onLine ? ja : ja.filter((v) => v.localService)
  return [...(usable.length > 0 ? usable : ja)].sort((a, b) => score(b) - score(a))[0] ?? null
}

/** 누른 자리에서 바로 불러야 아이폰에서 소리가 난다 */
export function speak(reading: string) {
  if (!synth) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(reading)
  u.lang = 'ja-JP'
  u.voice = pickVoice()
  u.rate = 0.9
  synth.speak(u)
}
