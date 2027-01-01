import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** 배포 주소의 경로. 앱 이름을 바꾸면 여기와 deploy.yml 의 복사 경로를 같이 고친다 */
const BASE = '/dokugakusha/okurigana/'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [react()],
}))
