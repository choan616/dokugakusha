// 앱 시작점
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App.tsx'
import { registerServiceWorker } from './appUpdate.ts'
import { applyLook } from './settings.ts'

applyLook()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// 등록에 실패해도 앱은 그대로 쓸 수 있다. 오프라인에서만 안 열린다
if (import.meta.env.PROD) registerServiceWorker().catch(() => {})
