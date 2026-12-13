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
}

const navigation: { section: string; items: NavItem[] }[] = [
  {
    section: 'Overview',
    items: [
      { to: '/', label: 'Dashboard' },
      { to: '/reports', label: 'Reports' },
      { to: '/notifications', label: 'Notifications' },
    ],
  },
  {
    section: 'Catalogue',
    items: [
      { to: '/products', label: 'Products' },
      { to: '/categories', label: 'Categories' },
      { to: '/suppliers', label: 'Suppliers' },
    ],
  },
  {
    section: 'Inventory',
    items: [
      { to: '/inventory', label: 'Stock overview' },
      { to: '/warehouses', label: 'Warehouses' },
      { to: '/inventory/receipts', label: 'Receive stock', roles: ['ADMIN', 'INVENTORY_MANAGER'] },
      { to: '/inventory/adjustments', label: 'Adjust stock', roles: ['ADMIN', 'INVENTORY_MANAGER'] },
      { to: '/inventory/movements', label: 'Movement history' },
      { to: '/inventory/low-stock', label: 'Low stock' },
      { to: '/reservations', label: 'Reservations' },
    ],
  },
  {
    section: 'Orders',
    items: [
      { to: '/orders', label: 'Orders' },
      { to: '/orders/new', label: 'Create order', roles: ['ADMIN', 'ORDER_MANAGER'] },
    ],
  },
  {
    section: 'Administration',
    items: [
      { to: '/users', label: 'Users & roles', roles: ['ADMIN'] },
      { to: '/profile', label: 'My profile' },
    ],
  },
]

export function Layout() {
  const { session, logout, hasRole } = useAuth()
  const navigate = useNavigate()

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

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-300 lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            IN
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Invento</p>
            <p className="text-xs text-slate-400">Inventory &amp; Orders</p>
          </div>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
          {navigation.map((group) => {
            const items = group.items.filter((item) => !item.roles || hasRole(...item.roles))
            if (items.length === 0) return null
            return (
              <div key={group.section}>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.section}
                </p>
                <ul className="space-y-0.5">
                  {items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center justify-between rounded-lg px-3 py-2 text-sm transition',
                            isActive
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white',
                          )
                        }
                      >
                        <span>{item.label}</span>
                        {item.to === '/notifications' && (unread.data?.unread ?? 0) > 0 ? (
                          <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {unread.data?.unread}
                          </span>
                        ) : null}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white">
              IN
            </span>
            <span className="text-sm font-semibold text-slate-900">Invento</span>
          </div>
          <p className="hidden text-sm text-slate-500 lg:block">
            Enterprise inventory and order operations console
          </p>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-800">{session?.user.fullName ?? session?.user.username}</p>
              <p className="text-xs text-slate-500">{session?.user.roles.join(', ')}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:px-6">
          Invento · Enterprise Inventory &amp; Order Management
        </footer>
      </div>
    </div>
  )
}
