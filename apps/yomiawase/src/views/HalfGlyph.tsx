// 반쪽 한자 글자 — 아는 쪽 절반만 먹이 든다. 왼쪽이 음독, 오른쪽이 훈독이다
import type { Side } from '../state.ts'

export const SIDE_LABEL: Record<Side, string> = { none: '기록 없음', learning: '배우는 중', known: '알아요' }

/** 글자 아래 두 줄은 배우는 중인 쪽을 알려 준다. 색을 못 가려도 자리로 읽힌다 */
export function HalfGlyph({ kanji, on, kun, fresh = false }: { kanji: string; on: Side; kun: Side; fresh?: boolean }) {
  return (
    <span className="half" data-on={on} data-kun={kun} data-fresh={fresh || undefined} aria-hidden="true">
      <span className="half-glyph" data-char={kanji} lang="ja">
        {kanji}
      </span>
      <span className="half-marks">
        <i />
        <i />
      </span>
    </span>
  )
}

export const describe = (on: Side, kun: Side) => `음독 ${SIDE_LABEL[on]}, 훈독 ${SIDE_LABEL[kun]}`
