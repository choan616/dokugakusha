// 단어장을 리스트로 볼지 카드로 볼지 — 기기별로 기억한다 (2026-10-01)
//
// 이벤트가 아니라 **보기 취향**이다. 기기마다 달라도 자료는 안 갈리므로 `currentList.ts`
// 와 같이 localStorage 에 둔다. `settings.ts` 에 넣지 않은 이유는 거기 저장이 데이터 버전을
// 올려 홈·리포트 캐시를 버리기 때문이다 (보기 전환이 캐시를 날릴 이유가 없다)
//
// 볼 묶음(2026-12-25)도 같은 취향이라 여기 둔다. `currentList.ts` 의 「지금 담는 묶음」과는 따로다 —
// 옛 책을 훑어본다고 새로 담는 말의 자리까지 바뀌면 안 된다
export type WordlistView = 'list' | 'card'

const KEY = 'yomenai:wordlistView'

export function loadWordlistView(): WordlistView {
  try {
    return localStorage.getItem(KEY) === 'card' ? 'card' : 'list'
  } catch {
    return 'list'
  }
}

export function saveWordlistView(view: WordlistView): void {
  try {
    if (view === 'list') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, view)
  } catch {
    /* 프라이빗 모드 — 이번 세션만 */
  }
}

const FILTER_KEY = 'yomenai:wordlistFilter'

/** 볼 묶음 이름. `null` 이면 전체다 */
export function loadWordlistFilter(): string | null {
  try {
    return localStorage.getItem(FILTER_KEY) || null
  } catch {
    return null
  }
}

export function saveWordlistFilter(name: string | null): void {
  try {
    if (name === null) localStorage.removeItem(FILTER_KEY)
    else localStorage.setItem(FILTER_KEY, name)
  } catch {
    /* 프라이빗 모드 — 이번 세션만 */
  }
}

/**
 * 줄을 고친 뒤의 메모. 메모를 안 건드린 쓰기(묶음 옮기기)는 `edited` 가 없으므로 있던 메모를 지킨다 —
 * 지우면 그다음 쓰기가 메모 없는 이벤트로 쌓여 메모가 정말로 사라진다 (2026-12-25)
 */
export function memoAfter(current: string | undefined, edited: string | undefined): string | undefined {
  return edited === undefined ? current : edited.trim() || undefined
}
