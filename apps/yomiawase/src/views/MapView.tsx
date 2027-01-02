// 한자 지도 — 학년별로 늘어놓은 한자를 아는 쪽만 칠한다
import type { Filter } from '../App.tsx'
import { kanjiHref, YOMENAI_URL, YOMIKAE_DIAGNOSE_URL } from '../route.ts'
import { kindOf, type Side } from '../state.ts'
import type { Entry, Snapshot } from '../store.ts'
import { describe, HalfGlyph } from './HalfGlyph.tsx'

const GRADES = [1, 2, 3, 4, 5, 6, 8]
const gradeLabel = (g: number) => (g === 8 ? '중학교' : `초등 ${g}학년`)

const FILTERS: { id: Filter; label: string; sample?: [Side, Side] }[] = [
  { id: 'all', label: '모두' },
  { id: 'half', label: '반쪽', sample: ['known', 'none'] },
  { id: 'whole', label: '온전', sample: ['known', 'known'] },
  { id: 'empty', label: '빈 한자', sample: ['none', 'none'] },
]
/** 오래 쉬었다 열면 한꺼번에 많아진다. 지도에는 모두 표시된다 */
const SHOW_FRESH = 5
const NOTHING: Record<Exclude<Filter, 'all'>, string> = {
  half: '반쪽인 한자가 없어요.',
  whole: '아직 온전한 한자가 없어요. 반쪽인 한자의 나머지 한쪽을 채우면 여기 모여요.',
  empty: '빈 한자가 없어요.',
}

/** 한쪽 기록이 통째로 없으면 무엇을 하면 되는지 알려 준다 */
function Start({ has }: { has: Snapshot['has'] }) {
  if (has.yomenai && has.yomikae) return null
  return (
    <section className="start">
      <p>
        {!has.yomenai && !has.yomikae
          ? '아직 기록이 없어 지도가 비어 있어요. 두 앱에서 진단을 한 번씩 마치면 칠해지기 시작해요.'
          : has.yomenai
            ? 'yomikae 기록이 없어 오른쪽이 비어 있어요. yomikae의 수준 진단을 마치면 칠해지기 시작해요.'
            : '요메나이 기록이 없어 왼쪽이 비어 있어요. 요메나이의 진입 진단을 마치면 칠해지기 시작해요.'}
      </p>
      <p className="start-links">
        {!has.yomenai && (
          <a className="link on-ink" href={YOMENAI_URL}>
            요메나이 열기
          </a>
        )}
        {!has.yomikae && (
          <a className="link kun-ink" href={YOMIKAE_DIAGNOSE_URL}>
            yomikae 진단 열기
          </a>
        )}
      </p>
      <p className="quiet">홈 화면에 설치한 앱의 기록은 아직 못 읽어요. 같은 브라우저에서 푼 것만 보여요.</p>
    </section>
  )
}

export function MapView({
  snapshot,
  filter,
  onFilter,
  shown,
}: {
  snapshot: Snapshot
  filter: Filter
  onFilter: (f: Filter) => void
  shown: readonly Entry[]
}) {
  const { entries, fresh } = snapshot
  const count = (f: Filter) => (f === 'all' ? entries.length : entries.filter((e) => kindOf(e.state) === f).length)
  return (
    <main className="page">
      <header className="map-head">
        <h1>
          반쪽 한자 <small lang="en">yomiawase</small>
        </h1>
        <ul className="legend">
          <li className="on-ink">왼쪽은 음독, 요메나이</li>
          <li className="kun-ink">오른쪽은 훈독, yomikae</li>
        </ul>
      </header>

      <Start has={snapshot.has} />

      {fresh.length > 0 && (
        <p className="fresh" role="status">
          새로 온전해진 한자 {fresh.length > SHOW_FRESH && `${fresh.length}자`}{' '}
          {fresh.slice(0, SHOW_FRESH).map((k) => (
            <a key={k} href={kanjiHref(k)} lang="ja">
              {k}
            </a>
          ))}
        </p>
      )}

      <div className="filters" role="group" aria-label="지도에 보일 한자">
        {FILTERS.map(({ id, label, sample }) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => onFilter(id)}>
            {sample && <HalfGlyph kanji="字" on={sample[0]} kun={sample[1]} />}
            <span>
              {label} <b>{count(id)}</b>
            </span>
          </button>
        ))}
      </div>

      {shown.length === 0 && filter !== 'all' && <p className="quiet">{NOTHING[filter]}</p>}
      {GRADES.map((g) => {
        const list = shown.filter((e) => e.card.grade === g)
        if (list.length === 0) return null
        return (
          <section key={g} className="grade" aria-labelledby={`grade-${g}`}>
            <h2 id={`grade-${g}`}>{gradeLabel(g)}</h2>
            <ul className="grid">
              {list.map(({ card, state }) => (
                <li key={card.kanji}>
                  <a href={kanjiHref(card.kanji)} aria-label={`${card.kanji}, ${describe(state.on, state.kun)}`}>
                    <HalfGlyph kanji={card.kanji} on={state.on} kun={state.kun} fresh={fresh.includes(card.kanji)} />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </main>
  )
}
