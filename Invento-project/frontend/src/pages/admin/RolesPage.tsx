import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, describeError } from '../../lib/api'
import { useUsers } from '../../lib/hooks'
import {
  Badge,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  SectionTabs,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import type { Role, User } from '../../types'

interface RoleDefinition {
  role: Role
  description: string
  scope: string
  access: string
  tone: 'indigo' | 'blue' | 'green' | 'slate'
}

/* Scope and access follow the security matrix in the specification. */
const definitions: RoleDefinition[] = [
  {
    role: 'ADMIN',
    description: 'System administration',
    scope: 'All modules',
    access: 'Full access',
    tone: 'indigo',
  },
  {
    role: 'INVENTORY_MANAGER',
    description: 'Stock operations',
    scope: 'Inventory',
    access: 'Read / write',
    tone: 'blue',
  },
  {
    role: 'ORDER_MANAGER',
    description: 'Order operations',
    scope: 'Orders',
    access: 'Read / write',
    tone: 'green',
  },
  {
    role: 'VIEWER',
    description: 'Read-only access',
    scope: 'All registers',
    access: 'Read',
    tone: 'slate',
  },
]

export function RolesPage() {
  const [tab, setTab] = useState('Roles')
  const [q, setQ] = useState('')
  const users = useUsers({ size: 100 })
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<User>('/api/v1/auth/me'),
    retry: 0,
  })

  const counts = useMemo(() => {
    const map = new Map<Role, number>()
    ;(users.data?.content ?? []).forEach((user) => {
      user.roles.forEach((role) => map.set(role, (map.get(role) ?? 0) + 1))
    })
    return map
  }, [users.data])

  const term = q.trim().toLowerCase()
  const rows = definitions.filter(
    (definition) =>
      !term ||
      definition.role.toLowerCase().includes(term) ||
      definition.description.toLowerCase().includes(term),
  )

  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        description="Role and permission overview for the four baseline application roles."
        meta={
          <>
            <Badge tone="indigo">Admin only</Badge>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
              {definitions.length} roles defined
            </span>
          </>
        }
      />

      {tab === 'Roles' ? (
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search role or scope"
            aria-label="Search roles"
            className="sm:max-w-xs"
          />
        </div>
      ) : null}

      <SectionTabs tabs={['Roles', 'Assignment summary']} active={tab} onChange={setTab} />

      {users.isLoading ? <LoadingState /> : null}
      {users.isError ? (
        <ErrorState message={describeError(users.error)} onRetry={() => users.refetch()} />
      ) : null}

      {tab === 'Roles' ? (
        <div className="mt-3">
          <TableShell>
            <thead>
              <tr>
                <Th>Role</Th>
                <Th>Description</Th>
                <Th>Scope</Th>
                <Th>Access</Th>
                <Th className="text-right">Users</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((definition) => (
                <tr key={definition.role} className="hover:bg-ink-50/70">
                  <Td>
                    <Badge tone={definition.tone}>{definition.role}</Badge>
                  </Td>
                  <Td>{definition.description}</Td>
                  <Td className="text-ink-600">{definition.scope}</Td>
                  <Td className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-600">
                    {definition.access}
                  </Td>
                  <Td className="num text-right font-medium">{counts.get(definition.role) ?? 0}</Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <p className="mt-2 text-[11px] text-ink-400">
            Authorities travel inside the signed access token and every service checks them again.
            Hiding a control in this console never grants or removes access. Your role:{' '}
            <span className="font-mono uppercase">{me.data?.roles.join(', ') ?? '—'}</span>.
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <TableShell>
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Email</Th>
                <Th>Roles</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {(users.data?.content ?? []).map((user) => (
                <tr key={user.id}>
                  <Td>
                    <p className="font-medium text-ink-800">{user.username}</p>
                    <p className="text-[11px] text-ink-400">{user.fullName ?? '—'}</p>
                  </Td>
                  <Td className="text-ink-600">{user.email}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {user.roles.map((role) => (
                        <Badge key={role} tone="slate">
                          {role}
                        </Badge>
                      ))}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={user.enabled ? 'green' : 'red'}>
                      {user.enabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </div>
      )}
    </div>
  )
}
