// 선 아이콘 — 요메나이의 `src/app/icons.tsx` 에서 쓰는 것만 옮겼다. 연습의 연필만 새로 그렸다
import type { ReactNode } from 'react'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

export const SearchIcon = () => (
  <Icon>
    <circle cx="11" cy="11" r="6.2" />
    <path d="m15.6 15.6 4.4 4.4" />
  </Icon>
)

export const PencilIcon = () => (
  <Icon>
    <path d="M4.5 19.5l1-4.3L16 4.7a1 1 0 0 1 1.4 0l1.9 1.9a1 1 0 0 1 0 1.4L8.8 18.5z" />
    <path d="m13.8 6.9 3.3 3.3" />
  </Icon>
)

export const BookmarkIcon = () => (
  <Icon>
    <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-3.6L5.5 20V5.5a1 1 0 0 1 1-1z" />
  </Icon>
)

export const ReportIcon = () => (
  <Icon>
    <path d="M5.5 20v-6M12 20V5M18.5 20v-9.5" />
  </Icon>
)

export const SettingsIcon = () => (
  <Icon>
    <path d="M4 7h8M16.5 7H20M4 12h3.5M12 12h8M4 17h10M18.5 17H20" />
    <circle cx="14.2" cy="7" r="2.1" />
    <circle cx="9.7" cy="12" r="2.1" />
    <circle cx="16.4" cy="17" r="2.1" />
  </Icon>
)

export const SoundIcon = () => (
  <Icon>
    <path d="M4 9.5h3.1L12 5.6v12.8L7.1 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" />
    <path d="M15.4 9.4a3.7 3.7 0 0 1 0 5.2" />
    <path d="M17.9 6.9a7.2 7.2 0 0 1 0 10.2" />
  </Icon>
)
