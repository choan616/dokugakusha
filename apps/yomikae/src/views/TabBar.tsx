// 아래 막대 — 앱의 다섯 자리를 오간다. 문제를 푸는 화면과 한자 카드에는 두지 않는다
import { NOTES_HREF, REPORT_HREF, SETTINGS_HREF, TRAIN_HREF } from '../route.ts'

const TABS = [
  { id: 'find', href: '#/', label: '찾기' },
  { id: 'train', href: TRAIN_HREF, label: '연습' },
  { id: 'notes', href: NOTES_HREF, label: '단어장' },
  { id: 'report', href: REPORT_HREF, label: '리포트' },
  { id: 'settings', href: SETTINGS_HREF, label: '설정' },
] as const

export function TabBar({ at }: { at: (typeof TABS)[number]['id'] }) {
  return (
    <nav className="tabbar" aria-label="화면">
      {TABS.map((t) => (
        <a key={t.id} href={t.href} aria-current={t.id === at ? 'page' : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  )
}
