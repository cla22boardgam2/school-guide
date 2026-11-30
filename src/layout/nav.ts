export type NavItem = { path: string; label: string; icon: string; mobileTab: boolean; short?: string }

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: '홈', icon: '🏠', mobileTab: true },
  { path: '/approval', label: '결재라인', icon: '📝', mobileTab: true, short: '결재' },
  { path: '/contacts', label: '내선번호', icon: '📞', mobileTab: true, short: '내선' },
  { path: '/accounts', label: '사이트 계정', icon: '🔑', mobileTab: true, short: '계정' },
  { path: '/supplies', label: '비품', icon: '📦', mobileTab: false },
  { path: '/worklogs', label: '업무 기록', icon: '🗂', mobileTab: false },
  { path: '/diary', label: '다이어리', icon: '📔', mobileTab: false },
  { path: '/settings', label: '설정', icon: '⚙️', mobileTab: false },
]
