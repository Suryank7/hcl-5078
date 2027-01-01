import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Route as RouteIcon } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { StatusPill } from '../../components/common/StatusPill'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { routesApi } from '../../api/routes.api'
import { analyticsApi } from '../../api/client'
import type {
  ApiKeyResponse,
  RouteAnalyticsResponse,
  RouteResponse,
  RouteVersionResponse,
  TestConnectionResponse,
} from '../../types/api'
import { useAuth } from '../../features/auth/AuthContext'
import { formatDateTime } from '../../lib/format'

type Tab = 'config' | 'traffic' | 'history'

const TAB_LABELS: Record<Tab, string> = {
  config: 'Configuration',
  traffic: 'Traffic',
  history: 'Change history',
}

export function RouteDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user } = useAuth()
  const isTenantAdmin = user?.role === 'TENANT_ADMIN'
  const routeIdNum = id ? Number(id) : NaN

  const routeQuery = useQuery({
    queryKey: ['route', id],
    queryFn: () => routesApi.get(routeIdNum),
    enabled: !Number.isNaN(routeIdNum),
  })

  const versionsQuery = useQuery({
    queryKey: ['route-versions', routeQuery.data?.routeId],
    queryFn: () => routesApi.versions(routeQuery.data!.routeId),
    enabled: !!routeQuery.data?.routeId,
  })

  const trafficQuery = useQuery({
    queryKey: ['route-traffic', routeQuery.data?.routeId],
    queryFn: async () => {
      const res = await analyticsApi.get<RouteAnalyticsResponse[]>('/api/analytics/routes', {
        params: { routeId: routeQuery.data!.routeId },
      })
      return res.data
    },
    enabled: !!routeQuery.data?.routeId && isTenantAdmin,
  })

  const [tab, setTab] = useState<Tab>('config')
  const [testResult, setTestResult] = useState<TestConnectionResponse | null>(null)
  const [testError, setTestError] = useState<string | null>(null)
  const [createdKey, setCreatedKey] = useState<string | null>(null)
  const [newKeyName, setNewKeyName] = useState('')

  const apiKeysQuery = useQuery({
    queryKey: ['api-keys', routeQuery.data?.routeId],
    queryFn: () => routesApi.listApiKeys(routeQuery.data!.routeId),
    enabled: !!routeQuery.data?.apiKeyRequired,
  })

  const createKeyMutation = useMutation({
    mutationFn: (name: string) =>
      routesApi.createApiKey({ name, routeId: routeQuery.data!.routeId }),
    onSuccess: (created) => {
      setCreatedKey(created.apiKey)
      qc.invalidateQueries({ queryKey: ['api-keys', routeQuery.data?.routeId] })
    },
  })

  const revokeKeyMutation = useMutation({
    mutationFn: (keyId: number) => routesApi.revokeApiKey(keyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['api-keys', routeQuery.data?.routeId] }),
  })

  const testConnectionMutation = useMutation({
    mutationFn: () => routesApi.testConnection(routeIdNum),
    onMutate: () => {
      setTestError(null)
      setTestResult(null)
    },
    onSuccess: (result) => setTestResult(result),
    onError: (err: unknown) => {
      const ax = err as { response?: { data?: { message?: string } } } | null
      setTestError(ax?.response?.data?.message ?? 'Test connection failed.')
    },
  })

  const breadcrumb = (
    <Breadcrumb
      items={[
        { label: 'Workspace' },
        { label: 'API Routes', href: '/routes' },
        { label: 'Route details' },
      ]}
    />
  )

  if (routeQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader
          title="Route details"
          subtitle="Review a route definition before changing its configuration."
          breadcrumb={breadcrumb}
        />
        <div className="card">
          <LoadingSkeleton rows={6} height={26} />
        </div>
      </div>
    )
  }

  if (routeQuery.isError || !routeQuery.data) {
    const ax = routeQuery.error as { response?: { status?: number } } | null
    const status = ax?.response?.status
    const message =
      status === 403
        ? 'You do not have permission to view this route.'
        : status === 404
          ? 'Route not found.'
          : 'Route not found or failed to load.'
    return (
      <div className="page">
        <PageHeader
          title="Route details"
          subtitle="Review a route definition before changing its configuration."
          breadcrumb={breadcrumb}
        />
        <ErrorAlert
          error={{
            status: status ?? 404,
            message,
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
        <Button variant="secondary" onClick={() => navigate('/routes')}>
          Back to routes
        </Button>
      </div>
    )
  }

  const r: RouteResponse = routeQuery.data
  const matchingTraffic = trafficQuery.data?.filter(
    (t: RouteAnalyticsResponse) => t.routeId === r.routeId,
  )

  const trafficSummary = !isTenantAdmin
    ? 'Unavailable for role'
    : trafficQuery.isLoading
      ? 'Loading...'
      : trafficQuery.isError
        ? 'Unavailable'
        : matchingTraffic && matchingTraffic.length > 0
          ? 'Connected'
          : 'Not connected'

  return (
    <div className="page">
      <PageHeader
        title="Route details"
        subtitle="Review a route definition before changing its configuration."
        breadcrumb={breadcrumb}
        actions={
          <StatusPill tone="warning" caps className="page-badge">
            Route record
          </StatusPill>
        }
      />

      <section className="identity-card" aria-label="Route identity">
        <span className="identity-card__icon" aria-hidden="true">
          <RouteIcon size={26} />
        </span>
        <div className="identity-card__text">
          <h2 className="identity-card__title">{r.name}</h2>
          <p className="identity-card__meta">
            <span className="mono">{r.routeId}</span>
            <span className="dot-sep"> · </span>
            <span>route key</span>
          </p>
        </div>
        <div className="identity-card__right">
          <StatusPill tone={r.active ? 'success' : 'neutral'} caps>
            {r.active ? 'Active' : 'Inactive'}
          </StatusPill>
          <Button variant="secondary" onClick={() => navigate('/routes')}>
            Back
          </Button>
          <Button
            variant="secondary"
            loading={testConnectionMutation.isPending}
            disabled={testConnectionMutation.isPending}
            onClick={() => testConnectionMutation.mutate()}
          >
            Test connection
          </Button>
          <Button onClick={() => navigate(`/routes/${r.id}/edit`)}>Edit</Button>
        </div>
      </section>

      {testError && (
        <div className="callout callout--danger" role="alert">
          {testError}
        </div>
      )}
      {testResult && (
        <div
          className={`callout ${testResult.reachable ? 'callout--success' : 'callout--warning'}`}
          role="status"
        >
          <strong>{testResult.reachable ? 'Connection succeeded.' : 'Connection failed.'}</strong>{' '}
          {testResult.message} ({testResult.durationMs} ms, {testResult.policyMode} policy)
          {testResult.policyViolations.length > 0 && (
            <div>
              Policy warnings: {testResult.policyViolations.join('; ')}
            </div>
          )}
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Route detail sections">
        {(['config', 'traffic', 'history'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`route-tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`route-panel-${t}`}
            className={`tab ${tab === t ? 'tab--active' : ''}`}
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === 'config' && (
        <div
          className="grid-details"
          role="tabpanel"
          id="route-panel-config"
          aria-labelledby="route-tab-config"
        >
          <Card title="Route configuration">
            <dl className="definition-list">
              <div className="definition-row">
                <dt>Public path</dt>
                <dd className="mono">{r.pathPattern}</dd>
              </div>
              <div className="definition-row">
                <dt>Upstream target</dt>
                <dd className="mono">
                  {`${r.targetBaseUrl.replace(/\/$/, '')}${r.targetPathPrefix}`}
                </dd>
              </div>
              <div className="definition-row">
                <dt>Allowed methods</dt>
                <dd>{r.allowedMethods.join(', ')}</dd>
              </div>
              <div className="definition-row">
                <dt>Requests per minute</dt>
                <dd>{r.requestsPerMinute ?? 'Unlimited'}</dd>
              </div>
            </dl>

            <div className="definition-secondary">
              <dl className="definition-list definition-grid">
                <div className="definition-row">
                  <dt>Response timeout</dt>
                  <dd>{r.responseTimeoutMs} ms</dd>
                </div>
                <div className="definition-row">
                  <dt>Idempotency</dt>
                  <dd>{r.idempotencyEnabled ? 'Enabled' : 'Disabled'}</dd>
                </div>
                <div className="definition-row">
                  <dt>API key required</dt>
                  <dd>{r.apiKeyRequired ? 'Yes' : 'No'}</dd>
                </div>
                <div className="definition-row">
                  <dt>Active</dt>
                  <dd>{r.active ? 'Yes' : 'No'}</dd>
                </div>
                <div className="definition-row">
                  <dt>Configuration version</dt>
                  <dd>v{r.configurationVersion}</dd>
                </div>
                <div className="definition-row">
                  <dt>Created</dt>
                  <dd>{formatDateTime(r.createdAt)}</dd>
                </div>
                <div className="definition-row">
                  <dt>Updated</dt>
                  <dd>{formatDateTime(r.updatedAt)}</dd>
                </div>
              </dl>
            </div>

            {r.headerRules && r.headerRules.length > 0 && (
              <div className="header-rules">
                <h3 className="header-rules__title">Header rules</h3>
                <ul>
                  {r.headerRules.map((hr) => (
                    <li key={hr.id}>
                      {hr.direction} · {hr.action} · {hr.headerName}
                      {hr.headerValue ? ` = ${hr.headerValue}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card title="Configuration summary">
            <div className="summary-stat">
              <div className="summary-stat__label">Route state</div>
              <div className="summary-stat__value">{r.active ? 'Active' : 'Inactive'}</div>
            </div>
            <div className="summary-stat">
              <div className="summary-stat__label">Last updated</div>
              <div className="summary-stat__value">{formatDateTime(r.updatedAt)}</div>
            </div>
            <div className="summary-stat">
              <div className="summary-stat__label">Traffic records</div>
              <div
                className={`summary-stat__value ${
                  trafficSummary === 'Connected' ? '' : 'summary-stat__value--muted'
                }`}
              >
                {trafficSummary}
              </div>
            </div>
            <div className="callout callout--warning summary-callout">
              Configuration history is recorded automatically for this route.
            </div>
          </Card>
        </div>
      )}

      {tab === 'config' && r.apiKeyRequired && (
        <Card title="API keys">
          {createdKey && (
            <div className="callout callout--success" role="status">
              New API key created. Copy it now; it will not be shown again:{' '}
              <span className="mono">{createdKey}</span>
            </div>
          )}
          <div className="before-saving-actions">
            <Input
              label="New API key name"
              name="apiKeyName"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Partner integration"
            />
            <Button
              variant="secondary"
              loading={createKeyMutation.isPending}
              disabled={createKeyMutation.isPending || !newKeyName.trim()}
              onClick={() => {
                createKeyMutation.mutate(newKeyName.trim(), {
                  onSuccess: () => setNewKeyName(''),
                })
              }}
            >
              Create API key
            </Button>
          </div>
          {apiKeysQuery.isLoading && <LoadingSkeleton rows={2} height={22} />}
          {apiKeysQuery.data && apiKeysQuery.data.length === 0 && (
            <EmptyState title="No API keys" message="Create an API key for callers of this route." />
          )}
          {apiKeysQuery.data && apiKeysQuery.data.length > 0 && (
            <ul className="version-list">
              {apiKeysQuery.data.map((k: ApiKeyResponse) => (
                <li key={k.id}>
                  <span className="version-list__badge">{k.keyPrefix}…</span>
                  <span>{k.name}</span>
                  <span className="dot-sep">·</span>
                  <span className="traffic-list__meta">{k.revokedAt ? 'Revoked' : 'Active'}</span>
                  <span className="dot-sep">·</span>
                  <span className="traffic-list__meta">
                    Last used: {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
                  </span>
                  {!k.revokedAt && (
                    <Button
                      variant="ghost"
                      className="btn-sm"
                      disabled={revokeKeyMutation.isPending}
                      onClick={() => revokeKeyMutation.mutate(k.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'traffic' && (
        <div role="tabpanel" id="route-panel-traffic" aria-labelledby="route-tab-traffic">
          <Card title="Traffic">
            {!isTenantAdmin && (
              <EmptyState
                title="Traffic unavailable"
                message="Route-level analytics are not available for your role."
              />
            )}
            {isTenantAdmin && trafficQuery.isLoading && <LoadingSkeleton rows={3} height={22} />}
            {isTenantAdmin && trafficQuery.isError && (
              <ErrorAlert
                error={{
                  status: 0,
                  message: 'Traffic data is unavailable.',
                  errors: null,
                  timestamp: new Date().toISOString(),
                }}
              />
            )}
            {isTenantAdmin && trafficQuery.data && matchingTraffic?.length === 0 && (
              <EmptyState title="No traffic data" message="No analytics recorded for this route yet." />
            )}
            {isTenantAdmin && matchingTraffic && matchingTraffic.length > 0 && (
              <ul className="traffic-list">
                {matchingTraffic.map((t) => (
                  <li key={t.routeId}>
                    <span className="traffic-list__main">Total requests: {t.totalRequests}</span>
                    <span className="traffic-list__meta">
                      Avg latency: {t.averageLatencyMs.toFixed(0)} ms
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'history' && (
        <div role="tabpanel" id="route-panel-history" aria-labelledby="route-tab-history">
          <Card title="Change history">
            {versionsQuery.isLoading && <LoadingSkeleton rows={3} height={22} />}
            {versionsQuery.isError && (
              <ErrorAlert
                error={{
                  status: 0,
                  message: 'Failed to load version history.',
                  errors: null,
                  timestamp: new Date().toISOString(),
                }}
              />
            )}
            {versionsQuery.data && versionsQuery.data.length === 0 && (
              <EmptyState title="No version history" message="No versions recorded." />
            )}
            {versionsQuery.data && versionsQuery.data.length > 0 && (
              <ul className="version-list">
                {versionsQuery.data.map((v: RouteVersionResponse) => (
                  <li key={v.id}>
                    <span className="version-list__badge">v{v.versionNumber}</span>
                    <span>{v.changeType}</span>
                    <span className="dot-sep">·</span>
                    <span className="traffic-list__meta">{formatDateTime(v.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <p className="page-note">
        Route configuration and version history are loaded from the API management service.
      </p>
    </div>
  )
}
