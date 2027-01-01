import { useEffect, useMemo } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { analyticsApi } from '../../api/client'
import { organizationsApi } from '../../api/organizations.api'
import { useAuth } from '../../features/auth/AuthContext'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { StatusPill } from '../../components/common/StatusPill'
import { Select } from '../../components/common/Select'
import type { AccessEvent } from '../../types/api'
import {
  formatDateTime,
  formatDuration,
  outcomeTone,
  responseGroupFor,
  statusTone,
} from '../../lib/format'

const OUTCOME_TONE_CLASS: Record<string, string> = {
  success: 'outcome-pill--success',
  warning: 'outcome-pill--warning',
  danger: 'outcome-pill--danger',
}

export function RequestDetailsPage() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isPlatform = user?.role === 'PLATFORM_ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const searchOrgId = searchParams.get('organizationId') ?? ''

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: organizationsApi.list,
    enabled: isPlatform,
  })
  const organizations = useMemo(() => orgsQuery.data ?? [], [orgsQuery.data])

  const selectOrganization = (value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('organizationId', value)
    else next.delete('organizationId')
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    if (!isPlatform || searchOrgId || organizations.length === 0) return
    selectOrganization(String(organizations[0]!.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlatform, searchOrgId, organizations])

  const scopedOrgId = searchOrgId || (organizations[0] ? String(organizations[0].id) : '')
  const orgId = isPlatform
    ? scopedOrgId
      ? Number(scopedOrgId)
      : null
    : user?.organizationId ?? null

  const query = useQuery({
    queryKey: ['analytics', 'request', eventId, orgId],
    queryFn: async () => {
      const res = await analyticsApi.get<AccessEvent>(
        `/api/analytics/requests/${encodeURIComponent(eventId!)}`,
        { params: { organizationId: orgId ?? undefined } },
      )
      return res.data
    },
    enabled: !!eventId && (!isPlatform || orgId !== null),
  })

  const ax = query.error as { response?: { status?: number; data?: { message?: string } } } | null
  const statusCode = ax?.response?.status

  const breadcrumb = (
    <Breadcrumb
      items={[
        { label: 'Workspace' },
        { label: 'Analytics', href: '/analytics' },
        { label: 'Usage explorer', href: '/analytics/requests' },
        { label: 'Request details' },
      ]}
    />
  )

  const title = 'Request details'
  const subtitle = 'Inspect the metadata associated with one gateway activity record.'

  const scopePicker = isPlatform ? (
    <section className="usage-filter-card" aria-label="Organization scope">
      <div className="usage-filter-grid">
        <Select
          label="Organization"
          value={scopedOrgId}
          onChange={(e) => selectOrganization(e.target.value)}
          options={organizations.map((org) => ({
            value: String(org.id),
            label: `${org.name} (${org.slug})`,
          }))}
        />
      </div>
    </section>
  ) : null

  if (!eventId) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        {scopePicker}
        <Card>
          <EmptyState title="No event selected" message="Select an event from the usage explorer." />
        </Card>
      </div>
    )
  }

  if (isPlatform && orgsQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        <LoadingSkeleton rows={6} height={24} />
      </div>
    )
  }

  if (isPlatform && orgsQuery.isError) {
    const orgsStatus =
      (orgsQuery.error as { response?: { status?: number } } | null)?.response?.status ?? 0
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        <ErrorAlert
          error={{
            status: orgsStatus,
            message:
              orgsStatus === 403
                ? 'You do not have permission to view organizations.'
                : orgsStatus === 401
                  ? 'Sign in required to view this event.'
                  : 'Failed to load organizations.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  if (isPlatform && organizations.length === 0) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        <Card>
          <EmptyState
            title="No organizations available"
            message="Create an organization before viewing event details."
          />
        </Card>
      </div>
    )
  }

  if (query.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        {scopePicker}
        <div className="identity-card identity-card--request">
          <LoadingSkeleton rows={2} height={20} />
        </div>
        <LoadingSkeleton rows={6} height={24} />
      </div>
    )
  }

  if (query.isError) {
    const message =
      statusCode === 404
        ? 'Event not found.'
        : statusCode === 403
          ? 'You do not have permission to view this event.'
          : statusCode === 401
            ? 'Sign in required to view this event.'
            : statusCode === 400
              ? 'Organization context is required to view this event.'
              : ax?.response?.data?.message ?? 'Failed to load event details.'
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        {scopePicker}
        <ErrorAlert error={{ status: statusCode ?? 0, message, errors: null, timestamp: new Date().toISOString() }} />
        <div className="diagnostic-actions">
          <Button variant="secondary" onClick={() => navigate('/analytics/requests')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to usage explorer
          </Button>
        </div>
      </div>
    )
  }

  const e = query.data
  if (!e) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
        <Card>
          <EmptyState title="No event data" message="Event data is not available." />
        </Card>
      </div>
    )
  }

  const outcome = outcomeTone(e.outcome)
  const outcomeClass = OUTCOME_TONE_CLASS[outcome] ?? ''

  return (
    <div className="page">
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumb={breadcrumb}
        actions={
          <>
            <Button
              variant="secondary"
              className="btn-sm"
              onClick={() => navigate('/analytics/requests')}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Usage explorer
            </Button>
            <StatusPill tone="warning" caps className="page-badge">
              Event record
            </StatusPill>
          </>
        }
      />

      <span className="sr-only">Event details</span>

      {scopePicker}

      <section className="identity-card identity-card--request" aria-label="Request record identity">
        <div className="identity-card__text">
          <span className="eyebrow">Request record</span>
          <div className="identity-card__request-id">{e.eventId}</div>
        </div>
        <div className="identity-card__request-right">
          <StatusPill tone={statusTone(e.responseStatus)} caps>
            HTTP {e.responseStatus ?? '—'}
          </StatusPill>
          <span className="identity-card__event-caption">Event {e.eventId}</span>
        </div>
      </section>

      <div className="grid-request">
        <Card title="Request summary" className="request-summary-card">
          <dl className="definition-list">
            <div className="definition-row">
              <dt>Timestamp</dt>
              <dd>{formatDateTime(e.occurredAt)}</dd>
            </div>
            <div className="definition-row">
              <dt>Method / Path</dt>
              <dd>
                <span className="method-path">
                  <span className="cell-method">{e.requestMethod}</span>
                  <span className="path-link">{e.routePath}</span>
                </span>
              </dd>
            </div>
            <div className="definition-row">
              <dt>Route label</dt>
              <dd>{e.routeName ?? e.routeId}</dd>
            </div>
            <div className="definition-row">
              <dt>Response status</dt>
              <dd>
                <StatusPill tone={statusTone(e.responseStatus)} small>
                  {e.responseStatus ?? '—'}
                </StatusPill>
              </dd>
            </div>
            <div className="definition-row">
              <dt>Response duration</dt>
              <dd>{formatDuration(e.durationMs)}</dd>
            </div>
            <div className="definition-row">
              <dt>Response group</dt>
              <dd>{responseGroupFor(e.responseStatus)}</dd>
            </div>
            <div className="definition-row">
              <dt>Outcome</dt>
              <dd>
                <span className={`outcome-pill ${outcomeClass}`.trim()}>{e.outcome}</span>
              </dd>
            </div>
          </dl>

          <dl className="definition-grid definition-secondary">
            <div className="definition-row">
              <dt>Route ID</dt>
              <dd className="mono">{e.routeId}</dd>
            </div>
            <div className="definition-row">
              <dt>Organization ID</dt>
              <dd>{e.organizationId}</dd>
            </div>
            <div className="definition-row">
              <dt>Configuration version</dt>
              <dd>v{e.configurationVersion}</dd>
            </div>
            <div className="definition-row">
              <dt>Rate limited</dt>
              <dd>{e.rateLimited ? 'Yes' : 'No'}</dd>
            </div>
            <div className="definition-row">
              <dt>Rate limit</dt>
              <dd>{e.rateLimitLimit ?? '—'}</dd>
            </div>
            <div className="definition-row">
              <dt>Remaining</dt>
              <dd>{e.rateLimitRemaining ?? '—'}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Diagnostic context" className="diagnostic-card">
          <div className="diagnostic-block">
            <span className="eyebrow">Upstream response</span>
            <div className="diagnostic-box">
              No response body is stored for gateway activity records.
            </div>
          </div>

          <div className="diagnostic-block">
            <span className="eyebrow">Correlation / trace</span>
            <div className="diagnostic-box diagnostic-box--mono">
              {e.correlationId ? e.correlationId : 'Not provided for this request.'}
            </div>
          </div>

          <div className="callout callout--warning diagnostic-callout">
            <strong>Sensitive payloads stay hidden by default.</strong>
            <p>Request and response bodies are not stored in the analytics request log.</p>
          </div>
        </Card>
      </div>

      <p className="page-note">
        Event metadata is read from the analytics service. Request and response payloads are not
        stored, so they cannot be displayed here.
      </p>
    </div>
  )
}
