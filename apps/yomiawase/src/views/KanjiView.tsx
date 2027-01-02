// 한자 한 장 — 숙어와 오쿠리가나 단어를 뜻으로 잇고, 어느 쪽을 채우면 되는지 알려 준다
import { kanjiHref, YOMENAI_URL, yomikaeCardUrl } from '../route.ts'
import { kindOf, type KanjiState, type Records, type Tally } from '../state.ts'
import type { Entry } from '../store.ts'
import type { HalfKanji, Idiom, KunWord } from '../types.ts'
import { describe, HalfGlyph, SIDE_LABEL } from './HalfGlyph.tsx'

/** 그 말을 풀어 본 결과. 안 풀었으면 아무것도 붙이지 않는다 */
function Mark({ tally }: { tally: Tally | undefined }) {
  if (!tally) return null
  return <span className="mark">{tally.missed ? '오답' : '정답'}</span>
}

function IdiomItem({ idiom, records }: { idiom: Idiom; records: Records }) {
  return (
    <div className="item">
      <p className="word" lang="ja">
        {idiom.headword}
      </p>
      <p className="reading">
        <span lang="ja">{idiom.reading}</span> <Mark tally={records.idioms.get(idiom.id)} />
      </p>
      {idiom.ko && <p className="ko">{idiom.ko}</p>}
    </div>
  )
}

function WordItem({ word, records }: { word: KunWord; records: Records }) {
  return (
    <div className="item">
      <p className="word">
        <a href={yomikaeCardUrl(word.headword)} lang="ja">
          {word.headword}
        </a>
      </p>
      <p className="reading">
        <span lang="ja">{word.reading}</span> <Mark tally={records.words.get(word.key)} />
      </p>
      {word.ko && <p className="ko">{word.ko}</p>}
    </div>
  )
}

/** 비어 있는 쪽의 다음 할 일 */
function Next({ card, state }: { card: HalfKanji; state: KanjiState }) {
  const kind = kindOf(state)
  if (kind === 'whole') return <p className="next">숙어로도 혼자서도 읽을 수 있는 온전한 한자예요.</p>
  const openOn = state.onReadings.filter((r) => r.reading.main && r.side !== 'known')
  const openKun = state.kunReadings.filter((r) => r.reading.main && r.side !== 'known')
  const word = openKun[0]?.reading.words[0]
  return (
    <div className="next">
      <p>
        {kind === 'half'
          ? state.on === 'known'
            ? '숙어로는 읽을 수 있어요. 훈독만 채우면 온전해져요.'
            : '혼자 쓰일 때는 읽을 수 있어요. 음독만 채우면 온전해져요.'
          : '아직 어느 쪽도 안 찼어요.'}
      </p>
      <p className="actions">
        {state.on !== 'known' && (
          <a className="main-action to-on" href={YOMENAI_URL}>
            요메나이에서 <span lang="ja">{openOn.map((r) => r.reading.reading).join('·')}</span> 채우기
          </a>
        )}
        {state.kun !== 'known' && word && (
          <a className="main-action to-kun" href={yomikaeCardUrl(word.headword)}>
            yomikae에서 <span lang="ja">{word.headword}</span> 보기
          </a>
        )}
      </p>
      {state.on !== 'known' && openOn[0]?.reading.idioms[0] && (
        <p className="quiet">
          요메나이는 첫 화면이 열려요. 찾기에서 <span lang="ja">{openOn[0].reading.idioms[0].headword}</span>를 담아 두면 하루 뒤부터 문제로 나와요.
        </p>
      )}
      {card.links.length === 0 && <p className="quiet">뜻이 바로 이어지는 숙어는 없어요.</p>}
    </div>
  )
}

export function KanjiView({ entry, records, list }: { entry: Entry; records: Records; list: readonly Entry[] }) {
  const { card, state } = entry
  const at = list.indexOf(entry)
  const idioms = new Map(card.on.flatMap((r) => r.idioms).map((i) => [i.id, i]))
  const words = new Map(card.kun.flatMap((r) => r.words).map((w) => [w.key, w]))
  const linkedIdioms = new Set(card.links.map(([id]) => id))
  const linkedWords = new Set(card.links.map(([, key]) => key))
  const unverified = [...words.values()].some((w) => !w.verified)
  // 뒤로 가기가 한자를 하나씩 되짚지 않고 지도로 간다
  const go = (e: Entry) => location.replace(kanjiHref(e.card.kanji))

  return (
    <main className="page">
      <nav className="bar">
        <a className="back" href="#/">
          지도
        </a>
        <span className="steps">
          <button type="button" className="pill" disabled={at <= 0} onClick={() => go(list[at - 1])}>
            앞 한자
          </button>
          <button type="button" className="pill" disabled={at >= list.length - 1} onClick={() => go(list[at + 1])}>
            다음 한자
          </button>
        </span>
      </nav>

      <header className="sheet box">
        <h1 aria-label={`${card.kanji}, ${describe(state.on, state.kun)}`}>
          <HalfGlyph kanji={card.kanji} on={state.on} kun={state.kun} />
        </h1>
        <div className="sheet-side on-ink">
          <p className="sheet-name">
            음독 <b>{SIDE_LABEL[state.on]}</b>
          </p>
          {state.onReadings.map(({ reading, side, tally }) => (
            <p key={reading.pairId} className={reading.main ? '' : 'minor'}>
              <span lang="ja">{reading.reading}</span>{' '}
              <small>{tally ? `${tally.seen}번 중 ${tally.seen - tally.wrong}번 정답` : SIDE_LABEL[side]}</small>
            </p>
          ))}
        </div>
        <div className="sheet-side kun-ink">
          <p className="sheet-name">
            훈독 <b>{SIDE_LABEL[state.kun]}</b>
          </p>
          {state.kunReadings.map(({ reading, side }) => (
            <p key={reading.stem} className={reading.main ? '' : 'minor'}>
              <span lang="ja">{reading.stem}</span> <small>{SIDE_LABEL[side]}</small>
            </p>
          ))}
        </div>
      </header>

      <Next card={card} state={state} />

      {card.links.length > 0 && (
        <section aria-labelledby="links">
          <h2 id="links">뜻으로 잇기</h2>
          <ul className="links box">
            {card.links.map(([id, key]) => (
              <li key={key}>
                <IdiomItem idiom={idioms.get(id)!} records={records} />
                <WordItem word={words.get(key)!} records={records} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rest box" aria-label="그 밖의 말">
        <div>
          <h2 className="on-ink">다른 숙어</h2>
          {card.on.map((r) => r.idioms.filter((i) => !linkedIdioms.has(i.id)).map((i) => <IdiomItem key={i.id} idiom={i} records={records} />))}
        </div>
        <div>
          <h2 className="kun-ink">다른 단어</h2>
          {card.kun.map((r) => r.words.filter((w) => !linkedWords.has(w.key)).map((w) => <WordItem key={w.key} word={w} records={records} />))}
        </div>
      </section>

      <footer className="quiet">
        <p>음독은 자주 쓰는 읽기를 3번 이상 만나 오답이 20% 이하일 때, 훈독은 자주 쓰는 읽기마다 단어 하나를 2번 이상 풀고 마지막 답이 맞을 때 차요.</p>
        {unverified && <p>뜻과 이음은 아직 검수하지 않은 초안이에요.</p>}
      </footer>
    </main>
  )
}
