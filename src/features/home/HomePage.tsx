import { useMemo, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { formatKoreanDate, todayLocal } from '../../lib/date'
import { searchAll, type SearchKind } from '../../lib/search'
import { useTable } from '../../lib/useTable'
import type { Account, ApprovalLine, Contact, DiaryEntry, Supply, WorkLog } from '../../lib/types'
import ErrorBox from '../../ui/ErrorBox'
import { formatSteps } from '../approval/formatSteps'
import './home.css'

const KIND_ICON: Record<SearchKind, string> = {
  approval: '📝',
  contact: '📞',
  account: '🔑',
  supply: '📦',
  worklog: '🗂',
  diary: '📔',
}

export default function HomePage() {
  const approval = useTable<ApprovalLine>('approval_lines', { orderBy: 'sort_order', ascending: true })
  const contacts = useTable<Contact>('contacts', { orderBy: 'created_at', ascending: true })
  const accounts = useTable<Account>('accounts', { orderBy: 'site_name', ascending: true })
  const supplies = useTable<Supply>('supplies', { orderBy: 'name', ascending: true })
  const worklogs = useTable<WorkLog>('work_logs', { orderBy: 'date', ascending: false })
  const diary = useTable<DiaryEntry>('diary', { orderBy: 'date', ascending: false })
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const hits = useMemo(
    () =>
      searchAll(
        {
          approval: approval.rows,
          contacts: contacts.rows,
          accounts: accounts.rows,
          supplies: supplies.rows,
          worklogs: worklogs.rows,
          diary: diary.rows,
        },
        query,
      ).slice(0, 30),
    [approval.rows, contacts.rows, accounts.rows, supplies.rows, worklogs.rows, diary.rows, query],
  )

  const today = todayLocal()
  const todayDiary = diary.rows.find((d) => d.date === today)
  const recent = [...worklogs.rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
  const favApproval = approval.rows.filter((l) => l.favorite)
  const favContacts = contacts.rows.filter((c) => c.favorite)

  const tables = [approval, contacts, accounts, supplies, worklogs, diary]
  const error = tables.find((t) => t.error)?.error

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, hits.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && hits[active]) {
      navigate(hits[active].path)
    } else if (e.key === 'Escape') {
      setQuery('')
    }
  }

  return (
    <div>
      <div className="home-search">
        <input
          placeholder="🔍 이름, 업무, 사이트 검색… (예: 체험, 김, 나이스)"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKey}
          aria-label="통합 검색"
          autoFocus
        />
        {query.trim() && (
          <div className="results" data-testid="search-results" role="listbox">
            {hits.length === 0 ? (
              <div className="muted" style={{ padding: '10px 12px' }}>
                찾는 내용이 없어요
              </div>
            ) : (
              hits.map((h, i) => (
                <button
                  key={h.kind + h.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  className={'result' + (i === active ? ' active' : '')}
                  onClick={() => navigate(h.path)}
                >
                  <span aria-hidden>{KIND_ICON[h.kind]}</span>
                  <strong>{h.title}</strong>
                  <span className="detail">{h.detail}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {error && <ErrorBox message={error} onRetry={() => tables.forEach((t) => void t.reload())} />}

      <div className="home-grid">
        <section className="card" data-testid="fav-approval">
          <h2>
            ⭐ 즐겨찾는 결재라인 <Link to="/approval">전체 ›</Link>
          </h2>
          {favApproval.length === 0 ? (
            <div className="muted">결재라인 화면에서 ⭐ 를 눌러 추가하세요</div>
          ) : (
            favApproval.map((l) => (
              <div key={l.id} className="home-row">
                <strong>{l.name}</strong>
                <div className="muted" style={{ fontSize: 13 }}>
                  {formatSteps(l.steps)}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card" data-testid="fav-contacts">
          <h2>
            ⭐ 자주 거는 내선 <Link to="/contacts">전체 ›</Link>
          </h2>
          {favContacts.length === 0 ? (
            <div className="muted">내선번호 화면에서 ⭐ 를 눌러 추가하세요</div>
          ) : (
            favContacts.map((c) => (
              <div key={c.id} className="home-row" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>
                  <strong>{c.name || c.department}</strong> <span className="muted">{c.role || (c.name ? c.department : '')}</span>
                </span>
                <a href={`tel:${c.extension}`} style={{ fontWeight: 700 }}>
                  {c.extension}
                </a>
              </div>
            ))
          )}
        </section>

        <section className="card" data-testid="today-box">
          <h2>
            📔 오늘 · 최근 업무 <Link to="/diary">다이어리 ›</Link>
          </h2>
          <div className="home-row">
            <div className="muted" style={{ fontSize: 12 }}>
              {formatKoreanDate(today)}
            </div>
            {todayDiary ? (
              <div style={{ whiteSpace: 'pre-wrap' }}>{todayDiary.content}</div>
            ) : (
              <Link to="/diary" className="muted">
                오늘 메모 쓰기
              </Link>
            )}
          </div>
          {recent.map((w) => (
            <div key={w.id} className="home-row" data-testid="recent-log">
              <span className="muted" style={{ fontSize: 12, marginRight: 6 }}>
                {formatKoreanDate(w.date)}
              </span>
              <Link to="/worklogs" style={{ color: 'inherit', textDecoration: 'none' }}>
                {w.title}
              </Link>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
