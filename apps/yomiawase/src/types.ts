// 두 사전을 한자마다 묶은 것의 모양 — tools/lib/map.ts 가 빌드할 때 만들고 화면이 읽는다

export interface Idiom {
  /** 요메나이의 숙어 id */
  id: string
  headword: string
  reading: string
  ko: string | null
}

export interface OnReading {
  /** 요메나이의 (한자, 음독) 쌍 id. `焦:on:しょう` */
  pairId: string
  reading: string
  /** 이 음독으로 읽는 요메나이 기본 사전의 숙어 수 */
  count: number
  /** 음독 쪽이 차려면 알아야 하는 읽기 */
  main: boolean
  /** 화면에 보일 숙어. 흔한 것부터다 */
  idioms: Idiom[]
}

export interface KunWord {
  /** yomikae의 단어 key. 기록의 idiomId 와 같다 */
  key: string
  headword: string
  reading: string
  ko: string | null
  verified: boolean
}

export interface KunReading {
  /** 한자가 맡는 읽기 */
  stem: string
  /** 훈독 쪽이 차려면 알아야 하는 읽기 */
  main: boolean
  words: KunWord[]
}

export interface HalfKanji {
  kanji: string
  /** 일본 학교에서 배우는 학년 (1~6, 중학교는 8) */
  grade: number
  on: OnReading[]
  kun: KunReading[]
  /** 뜻이 통하는 [숙어 id, 단어 key] */
  links: [string, string][]
}

/** 쌍 id → 그 음독으로 읽는 숙어의 id. 보이지 않는 숙어의 기록도 세려고 둔다 */
export type PairIndex = Record<string, string[]>

export interface KanjiMap {
  cards: HalfKanji[]
  index: PairIndex
}
