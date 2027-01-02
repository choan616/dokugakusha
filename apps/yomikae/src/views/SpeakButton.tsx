// 읽기 듣기 단추. 음성이 없는 브라우저에서는 그리지 않는다
import { canSpeak, speak } from '../speech.ts'
import { SoundIcon } from './icons.tsx'

export const SpeakButton = ({ reading }: { reading: string }) =>
  canSpeak ? (
    <button type="button" className="pill" onClick={() => speak(reading)}>
      <SoundIcon />
      소리 듣기
    </button>
  ) : null
