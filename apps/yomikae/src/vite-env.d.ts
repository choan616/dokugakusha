// 빌드가 채워 넣는 환경 변수의 타입
/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Google Drive 백업의 OAuth 클라이언트 ID. 비밀값이 아니라 브라우저에 그대로 드러나는 값이다 */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}
