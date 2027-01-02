// 빌드할 때 만들어지는 모듈의 모양
/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 두 앱과 같은 Google OAuth 클라이언트 ID. 비밀값이 아니라 브라우저에 그대로 드러나는 값이다 */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

declare module 'virtual:kanji-map' {
  const map: import('./types.ts').KanjiMap
  export default map
}
declare module 'virtual:rare-index' {
  const index: import('./types.ts').PairIndex
  export default index
}
