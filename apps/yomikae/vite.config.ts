import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { writeServiceWorker } from './tools/lib/precache.ts'

/** 배포 주소의 경로. 앱 이름을 바꾸면 여기와 deploy.yml 의 복사 경로를 같이 고친다 */
const BASE = '/dokugakusha/yomikae/'
const ROOT = import.meta.dirname

/** 빌드가 끝난 폴더의 파일 목록으로 sw.js 를 만든다. dev 서버에는 서비스 워커가 없다 */
const serviceWorker = (): Plugin => ({
  name: 'yomikae-service-worker',
  apply: 'build',
  closeBundle() {
    const { files, version } = writeServiceWorker(join(ROOT, 'dist'), readFileSync(join(ROOT, 'src', 'sw.js'), 'utf8'))
    console.log(`서비스 워커 ${version}, 파일 ${files.length}개`)
  },
})

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [react(), serviceWorker()],
}))
