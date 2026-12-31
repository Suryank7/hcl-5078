import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { LayoutGrid, LineChart as LineChartIcon, Route as RouteIcon, Server } from 'lucide-react'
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
import { useAuth } from '../../features/auth/AuthContext'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { MetricCard } from '../../components/common/MetricCard'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { StatusPill } from '../../components/common/StatusPill'
import { Select } from '../../components/common/Select'
import { TimeRangeMenu } from '../../components/common/TimeRangeMenu'
import type {
  OrganizationAnalyticsResponse,
  RouteAnalyticsResponse,
  StatusCodeCountResponse,
  SummaryResponse,
  TimeSeriesPointResponse,
} from '../../types/api'
import { formatBucket, formatCount, statusTone } from '../../lib/format'

const RANGE_OPTIONS = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All available time' },
]

interface ResponseGroup {
  label: string
  count: number
  tone: 'success' | 'info' | 'warning' | 'danger'
}

function TrafficChart({ points }: { points: TimeSeriesPointResponse[] }) {
  const chartData = points.map((p) => ({ bucket: p.bucket, count: p.count }))

  return (
    <div
      className="chart-shell overview-activity__chart"
      role="img"
      aria-label="Traffic over time"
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
            stroke="#377AE6"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#377AE6', strokeWidth: 2 }}
            activeDot={{ r: 5, fill: '#377AE6', stroke: '#FFFFFF', strokeWidth: 2 }}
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

function ResponseGroups({ groups }: { groups: ResponseGroup[] }) {
  const total = groups.reduce((sum, g) => sum + g.count, 0)
  if (total <= 0) {
    return <EmptyState title="No response data" message="Analytics data is not available yet." />
  }

  return (
    <div className="response-groups">
      {groups.map((group) => {
        const pct = total > 0 ? (group.count / total) * 100 : 0
        return (
          <div className="response-group" key={group.label}>
            <div className="response-group__head">
              <span className="response-group__label">{group.label}</span>
              <span className="response-group__pct">{pct.toFixed(0)}%</span>
            </div>
            <div
              className="response-group__track"
              role="img"
              aria-label={`${group.label}: ${group.count} responses (${pct.toFixed(1)}%)`}
            >
              <div
                className={`response-group__bar response-group__bar--${group.tone}`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function groupsFromStatusCodes(codes: StatusCodeCountResponse[]): ResponseGroup[] {
  const buckets = { success: 0, info: 0, warning: 0, danger: 0 }
  codes.forEach(({ statusCode, count }) => {
    if (statusCode >= 200 && statusCode < 300) buckets.success += count
    else if (statusCode >= 300 && statusCode < 400) buckets.info += count
    else if (statusCode >= 400 && statusCode < 500) buckets.warning += count
    else if (statusCode >= 500) buckets.danger += count
  })
  return [
    { label: '2xx', count: buckets.success, tone: 'success' },
    { label: '3xx', count: buckets.info, tone: 'info' },
    { label: '4xx', count: buckets.warning, tone: 'warning' },
    { label: '5xx', count: buckets.danger, tone: 'danger' },
  ]
}

export function AnalyticsOverviewPage() {
  const { user } = useAuth()
  const isPlatform = user?.role === 'PLATFORM_ADMIN'

  const [range, setRange] = useState('24h')
  const [anchor, setAnchor] = useState(() => Date.now())
  const [intervalMode, setIntervalMode] = useState('auto')

  const windowRange = useMemo(() => {
    const interval =
      intervalMode === 'auto' ? (range === '24h' ? 'hour' : 'day') : intervalMode
    if (range === 'all') return { from: undefined, to: undefined, interval }
    const hours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30
    return {
      from: new Date(anchor - hours * 60 * 60 * 1000).toISOString(),
      to: new Date(anchor).toISOString(),
      interval,
    }
  }, [range, anchor, intervalMode])

  // --- Tenant queries (only for TENANT_ADMIN) ---
  const tenantSummary = useQuery({
    queryKey: ['analytics', 'summary', windowRange],
    queryFn: async () => {
      const res = await analyticsApi.get<SummaryResponse>('/api/analytics/summary', {
        params: { from: windowRange.from, to: windowRange.to },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  const tenantTimeseries = useQuery({
    queryKey: ['analytics', 'timeseries', windowRange],
    queryFn: async () => {
      const res = await analyticsApi.get<TimeSeriesPointResponse[]>('/api/analytics/timeseries', {
        params: { interval: windowRange.interval, from: windowRange.from, to: windowRange.to },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  const tenantRoutes = useQuery({
    queryKey: ['analytics', 'routes', windowRange],
    queryFn: async () => {
      const res = await analyticsApi.get<RouteAnalyticsResponse[]>('/api/analytics/routes', {
        params: { from: windowRange.from, to: windowRange.to },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  const tenantStatusCodes = useQuery({
    queryKey: ['analytics', 'status-codes', windowRange],
    queryFn: async () => {
      const res = await analyticsApi.get<StatusCodeCountResponse[]>('/api/analytics/status-codes', {
        params: { from: windowRange.from, to: windowRange.to },
      })
      return res.data
    },
    enabled: !isPlatform,
  })

  // --- Platform queries (only for PLATFORM_ADMIN) ---
  const platformOrgs = useQuery({
    queryKey: ['platform', 'analytics', 'organizations', windowRange],
    queryFn: async () => {
      const res = await analyticsApi.get<OrganizationAnalyticsResponse[]>(
        '/api/platform/analytics/organizations',
        { params: { from: windowRange.from, to: windowRange.to } },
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
  const platformSuccessRate =
    platformAgg && platformAgg.totalRequests > 0
      ? (platformAgg.successRequests / platformAgg.totalRequests) * 100
      : 0

  const breadcrumb = <Breadcrumb items={[{ label: 'Workspace' }, { label: 'Analytics' }]} />
  const scopeBadge = isPlatform ? (
    <StatusPill tone="warning" caps className="page-badge page-badge--wide">
      Platform summary (aggregated from organization analytics)
    </StatusPill>
  ) : (
    <StatusPill tone="warning" caps className="page-badge">
      Tenant summary
    </StatusPill>
  )
  const title = 'Analytics'
  const subtitle = 'Explore usage patterns produced by the analytics service.'

  const filterStrip = (
    <div className="analytics-filters">
      <TimeRangeMenu
        label="Time range"
        value={range}
        options={RANGE_OPTIONS}
        onChange={(next) => {
          setRange(next)
          setAnchor(Date.now())
        }}
      />
      <Select
        label="Granularity"
        value={intervalMode}
        onChange={(e) => setIntervalMode(e.target.value)}
        options={[
          { value: 'auto', label: 'Auto interval' },
          { value: 'hour', label: 'Hourly' },
          { value: 'day', label: 'Daily' },
        ]}
      />
      <div className="analytics-filters__note">
        Record-level route, method and response filters are available in{' '}
        <Link to="/analytics/requests">Usage explorer</Link>.
      </div>
    </div>
  )

  if (isPlatform) {
    if (platformOrgs.isLoading) {
      return (
        <div className="page">
          <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
          {filterStrip}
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
          <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
          {filterStrip}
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

    const platformGroups: ResponseGroup[] = [
      { label: '2xx', count: platformAgg?.successRequests ?? 0, tone: 'success' },
      { label: '3xx', count: 0, tone: 'info' },
      { label: '4xx', count: platformAgg?.clientErrorRequests ?? 0, tone: 'warning' },
      { label: '5xx', count: platformAgg?.serverErrorRequests ?? 0, tone: 'danger' },
    ]

    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        {filterStrip}

        <div className="metric-grid">
          <MetricCard
            label="Total requests"
            value={formatCount(platformAgg?.totalRequests ?? 0)}
            icon={<LineChartIcon size={20} />}
            iconTone="purple"
            helper="Recorded requests in range"
          />
          <MetricCard
            label="Error rate"
            value={`${platformErrorRate.toFixed(1)}%`}
            icon={<LayoutGrid size={19} />}
            iconTone="blueDanger"
            helper="Client and server errors"
          />
          <MetricCard
            label="Average latency"
            value={`${platformAvgLatency.toFixed(0)} ms`}
            icon={<Server size={20} />}
            iconTone="teal"
            helper="Mean response duration"
          />
          <MetricCard
            label="Successful requests"
            value={`${platformSuccessRate.toFixed(1)}%`}
            icon={<RouteIcon size={20} />}
            iconTone="blue"
            helper="Share of successful responses"
          />
        </div>

        <div className="grid-analytics">
          <Card
            title="Traffic over time"
            subtitle="Requests per interval · live telemetry"
            className="chart-card"
          >
            <EmptyState
              title="Time-series not available"
              message="Platform organization analytics do not provide time-series data. Historical trend is not available."
            />
          </Card>
          <Card
            title="Response groups"
            subtitle="Aggregated from organization analytics"
            className="chart-card"
          >
            <ResponseGroups groups={platformGroups} />
          </Card>
        </div>

        <p className="page-note">
          Platform metrics are aggregated from organization analytics for the selected time range.
        </p>
      </div>
    )
  }

  if (tenantSummary.isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
        {filterStrip}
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
        {filterStrip}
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

  const s = tenantSummary.data
  const summaryGroups: ResponseGroup[] = [
    { label: '2xx', count: s?.successRequests ?? 0, tone: 'success' },
    { label: '3xx', count: 0, tone: 'info' },
    { label: '4xx', count: s?.clientErrorRequests ?? 0, tone: 'warning' },
    { label: '5xx', count: s?.serverErrorRequests ?? 0, tone: 'danger' },
  ]
  const responseGroups =
    tenantStatusCodes.data && tenantStatusCodes.data.length > 0
      ? groupsFromStatusCodes(tenantStatusCodes.data)
      : summaryGroups

  return (
    <div className="page">
      <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={scopeBadge} />
      {filterStrip}

      <div className="metric-grid">
        <MetricCard
          label="Total requests"
          value={formatCount(s?.totalRequests ?? 0)}
          icon={<LineChartIcon size={20} />}
          iconTone="purple"
          helper="Recorded requests in range"
        />
        <MetricCard
          label="Error rate"
          value={`${(s?.errorRate ?? 0).toFixed(1)}%`}
          icon={<LayoutGrid size={19} />}
          iconTone="blueDanger"
          helper="Client and server errors"
        />
        <MetricCard
          label="Average latency"
          value={`${(s?.averageLatencyMs ?? 0).toFixed(0)} ms`}
          icon={<Server size={20} />}
          iconTone="teal"
          helper="Mean response duration"
        />
        <MetricCard
          label="Successful requests"
          value={`${(s?.successRate ?? 0).toFixed(1)}%`}
          icon={<RouteIcon size={20} />}
          iconTone="blue"
          helper="Share of successful responses"
        />
      </div>

      <div className="grid-analytics">
        <Card
          title="Traffic over time"
          subtitle="Requests per interval · live telemetry"
          className="chart-card"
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
            <TrafficChart points={tenantTimeseries.data} />
          )}
        </Card>

        <Card
          title="Response groups"
          subtitle="Live distribution of responses"
          className="chart-card"
        >
          {tenantStatusCodes.isLoading && !tenantSummary.data ? (
            <LoadingSkeleton rows={4} height={34} />
          ) : (
            <ResponseGroups groups={responseGroups} />
          )}
        </Card>
      </div>

      <div className="grid-two analytics-lists">
        <Card title="Route breakdown">
          {tenantRoutes.isLoading && <LoadingSkeleton rows={3} height={22} />}
          {tenantRoutes.isError && (
            <ErrorAlert
              error={{
                status: 0,
                message: 'Failed to load route analytics.',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}
          {tenantRoutes.data && tenantRoutes.data.length === 0 && (
            <EmptyState title="No route analytics" message="Analytics data is not available yet." compact />
          )}
          {tenantRoutes.data && tenantRoutes.data.length > 0 && (
            <ul className="traffic-list">
              {tenantRoutes.data.map((r) => (
                <li key={r.routeId}>
                  <span className="traffic-list__main">{r.routeId}</span>
                  <span className="traffic-list__meta">
                    {r.totalRequests} requests · Avg latency {r.averageLatencyMs.toFixed(0)} ms
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Status codes">
          {tenantStatusCodes.isLoading && <LoadingSkeleton rows={3} height={22} />}
          {tenantStatusCodes.isError && (
            <ErrorAlert
              error={{
                status: 0,
                message: 'Failed to load status code data.',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}
          {tenantStatusCodes.data && tenantStatusCodes.data.length === 0 && (
            <EmptyState title="No status code data" message="Analytics data is not available yet." compact />
          )}
          {tenantStatusCodes.data && tenantStatusCodes.data.length > 0 && (
            <ul className="traffic-list status-code-list">
              {tenantStatusCodes.data.map((sc) => (
                <li key={sc.statusCode}>
                  <StatusPill tone={statusTone(sc.statusCode)} small>
                    {sc.statusCode}
                  </StatusPill>
                  <span className="traffic-list__meta">{sc.count} requests</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <p className="page-note">
        Metrics are computed by the analytics service for the selected time range. Average latency
        is the mean response duration recorded for matching requests.
      </p>
    </div>
  )
}
