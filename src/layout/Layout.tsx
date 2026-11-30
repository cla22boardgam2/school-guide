import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { NAV_ITEMS } from './nav'
import './layout.css'

type Props = { footer?: ReactNode }

export default function Layout({ footer }: Props) {
  const [moreOpen, setMoreOpen] = useState(false)
  const location = useLocation()
  const tabs = NAV_ITEMS.filter((n) => n.mobileTab)
  const rest = NAV_ITEMS.filter((n) => !n.mobileTab)
  const restActive = rest.some((n) => n.path === location.pathname)

  return (
    <div className="app">
      <nav className="sidebar" data-testid="sidebar" aria-label="메뉴">
        <div className="brand">📒 학교 길라잡이</div>
        {NAV_ITEMS.map((n) => (
          <NavLink key={n.path} to={n.path} end={n.path === '/'} className="side-link">
            <span className="icon" aria-hidden>
              {n.icon}
            </span>
            <span>{n.label}</span>
          </NavLink>
        ))}
        <div className="side-footer">{footer}</div>
      </nav>

      <main className="main">
        <Outlet />
      </main>

      {moreOpen && (
        <div className="more-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="more-menu" data-testid="more-menu" onClick={(e) => e.stopPropagation()}>
            {rest.map((n) => (
              <NavLink key={n.path} to={n.path} className="more-link" onClick={() => setMoreOpen(false)}>
                <span aria-hidden>{n.icon}</span> {n.label}
              </NavLink>
            ))}
            {footer && <div className="more-footer">{footer}</div>}
          </div>
        </div>
      )}

      <nav className="bottom-tabs" data-testid="bottom-tabs" aria-label="아래 메뉴">
        {tabs.map((n) => (
          <NavLink key={n.path} to={n.path} end={n.path === '/'} className="tab" onClick={() => setMoreOpen(false)}>
            <span className="icon" aria-hidden>
              {n.icon}
            </span>
            <span>{n.short ?? n.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={'tab' + (restActive || moreOpen ? ' active' : '')}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="icon" aria-hidden>
            ☰
          </span>
          <span>더보기</span>
        </button>
      </nav>
    </div>
  )
}
