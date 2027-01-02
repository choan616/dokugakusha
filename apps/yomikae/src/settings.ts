// 이 기기의 설정과, 화면 모양에 바로 적용하는 일
import { createStore } from './store.ts'

export interface Settings {
  theme: 'system' | 'light' | 'dark'
  /** 글자 크기. 100 이 보통이다 */
  scale: number
  /** 연습 한 번에 고를 한자 수. 한자마다 두 문제다 */
  kanji: number
  /** 다시보기에서 읽기를 가려 두는가 */
  cover: boolean
  /** 음성의 voiceURI. 빈 글자면 알아서 고른다 */
  voice: string
  /** 음성 빠르기. 1 이 음성의 본래 빠르기다 */
  rate: number
}

export const DEFAULTS: Settings = { theme: 'system', scale: 100, kanji: 5, cover: true, voice: '', rate: 0.9 }

export const RANGE = {
  scale: { min: 90, max: 115, step: 5 },
  kanji: { min: 3, max: 10, step: 1 },
  rate: { min: 0.6, max: 1.2, step: 0.05 },
}

/** 세 단계 가운데 고르던 때의 값 */
const OLD: Record<string, number> = { sm: 90, md: 100, lg: 115, slow: 0.75, normal: 0.9, fast: 1.05 }

/** 저장된 값을 지금의 모양으로 읽는다. 알 수 없는 값은 기본값이 된다 */
export function readSettings(saved: Record<string, unknown>): Settings {
  const out = { ...DEFAULTS, ...saved } as Settings
  for (const key of ['scale', 'kanji', 'rate'] as const) {
    const v = typeof saved[key] === 'string' ? OLD[saved[key]] : saved[key]
    const { min, max } = RANGE[key]
    out[key] = typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : DEFAULTS[key]
  }
  return out
}

const store = createStore<Partial<Settings>>('yomikae:settings:v1', {})
export const getSettings = (): Settings => readSettings(store.get())
export const useSettings = (): Settings => readSettings(store.use())

/** index.css 의 :root 글자 크기 */
const BASE_PX = 17
const GROUND = { light: '#dde4dc', dark: '#0f1916' }

export function applyLook() {
  const { theme, scale } = getSettings()
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.fontSize = scale === 100 ? '' : `${(BASE_PX * scale) / 100}px`
  // 주소창과 상태 막대의 색. 기기의 모드와 다른 모양을 고르면 두 값을 같게 둔다
  for (const mode of ['light', 'dark'] as const) {
    document.querySelector(`meta[name=theme-color][media*=${mode}]`)?.setAttribute('content', GROUND[theme === 'system' ? mode : theme])
  }
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  store.update((s) => ({ ...s, [key]: value }))
  applyLook()
}
