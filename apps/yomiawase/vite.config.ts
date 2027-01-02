import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { loadMap } from './tools/lib/sources.ts'

/** 배포 주소의 경로. 앱 이름을 바꾸면 여기와 deploy.yml 의 복사 경로를 같이 고친다 */
const BASE = '/dokugakusha/yomiawase/'
const MODULES = ['virtual:kanji-map', 'virtual:rare-index']

/** 두 앱의 사전에서 뽑은 것을 모듈로 낸다 (모양은 src/vite-env.d.ts) */
function kanjiMap(): Plugin {
  let loaded: ReturnType<typeof loadMap> | undefined
  return {
    name: 'yomiawase-kanji-map',
    resolveId: (id) => (MODULES.includes(id) ? `\0${id}` : undefined),
    load(id) {
      if (!MODULES.some((m) => id === `\0${m}`)) return
      loaded ??= loadMap(import.meta.dirname)
      const data = id === `\0${MODULES[0]}` ? loaded.map : loaded.rare()
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(data))})`
    },
  }
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [react(), kanjiMap()],
}))
