// 단어장 묶음(읽는 책)별 「읽게 된 말」 표시 — 홈·단어장·세션 요약이 같이 쓴다 (책 중심 B3)
import { hasHangul } from '../lib/hangul.ts'
import type { BookReadable } from '../core/corrected.ts'
import { RollNumber } from './RollNumber.tsx'

/** 묶음 이름은 사용자가 지은 것이라 일본어일 때만 `lang="ja"` 를 단다 */
export function BookName({ name }: { name: string }) {
  return <span lang={hasHangul(name) ? undefined : 'ja'}>{name}</span>
}

/** 「法廷占拠에서 읽게 된 말 412 / 782」, 늘어난 수를 주면 「… 412 +3」 */
export function BookReadableText({ book, gain = false }: { book: BookReadable; gain?: boolean }) {
  return (
    <>
      <BookName name={book.list} />에서 읽게 된 말{' '}
      <b>{gain ? <RollNumber from={book.readable - book.gained} to={book.readable} /> : book.readable}</b>
      {gain ? (
        <span className="dim stat-gain"> +{book.gained}</span>
      ) : (
        <span className="dim"> / {book.size}</span>
      )}
    </>
  )
}
