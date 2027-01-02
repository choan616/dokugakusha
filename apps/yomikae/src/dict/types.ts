// 앱이 읽는 사전(public/dict/words.json)의 모양 — tools/build-dict.ts 가 쓰고 화면이 읽는다

export interface Example {
  text: string
  /** 문장 안에 나온 모양 (활용형) */
  surface: string
  /** Tatoeba 문장 번호 */
  tatoeba: string
  /** 읽기를 단 문장 「彼[かれ]は」. 아직 안 단 예문에는 없다 */
  ruby?: string
  /** 한국어 해석 초안 */
  ko?: string
  /** 가나로만 적혀 읽기가 드러나는 예문 — 읽기를 연 뒤에만 보인다 */
  kanaOnly: boolean
}

export interface Word {
  /** `{JMdict id}:{표기}` */
  key: string
  headword: string
  tail: string
  reading: string
  /** 한자가 맡는 읽기 */
  stem: string
  /** 한국어 뜻 초안. 아직 안 쓴 단어는 null */
  ko: string | null
  verified: boolean
  /** 초안을 쓴 쪽이 자신 없어 먼저 봐 달라고 표시한 뜻 */
  doubt: boolean
  en: string[]
  example: Example | null
  /** 사전이 흔한 말로 표시했는가 */
  common: boolean
  /** 말의 난이도 1~5. 읽기가 갈리는 한자의 말에만 있다 */
  level?: number
  /** 같은 표기의 다른 읽기 */
  also?: string[]
  /** 자동사 vi, 타동사 vt. 둘 다거나 동사가 아니면 없다 */
  voice?: 'vi' | 'vt'
  /** 자동사와 타동사의 짝이 되는 말의 key (下がる·下げる) */
  pair?: string
  /** 경계를 잘못 끊은 꼬리 */
  wrongTails?: string[]
}

export interface KanjiCard {
  kanji: string
  /** 꼬리에 따라 읽기가 갈리는 상용한자 — 오늘의 한자가 여기서 나온다 */
  splits: boolean
  /** 일본 학교에서 배우는 학년 (1~6, 중학교는 8). 상용한자가 아니면 null */
  grade: number | null
  /** 음독 (히라가나) */
  on: string[]
  words: Word[]
}

export interface Dict {
  source: string
  cards: KanjiCard[]
}
