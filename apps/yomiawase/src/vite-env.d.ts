// 빌드할 때 만들어지는 모듈의 모양
/// <reference types="vite/client" />

declare module 'virtual:kanji-map' {
  const map: import('./types.ts').KanjiMap
  export default map
}
declare module 'virtual:rare-index' {
  const index: import('./types.ts').PairIndex
  export default index
}
