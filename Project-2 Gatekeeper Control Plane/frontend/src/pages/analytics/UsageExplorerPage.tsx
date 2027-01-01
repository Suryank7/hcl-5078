import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '../../api/client'
import { organizationsApi } from '../../api/organizations.api'
import { useAuth } from '../../features/auth/AuthContext'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { DataTable } from '../../components/common/DataTable'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { StatusPill } from '../../components/common/StatusPill'
import { TimeRangeMenu } from '../../components/common/TimeRangeMenu'
import type { AccessEvent, Page } from '../../types/api'
import { formatDuration, formatTime, statusTone } from '../../lib/format'

const OUTCOME_OPTIONS = [
  { value: '', label: 'All outcomes' },
  { value: 'SUCCESS', label: 'SUCCESS' },
  { value: 'ROUTE_NOT_FOUND', label: 'ROUTE_NOT_FOUND' },
  { value: 'METHOD_NOT_ALLOWED', label: 'METHOD_NOT_ALLOWED' },
  { value: 'RATE_LIMITED', label: 'RATE_LIMITED' },
  { value: 'UPSTREAM_TIMEOUT', label: 'UPSTREAM_TIMEOUT' },
  { value: 'UPSTREAM_ERROR', label: 'UPSTREAM_ERROR' },
]

const METHOD_OPTIONS = [
  { value: '', label: 'All methods' },
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'PATCH', label: 'PATCH' },
  { value: 'DELETE', label: 'DELETE' },
]

const RATE_LIMITED_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 'true', label: 'Rate limited only' },
  { value: 'false', label: 'Not rate limited' },
]

const TIME_RANGE_OPTIONS = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All available time' },
  { value: 'custom', label: 'Custom range' },
]

const RANGE_HOURS: Record<string, number> = {
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
}

export function UsageExplorerPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isPlatform = user?.role === 'PLATFORM_ADMIN'

  const [selectedOrgId, setSelectedOrgId] = useState('')
  const orgId = isPlatform
    ? selectedOrgId
      ? Number(selectedOrgId)
      : null
    : user?.organizationId ?? null

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: organizationsApi.list,
    enabled: isPlatform,
  })
  const organizations = useMemo(() => orgsQuery.data ?? [], [orgsQuery.data])

  useEffect(() => {
    if (!isPlatform || selectedOrgId || organizations.length === 0) return
    setSelectedOrgId(String(organizations[0]!.id))
  }, [isPlatform, selectedOrgId, organizations])

  const [timeRange, setTimeRange] = useState('24h')
  const [anchor, setAnchor] = useState(() => Date.now())
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [routeId, setRouteId] = useState('')
  const [method, setMethod] = useState('')
  const [outcome, setOutcome] = useState('')
  const [rateLimited, setRateLimited] = useState('')
  const [page, setPage] = useState(0)
  const size = 20

  const windowRange = useMemo(() => {
    if (timeRange === 'all') return { from: '', to: '' }
    if (timeRange === 'custom') return { from: customFrom, to: customTo }
    const hours = RANGE_HOURS[timeRange] ?? 24
    return {
      from: new Date(anchor - hours * 60 * 60 * 1000).toISOString(),
      to: new Date(anchor).toISOString(),
    }
  }, [timeRange, anchor, customFrom, customTo])

  const query = useQuery({
    queryKey: [
      'analytics',
      'requests',
      {
        ...windowRange,
        routeId,
        method,
        outcome,
        rateLimited,
        page,
        size,
        orgId,
        isPlatform,
      },
    ],
    enabled: !isPlatform || orgId !== null,
    queryFn: async () => {
      const res = await analyticsApi.get<Page<AccessEvent>>('/api/analytics/requests', {
        params: {
          from: windowRange.from || undefined,
          to: windowRange.to || undefined,
          routeId: routeId || undefined,
          method: method || undefined,
          outcome: outcome || undefined,
          rateLimited: rateLimited === '' ? undefined : rateLimited === 'true',
          page,
          size,
          organizationId: isPlatform ? orgId ?? undefined : undefined,
        },
      })
      return res.data
    },
  })

  const clearFilters = () => {
    setTimeRange('24h')
    setAnchor(Date.now())
    setCustomFrom('')
    setCustomTo('')
    setRouteId('')
    setMethod('')
    setOutcome('')
    setRateLimited('')
    setPage(0)
  }

  const data = query.data
  const rows: AccessEvent[] = data?.content ?? []
  const total = data?.totalElements ?? 0
  const totalPages = data?.totalPages ?? 0
  const currentPage = data?.number ?? page

  const ax = query.error as { response?: { status?: number; data?: { message?: string } } } | null
  const status = ax?.response?.status

  const breadcrumb = (
    <Breadcrumb
      items={[
        { label: 'Workspace' },
        { label: 'Analytics', href: '/analytics' },
        { label: 'Usage explorer' },
      ]}
    />
  )

  const scopeBadge = (
    <StatusPill tone="warning" caps className="page-badge">
      {isPlatform ? 'Platform records' : 'Tenant records'}
    </StatusPill>
  )

  const title = 'Usage explorer'
  const subtitle = 'Filter request activity and inspect individual records.'

  const filterCard = (
    <section className="usage-filter-card" aria-label="Filter activity">
      <div className="usage-filter-card__head">
        <h2 className="usage-filter-card__title">Filter activity</h2>
        <Button variant="ghost" className="btn-sm usage-filter-card__clear" onClick={clearFilters}>
          Clear filters
        </Button>
      </div>
      <div className="usage-filter-grid">
        {isPlatform && (
          <Select
            label="Organization"
            value={selectedOrgId}
            onChange={(e) => {
              setSelectedOrgId(e.target.value)
              setPage(0)
            }}
            options={organizations.map((org) => ({
              value: String(org.id),
              label: `${org.name} (${org.slug})`,
            }))}
          />
        )}
        <TimeRangeMenu
          label="Time range"
          value={timeRange}
          options={TIME_RANGE_OPTIONS}
          onChange={(next) => {
            setTimeRange(next)
            setAnchor(Date.now())
            setPage(0)
          }}
        />
        <Input
          label="Route ID"
          value={routeId}
          onChange={(e) => {
            setRouteId(e.target.value)
            setPage(0)
          }}
          placeholder="All routes"
        />
        <Select
          label="Method"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value)
            setPage(0)
          }}
          options={METHOD_OPTIONS}
        />
        <Select
          label="Response"
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value)
            setPage(0)
          }}
          options={OUTCOME_OPTIONS}
        />
        <Select
          label="Rate limited"
          value={rateLimited}
          onChange={(e) => {
            setRateLimited(e.target.value)
            setPage(0)
          }}
          options={RATE_LIMITED_OPTIONS}
        />
      </div>
      {timeRange === 'custom' && (
        <div className="usage-filter-custom">
          <Input
            label="From (ISO)"
            value={customFrom}
            onChange={(e) => {
              setCustomFrom(e.target.value)
              setPage(0)
            }}
            placeholder="2026-01-01T00:00:00Z"
          />
          <Input
            label="To (ISO)"
            value={customTo}
            onChange={(e) => {
              setCustomTo(e.target.value)
              setPage(0)
            }}
            placeholder="2026-01-02T00:00:00Z"
          />
        </div>
      )}
    </section>
  )

  if (isPlatform && orgsQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        <LoadingSkeleton rows={6} height={32} />
      </div>
    )
  }

  if (isPlatform && orgsQuery.isError) {
    const orgsStatus =
      (orgsQuery.error as { response?: { status?: number } } | null)?.response?.status ?? 0
    const message =
      orgsStatus === 403
        ? 'You do not have permission to view organizations.'
        : orgsStatus === 401
          ? 'Sign in required to view usage data.'
          : 'Failed to load organizations.'
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        <ErrorAlert error={{ status: orgsStatus, message, errors: null, timestamp: new Date().toISOString() }} />
      </div>
    )
  }

  if (isPlatform && organizations.length === 0) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        <Card>
          <EmptyState
            title="No organizations available"
            message="Create an organization before viewing usage records."
          />
        </Card>
      </div>
    )
  }

  if (query.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        {filterCard}
        <LoadingSkeleton rows={6} height={32} />
      </div>
    )
  }

  if (query.isError) {
    const message =
      status === 403
        ? 'You do not have permission to view usage data.'
        : status === 401
          ? 'Sign in required to view usage data.'
          : ax?.response?.data?.message ?? 'Failed to load usage data.'
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        {filterCard}
        <ErrorAlert error={{ status: status ?? 0, message, errors: null, timestamp: new Date().toISOString() }} />
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
      {filterCard}

      {rows.length === 0 ? (
        <Card className="card--table usage-table-card">
          <div className="card-header">
            <div className="card-header__text">
              <h2 className="card-header__title">Request records</h2>
              <p className="card-header__subtitle">No records match the selected filters.</p>
            </div>
          </div>
          <EmptyState
            title="No usage data"
            message="No request events match the current filters."
          />
        </Card>
      ) : (
        <Card className="card--table usage-table-card">
          <div className="card-header">
            <div className="card-header__text">
              <h2 className="card-header__title">Request records</h2>
              <p className="card-header__subtitle">
                Recorded gateway events for the selected filters. Select a row to inspect its details.
              </p>
            </div>
            <StatusPill tone="info" caps small>
              {total} rows
            </StatusPill>
          </div>
          <DataTable<AccessEvent>
            rows={rows}
            keyField="eventId"
            caption="Request records"
            onRowClick={(row) =>
              navigate(
                isPlatform
                  ? `/analytics/requests/${row.eventId}?organizationId=${row.organizationId}`
                  : `/analytics/requests/${row.eventId}`,
              )
            }
            columns={[
              {
                key: 'occurredAt',
                header: 'Time',
                render: (r) => (
                  <span className="cell-time">
                    <span className="cell-mono">{formatTime(r.occurredAt)}</span>
                    <span className="cell-sub">{r.eventId}</span>
                  </span>
                ),
              },
              {
                key: 'requestMethod',
                header: 'Method',
                width: '110px',
                render: (r) => <span className="cell-method">{r.requestMethod}</span>,
              },
              {
                key: 'routePath',
                header: 'Path',
                render: (r) => <span className="path-link">{r.routePath}</span>,
              },
              {
                key: 'responseStatus',
                header: 'Status',
                width: '120px',
                render: (r) => (
                  <StatusPill tone={statusTone(r.responseStatus)} small>
                    {r.responseStatus ?? '—'}
                  </StatusPill>
                ),
              },
              {
                key: 'durationMs',
                header: 'Latency',
                width: '120px',
                render: (r) => <span className="cell-latency">{formatDuration(r.durationMs)}</span>,
              },
              {
                key: 'routeName',
                header: 'Route',
                render: (r) => r.routeName ?? r.routeId,
              },
              {
                key: 'outcome',
                header: 'Outcome',
                render: (r) => r.outcome,
              },
            ]}
          />
          <div className="table-footer usage-table-footer">
            <span>
              {total} {total === 1 ? 'row' : 'rows'}
            </span>
            <div className="table-footer__pager">
              <span>
                Page {currentPage + 1} of {Math.max(totalPages, 1)}
              </span>
              {totalPages > 1 && (
                <div className="pager-buttons">
                  <Button
                    variant="secondary"
                    className="btn-sm"
                    disabled={currentPage <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    className="btn-sm"
                    disabled={currentPage + 1 >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      <p className="page-note">
        Usage records are read from the analytics service request log. Payload bodies are not stored
        and are not displayed.
      </p>
    </div>
  )
}
