// 이 기기의 설정과, 화면 모양에 바로 적용하는 일
import { createStore } from './store.ts'

export interface Settings {
  theme: 'system' | 'light' | 'dark'
  scale: 'sm' | 'md' | 'lg'
  /** 연습 한 번에 고를 한자 수. 한자마다 두 문제다 */
  kanji: 3 | 5 | 10
  /** 다시보기에서 읽기를 가려 두는가 */
  cover: boolean
  /** 음성의 voiceURI. 빈 글자면 알아서 고른다 */
  voice: string
  rate: 'slow' | 'normal' | 'fast'
}

export const DEFAULTS: Settings = { theme: 'system', scale: 'md', kanji: 5, cover: true, voice: '', rate: 'normal' }

const store = createStore<Partial<Settings>>('yomikae:settings:v1', {})
export const getSettings = (): Settings => ({ ...DEFAULTS, ...store.get() })
export const useSettings = (): Settings => ({ ...DEFAULTS, ...store.use() })

const FONT_SIZE = { sm: '15.5px', md: '', lg: '19.5px' }
const GROUND = { light: '#dde4dc', dark: '#0f1916' }

export function applyLook() {
  const { theme, scale } = getSettings()
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.fontSize = FONT_SIZE[scale]
  // 주소창과 상태 막대의 색. 기기의 모드와 다른 모양을 고르면 두 값을 같게 둔다
  for (const mode of ['light', 'dark'] as const) {
    document.querySelector(`meta[name=theme-color][media*=${mode}]`)?.setAttribute('content', GROUND[theme === 'system' ? mode : theme])
  }
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  store.update((s) => ({ ...s, [key]: value }))
  applyLook()
}
