// 자동사와 타동사 표시 — 뜻 옆의 작은 이름표와, 짝이 되는 두 말을 が·を 와 함께 나란히 놓은 것
import type { KanjiCard, Word } from '../dict/types.ts'
import { cardHref } from '../route.ts'

const NAME = { vi: '자동사', vt: '타동사' } as const

export const VoiceTag = ({ word }: { word: Word }) => (word.voice ? <small className="voice-tag">{NAME[word.voice]}</small> : null)

export const mateOf = (card: KanjiCard, word: Word): Word | undefined => (word.pair ? card.words.find((w) => w.key === word.pair) : undefined)

interface Props {
  card: KanjiCard
  word: Word
  /** 짝의 카드로 갈 수 있게 한다 */
  link?: boolean
  /** 읽기를 드러낸다. 답하기 전이나 읽기를 가린 카드에서는 주지 않는다 */
  reading?: boolean
  koOf?: (w: Word) => string | null
}

/** 짝이 없으면 아무것도 내지 않는다 */
export function VoicePair({ card, word, link = false, reading = false, koOf }: Props) {
  const mate = mateOf(card, word)
  if (!mate) return null
  return (
    <ul className="voice-pair">
      {(word.voice === 'vi' ? [word, mate] : [mate, word]).map((w) => {
        const phrase = (
          <>
            <small>
              {NAME[w.voice!]}
              {reading && <b lang="ja">{w.reading}</b>}
            </small>
            <span className="hit-word" lang="ja">
              <i>{w.voice === 'vi' ? '〜が' : '〜を'}</i>
              {w.headword[0]}
              <span className="tail-ink">{w.tail}</span>
            </span>
            {koOf && <small className="voice-ko">{koOf(w)}</small>}
          </>
        )
        return (
          <li key={w.key} className={w === word ? 'on' : undefined}>
            {link && w !== word ? <a href={cardHref(w.headword)}>{phrase}</a> : <span>{phrase}</span>}
          </li>
        )
      })}
    </ul>
  )
}
