import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Server } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { StatusPill } from '../../components/common/StatusPill'
import { Button } from '../../components/common/Button'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { SERVICES, useServiceHealth, type ServiceConfig } from '../../features/services/health'
import { formatDateTime } from '../../lib/format'

const SERVICE_META: Record<string, { slug: string; description: string }> = {
  gateway: {
    slug: 'smart-gateway-service',
    description: 'Gateway / edge entry point for tenant API traffic.',
  },
  management: {
    slug: 'api-management-service',
    description: 'Management service module for routes, tenants and administration.',
  },
  analytics: {
    slug: 'analytics-service',
    description: 'Analytics service module for request logs and usage summaries.',
  },
}

function ServiceCard({ service }: { service: ServiceConfig }) {
  const { data, isLoading, isError, error, refetch, dataUpdatedAt } = useServiceHealth(service)
  const meta = SERVICE_META[service.key] ?? { slug: `${service.key}-service`, description: '' }

  const status = isLoading
    ? 'checking'
    : isError
      ? 'unavailable'
      : data
        ? 'reachable'
        : 'not-checked'

  const tone =
    status === 'reachable'
      ? 'success'
      : status === 'unavailable'
        ? 'danger'
        : status === 'checking'
          ? 'neutral'
          : 'warning'

  const label =
    status === 'checking'
      ? 'Checking'
      : status === 'reachable'
        ? 'Reachable'
        : status === 'unavailable'
          ? 'Unavailable'
          : 'Not checked'

  const lastChecked = data?.timestamp
    ? formatDateTime(data.timestamp)
    : dataUpdatedAt
      ? formatDateTime(new Date(dataUpdatedAt).toISOString())
      : '—'

  return (
    <article className="service-card">
      <div className="service-card__body">
        <div className="service-card__main">
          <span className="service-card__icon" aria-hidden="true">
            <Server size={30} />
          </span>

          <div className="service-card__text">
            <h2 className="service-card__title">
              <span>{service.name}</span> Service
            </h2>
            <div className="service-card__slug">{meta.slug}</div>
            <p className="service-card__desc">{meta.description}</p>
          </div>

          <div className="service-card__port">
            <span className="eyebrow">Configured port</span>
            <span className="service-card__port-number">{service.port}</span>
            <span className="service-card__port-note">Health endpoint {service.path}</span>
          </div>

          <div className="service-card__status">
            <StatusPill tone={tone} caps>
              {label}
            </StatusPill>
            <Button
              variant="ghost"
              className="btn-sm service-card__refresh"
              onClick={() => refetch()}
              disabled={isLoading}
              aria-label={`Refresh ${service.name} health`}
            >
              <RefreshCw size={14} aria-hidden="true" className={isLoading ? 'spin' : undefined} />
              Refresh
            </Button>
          </div>
        </div>

        <div className="service-card__details">
          {isLoading && <LoadingSkeleton rows={1} height={18} />}
          {isError && (
            <ErrorAlert
              error={{
                status: 0,
                message: (error as Error)?.message ?? 'Health check failed',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}
          {data && (
            <dl className="health-details">
              <div>
                <dt>Service</dt>
                <dd>{data.serviceName || service.name}</dd>
              </div>
              <div>
                <dt>App status</dt>
                <dd>{data.appStatus ?? 'Not reported'}</dd>
              </div>
              <div>
                <dt>Database</dt>
                <dd>{data.dbStatus ?? 'Not reported'}</dd>
              </div>
              <div>
                <dt>Last checked</dt>
                <dd>{lastChecked}</dd>
              </div>
            </dl>
          )}
          {!data && !isLoading && !isError && (
            <p className="health-lastchecked">Last checked: {lastChecked}</p>
          )}
        </div>
      </div>
    </article>
  )
}

export function ServicesPage() {
  const qc = useQueryClient()

  return (
    <div className="page">
      <PageHeader
        title="Services"
        subtitle="Inspect the three configured Spring Boot service modules."
        breadcrumb={
          <Breadcrumb items={[{ label: 'Workspace' }, { label: 'Services' }]} />
        }
        actions={
          <>
            <Button
              variant="secondary"
              className="btn-sm"
              onClick={() =>
                SERVICES.forEach((s) => qc.invalidateQueries({ queryKey: ['health', s.key] }))
              }
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh all
            </Button>
            <StatusPill tone="success" caps className="page-badge page-badge--teal">
              Source-configured
            </StatusPill>
          </>
        }
      />

      <div className="services-stack">
        {SERVICES.map((s) => (
          <ServiceCard key={s.key} service={s} />
        ))}
      </div>

      <div className="callout callout--warning services-callout">
        Service health is queried live from each module&apos;s {`/health`} endpoint. Configured ports
        and module names come from the frontend service registry.
      </div>
    </div>
  )
}
