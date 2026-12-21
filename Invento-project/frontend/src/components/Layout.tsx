import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../app/AuthProvider'
import { api } from '../lib/api'
import type { Role } from '../types'
import { cn } from './ui'

interface NavItem {
  to: string
  label: string
  roles?: Role[]
  badge?: boolean
}

/* Navigation groups and labels follow the frontend design specification. */
const navigation: { section: string; items: NavItem[] }[] = [
  {
    section: 'Overview',
    items: [{ to: '/', label: 'Dashboard' }],
  },
  {
    section: 'Catalog',
    items: [
      { to: '/products', label: 'Products' },
      { to: '/categories', label: 'Categories' },
      { to: '/suppliers', label: 'Suppliers' },
    ],
  },
  {
    section: 'Operations',
    items: [
      { to: '/warehouses', label: 'Warehouses' },
      { to: '/inventory', label: 'Inventory' },
      { to: '/reservations', label: 'Reservations' },
      { to: '/inventory/movements', label: 'Stock movements' },
      {
        to: '/inventory/receipts',
        label: 'Stock receiving',
        roles: ['ADMIN', 'INVENTORY_MANAGER'],
      },
      {
        to: '/inventory/adjustments',
        label: 'Stock adjustment',
        roles: ['ADMIN', 'INVENTORY_MANAGER'],
      },
    ],
  },
  {
    section: 'Orders',
    items: [
      { to: '/orders', label: 'Orders' },
      { to: '/orders/history', label: 'Order history' },
      { to: '/orders/new', label: 'Create order', roles: ['ADMIN', 'ORDER_MANAGER'] },
    ],
  },
  {
    section: 'Engagement',
    items: [
      { to: '/notifications', label: 'Notifications', badge: true },
      { to: '/reports', label: 'Reports' },
      { to: '/insights', label: 'Insights' },
    ],
  },
  {
    section: 'Insights',
    items: [
      { to: '/insights/forecast', label: 'Demand forecasting', roles: ['ADMIN', 'INVENTORY_MANAGER'] },
      { to: '/insights/allocation', label: 'Warehouse allocation', roles: ['ADMIN', 'ORDER_MANAGER'] },
      { to: '/reservations/expiry', label: 'Reservation expiry', roles: ['ADMIN', 'INVENTORY_MANAGER'] },
      { to: '/insights/anomalies', label: 'Inventory anomalies', roles: ['ADMIN', 'INVENTORY_MANAGER'] },
    ],
  },
  {
    section: 'Admin',
    items: [
      { to: '/users', label: 'Users', roles: ['ADMIN'] },
      { to: '/admin/roles', label: 'Roles & permissions', roles: ['ADMIN'] },
      { to: '/profile', label: 'Settings' },
    ],
  },
]

export function Layout() {
  const { session, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const unread = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.get<{ unread: number }>('/api/v1/notifications/unread-count'),
    refetchInterval: 60_000,
    retry: 0,
  })

  const signOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const query = term.trim()
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : '/products')
    setMenuOpen(false)
  }

  const nav = (
    <nav className="scrollbar-hidden flex-1 space-y-5 overflow-y-auto px-3 pb-6">
      {navigation.map((group) => {
        const items = group.items.filter((item) => !item.roles || hasRole(...item.roles))
        if (items.length === 0) return null
        return (
          <div key={group.section}>
            <p className="label-mono px-2.5 pb-1.5 text-ink-500">{group.section}</p>
            <ul className="space-y-px">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/' || item.to === '/orders'}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center justify-between rounded-[3px] px-2.5 py-[7px] text-[13px] transition',
                        isActive
                          ? 'bg-ink-800 text-white'
                          : 'text-ink-300 hover:bg-ink-800/60 hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              'h-1 w-1 rounded-full',
                              isActive ? 'bg-brand-500' : 'bg-ink-600',
                            )}
                          />
                          {item.label}
                        </span>
                        {item.badge && (unread.data?.unread ?? 0) > 0 ? (
                          <span className="num rounded-[2px] bg-brand-500 px-1.5 py-px font-mono text-[10px] font-semibold text-ink-950">
                            {unread.data?.unread}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-ink-50 lg:flex">
      <aside className="hidden w-[232px] shrink-0 flex-col border-r border-ink-800 bg-ink-950 text-ink-300 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-ink-800/80 px-4 py-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-brand-300">
            Nexus Inventory OS
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[3px] border border-ink-700 bg-ink-900 font-mono text-[10px] font-bold text-brand-300">
              IN
            </span>
            <div>
              <p className="text-[13px] font-semibold leading-tight text-white">Nexus</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400">
                Enterprise inventory
              </p>
            </div>
          </div>
        </div>
        {nav}
        <div className="border-t border-ink-800 px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-500">
            Signed in as
          </p>
          <p className="mt-1 truncate text-[12px] text-ink-200">
            {session?.user.fullName ?? session?.user.username}
          </p>
          <p className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-brand-300">
            {session?.user.roles.join(' · ')}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/95 backdrop-blur">
          <div className="flex items-center gap-2 px-3 py-2 sm:px-5">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="rounded-[3px] border border-ink-200 p-1.5 text-ink-600 lg:hidden"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
            >
              ☰
            </button>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-ink-400 xl:block">
              app.enterprise-inventory.local
            </span>
            <form onSubmit={submitSearch} className="ml-auto flex flex-1 justify-end xl:ml-6 xl:flex-none">
              <div className="relative w-full max-w-xs">
                <span className="pointer-events-none absolute left-2 top-1/2 -tranink-y-1/2 font-mono text-[11px] text-ink-400">
                  ⌕
                </span>
                <input
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="Search products by name or SKU"
                  aria-label="Search products"
                  className="w-full rounded-[3px] border border-ink-200 bg-ink-50 py-1.5 pl-7 pr-2 font-mono text-[11px] text-ink-700 placeholder:text-ink-400 focus:border-brand-500 focus:bg-white focus:outline-none"
                />
              </div>
            </form>
            <div className="ml-1 flex items-center gap-2 border-l border-ink-200 pl-2">
              <div className="hidden text-right sm:block">
                <p className="text-[12px] font-medium leading-tight text-ink-800">
                  {session?.user.fullName ?? session?.user.username}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400">
                  {session?.user.roles.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[12px] font-medium text-ink-700 hover:bg-ink-50"
              >
                Sign out
              </button>
            </div>
          </div>
          {menuOpen ? (
            <div className="scrollbar-hidden max-h-[70vh] overflow-y-auto border-t border-ink-200 bg-ink-950 pb-4 pt-3 lg:hidden">
              {nav}
            </div>
          ) : null}
        </header>

        <main className="grid-paper flex-1 px-3 py-4 sm:px-5 sm:py-6">
          <div className="mx-auto w-full max-w-[1180px]">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-ink-200 bg-white px-4 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-400">
            Nexus · Enterprise inventory &amp; order management · Baseline application
          </p>
        </footer>
      </div>
    </div>
  )
}
