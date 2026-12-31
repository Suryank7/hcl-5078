import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, LayoutGrid, Route as RouteIcon, Server } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { analyticsApi } from '../../api/client'
import { routesApi } from '../../api/routes.api'
import { useAuth } from '../../features/auth/AuthContext'
import { SERVICES, useServiceHealth } from '../../features/services/health'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { MetricCard } from '../../components/common/MetricCard'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { StatusPill } from '../../components/common/StatusPill'
import type {
  OrganizationAnalyticsResponse,
  SummaryResponse,
  TimeSeriesPointResponse,
} from '../../types/api'
import { formatBucket, formatCount, isoFromNow } from '../../lib/format'

function PlatformComponentsList() {
  return (
    <ul className="platform-components">
      {SERVICES.map((service) => (
        <PlatformComponentRow key={service.key} service={service} />
      ))}
    </ul>
  )
}

function PlatformComponentRow({ service }: { service: (typeof SERVICES)[number] }) {
  const { data, isLoading, isError } = useServiceHealth(service)

  const status = isLoading
    ? 'checking'
    : isError
      ? 'unavailable'
      : data
        ? 'reachable'
        : 'not-checked'

  const tone = status === 'reachable' ? 'success' : status === 'unavailable' ? 'danger' : 'warning'
  const label =
    status === 'checking'
      ? 'Checking'
      : status === 'reachable'
        ? 'Reachable'
        : status === 'unavailable'
          ? 'Unavailable'
          : 'Not checked'

  return (
    <li className="platform-component">
      <span className="platform-component__icon" aria-hidden="true">
        <Server size={19} />
      </span>
      <div className="platform-component__text">
        <div className="platform-component__name">{service.name}</div>
        <div className="platform-component__meta">Configured port {service.port}</div>
      </div>
      <StatusPill tone={tone} small caps>
        {label}
      </StatusPill>
    </li>
  )
}

function ActivityChart({ points }: { points: TimeSeriesPointResponse[] }) {
  const chartData = points.map((p) => ({ bucket: p.bucket, count: p.count }))

  return (
    <div
      className="chart-shell overview-activity__chart"
      role="img"
      aria-label="Request activity over time"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke="#E8ECF3" strokeDasharray="0" />
          <XAxis
            dataKey="bucket"
            tickFormatter={formatBucket}
            tick={{ fontSize: 11, fill: '#77839A' }}
            axisLine={false}
            tickLine={false}
            minTickGap={42}
            dy={10}
          />
          <YAxis hide />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: '1px solid #E3E8F1',
              boxShadow: '0 8px 24px rgba(24, 36, 59, 0.12)',
              fontSize: 12,
            }}
            labelFormatter={(value) => formatBucket(String(value))}
            formatter={(value) => [`${Number(value).toLocaleString()} requests`, 'Requests']}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke="#6558E8"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#6558E8', strokeWidth: 2 }}
            activeDot={{ r: 5, fill: '#6558E8', stroke: '#FFFFFF', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="chart-alt sr-only">
        Time series: {points.map((p) => `${formatBucket(p.bucket)}: ${p.count}`).join(', ')}
      </p>
    </div>
  )
}

export function OverviewPage() {
  const { user } = useAuth()
  const isPlatform = user?.role === 'PLATFORM_ADMIN'

  const [windowStart] = useState(() => isoFromNow(24))
  const [windowEnd] = useState(() => new Date().toISOString())

  const routesQuery = useQuery({
    queryKey: ['routes', 'overview'],
    queryFn: routesApi.list,
    enabled: !isPlatform,
  })

  const tenantSummary = useQuery({
    queryKey: ['analytics', 'summary', { windowStart, windowEnd }],
    queryFn: async () => {
      const res = await analyticsApi.get<SummaryResponse>('/api/analytics/summary', {
        params: { from: windowStart, to: windowEnd },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  const tenantTimeseries = useQuery({
    queryKey: ['analytics', 'timeseries', { windowStart, windowEnd, interval: 'hour' }],
    queryFn: async () => {
      const res = await analyticsApi.get<TimeSeriesPointResponse[]>('/api/analytics/timeseries', {
        params: { interval: 'hour', from: windowStart, to: windowEnd },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  const platformOrgs = useQuery({
    queryKey: ['platform', 'analytics', 'organizations', { windowStart, windowEnd }],
    queryFn: async () => {
      const res = await analyticsApi.get<OrganizationAnalyticsResponse[]>(
        '/api/platform/analytics/organizations',
        { params: { from: windowStart, to: windowEnd } },
      )
      return res.data
    },
    enabled: isPlatform,
  })

  const platformAgg = useMemo(() => {
    if (!platformOrgs.data) return null
    return platformOrgs.data.reduce(
      (acc, o) => {
        acc.totalRequests += o.totalRequests
        acc.successRequests += o.successRequests
        acc.clientErrorRequests += o.clientErrorRequests
        acc.serverErrorRequests += o.serverErrorRequests
        acc.rateLimitedRequests += o.rateLimitedRequests
        acc.latencySum += o.averageLatencyMs * o.totalRequests
        acc.count += o.totalRequests
        return acc
      },
      {
        totalRequests: 0,
        successRequests: 0,
        clientErrorRequests: 0,
        serverErrorRequests: 0,
        rateLimitedRequests: 0,
        latencySum: 0,
        count: 0,
      },
    )
  }, [platformOrgs.data])

  const platformAvgLatency =
    platformAgg && platformAgg.count > 0 ? platformAgg.latencySum / platformAgg.count : 0
  const platformErrorRate =
    platformAgg && platformAgg.totalRequests > 0
      ? ((platformAgg.clientErrorRequests + platformAgg.serverErrorRequests) /
          platformAgg.totalRequests) *
        100
      : 0

  const breadcrumb = <Breadcrumb items={[{ label: 'Workspace' }, { label: 'Overview' }]} />

  const scopeBadge = isPlatform ? (
    <StatusPill tone="warning" caps className="page-badge page-badge--wide">
      Platform summary (aggregated from organization analytics)
    </StatusPill>
  ) : (
    <StatusPill tone="warning" caps className="page-badge">
      Tenant summary
    </StatusPill>
  )

  const title = 'Overview'
  const subtitle = 'A single view of the gateway, API management and analytics workspaces.'

  if (isPlatform) {
    if (platformOrgs.isLoading) {
      return (
        <div className="page">
          <PageHeader
            title={title}
            subtitle={subtitle}
            breadcrumb={breadcrumb}
            actions={scopeBadge}
          />
          <div className="metric-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="metric-card" key={i}>
                <LoadingSkeleton rows={3} height={18} />
              </div>
            ))}
          </div>
          <LoadingSkeleton rows={5} height={42} />
        </div>
      )
    }

    if (platformOrgs.isError) {
      return (
        <div className="page">
          <PageHeader
            title={title}
            subtitle={subtitle}
            breadcrumb={breadcrumb}
            actions={scopeBadge}
          />
          <ErrorAlert
            error={{
              status: 0,
              message: 'Failed to load platform analytics.',
              errors: null,
              timestamp: new Date().toISOString(),
            }}
          />
        </div>
      )
    }

    return (
      <div className="page page-overview">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />

        <div className="metric-grid">
          <MetricCard
            label="Managed routes"
            value="—"
            icon={<RouteIcon size={20} />}
            iconTone="purple"
            helper="Tenant route registry"
          />
          <MetricCard
            label="Requests processed"
            value={formatCount(platformAgg?.totalRequests ?? 0)}
            icon={<Activity size={20} />}
            iconTone="blue"
            helper="Total requests · current telemetry window"
          />
          <MetricCard
            label="Error share"
            value={`${platformErrorRate.toFixed(1)}%`}
            icon={<LayoutGrid size={19} />}
            iconTone="blueDanger"
            helper="Client and server error share"
          />
          <MetricCard
            label="Average latency"
            value={`${platformAvgLatency.toFixed(0)} ms`}
            icon={<Server size={20} />}
            iconTone="teal"
            helper="Mean response duration"
          />
        </div>

        <div className="grid-overview">
          <Card
            title="Request activity"
            subtitle="Hourly request trend · live telemetry"
            className="overview-activity"
            actions={
              <StatusPill tone="info" caps small>
                Last 24 hours
              </StatusPill>
            }
          >
            <EmptyState
              title="Time-series not available"
              message="Platform organization analytics do not provide time-series data. Historical trend is not available."
            />
          </Card>

          <Card
            title="Platform components"
            subtitle="Configured ports and live health"
            className="overview-components"
          >
            <PlatformComponentsList />
          </Card>
        </div>

        <p className="page-note">
          Metrics are aggregated from platform organization analytics. Component status is checked
          live from each module&apos;s configured health endpoint.
        </p>
      </div>
    )
  }

  if (tenantSummary.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        <div className="metric-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div className="metric-card" key={i}>
              <LoadingSkeleton rows={3} height={18} />
            </div>
          ))}
        </div>
        <LoadingSkeleton rows={5} height={42} />
      </div>
    )
  }

  if (tenantSummary.isError) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        <ErrorAlert
          error={{
            status: 0,
            message: 'Failed to load analytics.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  const summary = tenantSummary.data
  const routeCount = routesQuery.data?.length
  const activeRoutes = routesQuery.data?.filter((r) => r.active).length ?? 0
  const inactiveRoutes = routesQuery.data?.filter((r) => !r.active).length ?? 0

  return (
    <div className="page page-overview">
      <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />

      <div className="metric-grid">
        <MetricCard
          label="Managed routes"
          value={routeCount === undefined ? '—' : formatCount(routeCount)}
          icon={<RouteIcon size={20} />}
          iconTone="purple"
          helper={
            routesQuery.isError
              ? 'Route registry unavailable'
              : routeCount === undefined
                ? 'Loading route registry'
                : `${activeRoutes} active · ${inactiveRoutes} inactive`
          }
        />
        <MetricCard
          label="Requests processed"
          value={formatCount(summary?.totalRequests ?? 0)}
          icon={<Activity size={20} />}
          iconTone="blue"
          helper="Total requests · current telemetry window"
        />
        <MetricCard
          label="Error share"
          value={`${(summary?.errorRate ?? 0).toFixed(1)}%`}
          icon={<LayoutGrid size={19} />}
          iconTone="blueDanger"
          helper="Client and server error share"
        />
        <MetricCard
          label="Average latency"
          value={`${(summary?.averageLatencyMs ?? 0).toFixed(0)} ms`}
          icon={<Server size={20} />}
          iconTone="teal"
          helper="Mean response duration"
        />
      </div>

      <div className="grid-overview">
        <Card
          title="Request activity"
          subtitle="Hourly request trend · live telemetry"
          className="overview-activity"
          actions={
            <StatusPill tone="info" caps small>
              Last 24 hours
            </StatusPill>
          }
        >
          {tenantTimeseries.isLoading && <LoadingSkeleton rows={4} height={44} />}
          {tenantTimeseries.isError && (
            <ErrorAlert
              error={{
                status: 0,
                message: 'Failed to load time-series.',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}
          {tenantTimeseries.data && tenantTimeseries.data.length === 0 && (
            <EmptyState title="No analytics data" message="Analytics data is not available yet." />
          )}
          {tenantTimeseries.data && tenantTimeseries.data.length > 0 && (
            <ActivityChart points={tenantTimeseries.data} />
          )}
        </Card>

        <Card
          title="Platform components"
          subtitle="Configured ports and live health"
          className="overview-components"
        >
          <PlatformComponentsList />
        </Card>
      </div>

      <p className="page-note">
        Values and charts are populated from the analytics service; route counts come from the
        management service and component status from live health checks.
      </p>
    </div>
  )
}
