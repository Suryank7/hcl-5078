import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Building2, LayoutGrid, Route, LineChart, Server, LogOut, Moon, Sun } from 'lucide-react'
import { useAuth } from '../features/auth/AuthContext'

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/routes', label: 'API Routes', icon: Route, end: false },
  { to: '/analytics', label: 'Analytics', icon: LineChart, end: false },
  { to: '/services', label: 'Services', icon: Server, end: false },
]

interface SidebarProps {
  open?: boolean
  onClose?: () => void
}

function initialsFor(username?: string) {
  if (!username) return 'GK'
  const parts = username.trim().split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
  }
  return username.slice(0, 2).toUpperCase()
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const { user, logout } = useAuth()
  const items = user?.role === 'PLATFORM_ADMIN'
    ? [...navItems, { to: '/organizations', label: 'Organizations', icon: Building2, end: false }]
    : user?.role === 'TENANT_ADMIN'
      ? [...navItems, { to: '/organization', label: 'Organization', icon: Building2, end: false }]
      : navItems
  const [darkMode, setDarkMode] = useState(
    () => document.documentElement.dataset.theme === 'dark',
  )

  const toggleDarkMode = () => {
    const next = !darkMode
    setDarkMode(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    try {
      window.localStorage.setItem('gatekeeper-theme', next ? 'dark' : 'light')
    } catch {
      // Ignore storage failures; the theme still applies for this session.
    }
  }

  return (
    <aside id="primary-sidebar" className={`sidebar ${open ? 'open' : ''}`} aria-label="Primary navigation">
      <div className="sidebar__brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 20V8.5A3.5 3.5 0 0 1 8.5 5h7A3.5 3.5 0 0 1 19 8.5V20" />
            <path d="M9 20v-8.5A2.5 2.5 0 0 1 11.5 9h1A2.5 2.5 0 0 1 15 11.5V20" />
            <path d="M5 20h4M15 20h4" />
          </svg>
        </span>
        <span className="sidebar__brand-text nav-label">
          <span className="sidebar__brand-name">Gatekeeper</span>
          <span className="sidebar__brand-sub">API CONTROL PLANE</span>
        </span>
      </div>

      <div className="sidebar__section-label nav-label">Workspace</div>

      <nav className="sidebar__nav" aria-label="Workspace">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
              title={item.label}
            >
              <Icon size={20} aria-hidden="true" />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="sidebar__footer">
        <button
          type="button"
          className="sidebar__theme"
          onClick={toggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={darkMode}
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {darkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          <span className="sidebar__theme-label nav-label">Dark mode</span>
        </button>
        <div className="sidebar__divider" aria-hidden="true" />
        {user ? (
          <div className="sidebar__user">
            <span className="avatar" aria-hidden="true">
              {initialsFor(user.username)}
            </span>
            <span className="sidebar__user-text nav-label">
              <span className="sidebar__user-name" title={user.username}>{user.username}</span>
              <span className="sidebar__user-meta">Signed-in session</span>
            </span>
            <button
              type="button"
              className="sidebar__signout"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="sidebar__user">
            <span className="avatar" aria-hidden="true">GK</span>
            <span className="sidebar__user-text nav-label">
              <span className="sidebar__user-name">Workspace</span>
              <span className="sidebar__user-meta">Not signed in</span>
            </span>
          </div>
        )}
      </div>
    </aside>
  )
}
