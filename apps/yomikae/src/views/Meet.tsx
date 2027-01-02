// 첫 만남 한 장 — 처음 보는 말의 읽기와 뜻과 예문을 먼저 보인다. 채점하지 않고, 문제는 조금 뒤에 나온다
import type { KanjiCard, Word } from '../dict/types.ts'
import { koOf } from '../review.ts'
import { useVotes } from '../votes.ts'
import { ExampleLine } from './Example.tsx'
import { usePhysicalKeys } from './Keypad.tsx'
import { SpeakButton } from './SpeakButton.tsx'
import { VoicePair, VoiceTag } from './Voice.tsx'
import { WordStand } from './WordStand.tsx'

const ignore = () => {}

export function Meet({ card, word, onNext }: { card: KanjiCard; word: Word; onNext: () => void }) {
  const votes = useVotes()
  usePhysicalKeys({ onKey: ignore, onBack: ignore, onEnter: onNext })
  return (
    <>
      <div className="stage quiz done meet">
        <p className="verdict">처음 만나는 말</p>
        <div className="word" role="img" aria-label={`${word.headword}, 읽기 ${word.reading}`}>
          <WordStand word={word} ruby={word.stem} />
        </div>
        <div className="senses">
          <p>
            {koOf(word, votes) ?? <span lang="en">{word.en.join(', ')}</span>} <VoiceTag word={word} />
          </p>
          <SpeakButton reading={word.reading} />
        </div>
      </div>
      <div className="after">
        <VoicePair card={card} word={word} reading />
        {word.example && <ExampleLine example={word.example} />}
      </div>
      <div className="next">
        <button type="button" onClick={onNext}>
          다음
        </button>
      </div>
    </>
  )
}
