// 서비스 워커 — 앱 전체를 받아 두고 오프라인에서 연다. 빌드가 파일 목록과 판 번호를 채워 넣는다 (tools/lib/precache.ts)
const VERSION = '__VERSION__'
const FILES = __FILES__
const PREFIX = 'yomikae-app-'
const CACHE = PREFIX + VERSION

self.addEventListener('install', (e) => {
  // reload 는 브라우저에 남은 옛 파일이 섞이는 것을 막는다 (GitHub Pages 는 10분 동안 옛것을 준다)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
  // skipWaiting 을 부르지 않는다. 새 판은 사용자가 「바꾸기」를 누르거나 앱을 모두 닫은 뒤에 바뀐다
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // 같은 도메인의 다른 앱 캐시는 건드리지 않는다
      const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE)
      await Promise.all(old.map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (e) => {
  if (e.data === 'skip-waiting') void self.skipWaiting()
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      // 서버가 Vary 를 붙이면 받아 둘 때와 쓸 때의 머리말이 달라 못 찾는다. 파일은 주소만으로 정해지므로 무시한다
      const key = e.request.mode === 'navigate' ? './index.html' : e.request
      const hit = await cache.match(key, { ignoreSearch: true, ignoreVary: true })
      return hit ?? fetch(e.request)
    })(),
  )
})
