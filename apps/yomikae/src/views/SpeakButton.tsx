// 읽기 듣기 단추. 음성이 없는 브라우저에서는 그리지 않는다
import { canSpeak, speak } from '../speech.ts'

export const SpeakButton = ({ reading }: { reading: string }) =>
  canSpeak ? (
    <button type="button" className="text-button strong" onClick={() => speak(reading)}>
      소리 듣기
    </button>
  ) : null
