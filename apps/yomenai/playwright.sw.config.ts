// 서비스 워커 확인 전용 설정 — 빌드한 앱(vite preview)에서 저장·오프라인을 본다. `npm run e2e:sw`
//
// 기본 설정(playwright.config.ts)은 dev 서버라 서비스 워커가 없다(vite.config.ts 의 devOptions).
// 그래서 2026-12-06 저장소 이름이 바뀐 뒤 저장 규칙이 옛 주소에 남은 것을 아무 테스트도 못 잡았다.
import { readFileSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const PORT = 4173
// 주소는 빌드 결과에서 읽는다 — 여기에 따로 적으면 base 가 바뀔 때 같이 어긋난다
const { scope } = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8')) as { scope: string }

export default defineConfig({
  testDir: './tests/sw',
  timeout: 240_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}${scope}`,
    channel: 'chrome',
    permissions: ['camera'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    timeout: 60_000,
  },
})
