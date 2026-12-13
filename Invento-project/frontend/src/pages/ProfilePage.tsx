import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../app/AuthProvider'
import { Badge, Card, ErrorState, LoadingState, PageHeader } from '../components/ui'
import { api, describeError } from '../lib/api'
import { formatDateTime } from '../lib/format'
import type { User } from '../types'

export function ProfilePage() {
  const { session } = useAuth()
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<User>('/api/v1/auth/me'),
  })

  if (me.isLoading) return <LoadingState />
  if (me.isError) return <ErrorState message={describeError(me.error)} onRetry={() => me.refetch()} />

  const user = me.data

  return (
    <div>
      <PageHeader title="My profile" description="Your account details and current session." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Account</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Username</dt>
              <dd className="mt-0.5 font-medium text-slate-800">{user?.username}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Full name</dt>
              <dd className="mt-0.5 text-slate-800">{user?.fullName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-0.5 text-slate-800">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Status</dt>
              <dd className="mt-0.5">
                <Badge tone={user?.enabled ? 'green' : 'red'}>{user?.enabled ? 'Enabled' : 'Disabled'}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Last login</dt>
              <dd className="mt-0.5 text-slate-800">{formatDateTime(user?.lastLoginAt)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Roles and session</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(user?.roles ?? []).map((role) => (
              <Badge key={role} tone="indigo">
                {role}
              </Badge>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Access token expires at {formatDateTime(session?.expiresAt)}. Sign out and sign in again to renew it.
          </p>
          <p className="mt-4 text-xs text-slate-500">
            Role permissions are enforced by the backend. Hiding a button in this interface is only a
            convenience and does not grant or remove access.
          </p>
        </Card>
      </div>
    </div>
  )
}
