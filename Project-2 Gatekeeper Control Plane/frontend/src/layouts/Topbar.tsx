import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Menu, Search, UserRound, X } from 'lucide-react'
import { IconButton } from '../components/common/IconButton'
import { useAuth } from '../features/auth/AuthContext'

interface TopbarProps {
  onMenuToggle: () => void
  sidebarOpen?: boolean
}

export function Topbar({ onMenuToggle, sidebarOpen }: TopbarProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/routes?q=${encodeURIComponent(trimmed)}` : '/routes')
  }

  const scopeLabel =
    user?.role === 'PLATFORM_ADMIN'
      ? 'Platform scope'
      : user?.role === 'TENANT_ADMIN'
        ? 'Tenant scope'
        : 'Workspace'

  return (
    <header className="topbar">
      <div className="topbar__left">
        <IconButton
          label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="topbar__menu"
          aria-expanded={sidebarOpen}
          aria-controls="primary-sidebar"
          onClick={onMenuToggle}
        >
          {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
        </IconButton>

        <form className="topbar__search" role="search" onSubmit={handleSearch}>
          <Search size={21} aria-hidden="true" />
          <label className="sr-only" htmlFor="topbar-route-search">
            Search routes
          </label>
          <input
            id="topbar-route-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search routes..."
            autoComplete="off"
          />
        </form>
      </div>

      <div className="topbar__right">
        <span className="topbar__scope-pill">{scopeLabel}</span>

        <Link to="/services" className="topbar__icon-link" aria-label="View service health">
          <Bell size={20} aria-hidden="true" />
        </Link>

        {user && (
          <>
            <span className="topbar__divider" aria-hidden="true" />
            <div className="topbar__user">
              <span className="topbar__avatar avatar" aria-hidden="true">
                <UserRound size={19} />
              </span>
              <span className="topbar__user-text">
                <span className="topbar__username" title={user.username}>{user.username}</span>
                <span className="topbar__role">{user.role}</span>
              </span>
            </div>
          </>
        )}
      </div>
    </header>
  )
}
