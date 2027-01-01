// 서비스 워커를 등록하고, 새 판이 받아졌는지 화면에 알린다
import { useSyncExternalStore } from 'react'

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()
const setWaiting = (w: ServiceWorker | null) => {
  waiting = w
  listeners.forEach((l) => l())
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
  // 처음 설치할 때는 알리지 않는다. 지금 쓰는 판이 있을 때 받아진 것만 새 판이다
  const check = () => {
    if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
  }
  check()
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check))
  // 홈 화면 앱은 며칠씩 켜져 있기도 하다. 다시 볼 때마다 새 판을 찾는다
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {})
  })
}

export function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting?.postMessage('skip-waiting')
}

const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
export const useUpdateReady = () => useSyncExternalStore(subscribe, () => waiting !== null)
