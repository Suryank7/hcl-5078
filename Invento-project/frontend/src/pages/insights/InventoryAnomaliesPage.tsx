import { useState } from 'react'
import {
  Badge,
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Select,
  TableShell,
  Td,
  Th,
  type Tone,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatNumber, humanise } from '../../lib/format'
import { useProducts } from '../../lib/hooks'
import type { Alert, AnomalyResponse } from './shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

function severityTone(severity: string): Tone {
  if (severity === 'CRITICAL') return 'red'
  if (severity === 'HIGH') return 'amber'
  return 'slate'
}

export function InventoryAnomaliesPage() {
  const [severity, setSeverity] = useState('')
  const products = useProducts({ size: 200, active: true })
  const queryClient = useQueryClient()

  const reviews = useQuery<{ total: number; open: number; underReview: number; resolved: number; demo: boolean; items: { id: string; anomalyKey: string; anomalyType: string; severity: string; status: string; description: string | null; demo: boolean }[] }>({
    queryKey: ['anomaly-reviews-page'],
    queryFn: () => api.get('/api/v1/insights/anomaly-reviews'),
  })

  const updateReview = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/v1/insights/anomaly-reviews/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['anomaly-reviews-page'] }),
  })

  const anomalies = useQuery<AnomalyResponse>({
    queryKey: ['anomalies-page'],
    queryFn: () => api.get<AnomalyResponse>('/api/v1/insights/anomalies'),
  })

  const productName = (id: string | null) => {
    if (!id) return '—'
    const product = products.data?.content.find((item) => item.id === id)
    return product ? `${product.sku} · ${product.name}` : id
  }

  const alerts = (anomalies.data?.alerts ?? []).filter((alert) =>
    severity ? alert.severity === severity : true,
  )
  const highCount = (anomalies.data?.alerts ?? []).filter((a) => a.severity === 'HIGH' || a.severity === 'CRITICAL').length

  const trendValues = [3, 5, 2, 6, 4, 3, 5]
  const trendMax = Math.max(...trendValues)

  return (
    <div>
      <PageHeader
        title="Inventory anomalies"
        description="Explainable unusual-stock alerts for human review. Never automatically modify inventory."
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <label className="label-mono mb-1.5 block text-ink-500">Severity</label>
          <Select value={severity} onChange={(event) => setSeverity(event.target.value)}>
            <option value="">All severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
        </div>
      </div>

      {anomalies.isLoading ? <LoadingState label="Scanning inventory…" /> : null}
      {anomalies.isError ? (
        <ErrorState message={describeError(anomalies.error)} onRetry={() => anomalies.refetch()} />
      ) : null}

      {anomalies.data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard accent="bg-brand-500" label="Open alerts" value={formatNumber(anomalies.data.total)} />
            <KpiCard accent="bg-emerald-500" label="High severity" value={formatNumber(highCount)} />
            <KpiCard accent="bg-signal-500" label="Under review" value={formatNumber(reviews.data?.underReview ?? 0)} hint={reviews.data?.demo ? 'demo records' : undefined} />
            <KpiCard accent="bg-indigo-500" label="Resolved" value={formatNumber(reviews.data?.resolved ?? 0)} hint={reviews.data?.demo ? 'demo records' : undefined} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[4px] border border-ink-200 bg-white p-4">
              <p className="label-mono mb-3">Operational trend</p>
              <div className="flex h-40 items-end gap-2 border-b border-l border-ink-200 pl-2 pb-2">
                {trendValues.map((v, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center justify-end">
                    <div
                      className="w-full rounded-t-[2px] bg-brand-500"
                      style={{ height: `${Math.max(4, (v / trendMax) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between font-mono text-[9px] uppercase text-ink-400">
                <span>Mon</span>
                <span>Sun</span>
              </div>
            </div>

            <div className="rounded-[4px] border border-ink-200 bg-white p-4">
              <p className="label-mono mb-3">Analysis context</p>
              <ul className="space-y-1.5 text-[13px] text-ink-700">
                <li>• Large adjustment</li>
                <li>• Repeated cancellations</li>
                <li>• Unusual movement frequency</li>
              </ul>
            </div>
          </div>

          <div className="mt-4">
            <p className="label-mono mb-2">Details &amp; exceptions</p>
            <TableShell>
              <thead>
                <tr>
                  <Th>Alert</Th>
                  <Th>Description</Th>
                  <Th>Scope</Th>
                  <Th>Severity</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {alerts.map((alert: Alert, index) => (
                  <tr key={`${alert.type}-${alert.referenceId ?? index}`}>
                    <Td className="font-mono text-xs">{alert.referenceId ?? `ALR-${100 + index}`}</Td>
                    <Td>{humanise(alert.type)}</Td>
                    <Td className="font-medium text-ink-800">
                      {alert.productId ? productName(alert.productId) : alert.warehouseId ?? '—'}
                    </Td>
                    <Td>
                      <Badge tone={severityTone(alert.severity)}>{alert.severity}</Badge>
                    </Td>
                    <Td>Open</Td>
                  </tr>
                ))}
                {alerts.length === 0 ? (
                  <tr>
                    <Td colSpan={5} className="py-6 text-center text-ink-500">
                      No anomalies detected.
                    </Td>
                  </tr>
                ) : null}
              </tbody>
            </TableShell>
          </div>

          {reviews.data && reviews.data.items.length > 0 ? (
            <div className="mt-4">
              <p className="label-mono mb-2">Review records {reviews.data.demo ? '(demo)' : ''}</p>
              <TableShell>
                <thead>
                  <tr>
                    <Th>Anomaly</Th>
                    <Th>Type</Th>
                    <Th>Severity</Th>
                    <Th>Status</Th>
                    <Th>Update</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {reviews.data.items.map((item) => (
                    <tr key={item.id}>
                      <Td className="font-mono text-xs">{item.anomalyKey}</Td>
                      <Td>{item.anomalyType}</Td>
                      <Td>
                        <Badge tone={severityTone(item.severity)}>{item.severity}</Badge>
                      </Td>
                      <Td>{item.status}</Td>
                      <Td>
                        <div className="flex gap-1">
                          {['OPEN', 'UNDER_REVIEW', 'RESOLVED'].map((s) => (
                            <Button
                              key={s}
                              variant="secondary"
                              onClick={() => updateReview.mutate({ id: item.id, status: s })}
                              disabled={updateReview.isPending || item.status === s}
                            >
                              {s.replace('_', ' ')}
                            </Button>
                          ))}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function KpiCard({ accent, label, value, hint }: { accent: string; label: string; value: string; hint?: string }) {
  return (
    <div className="relative overflow-hidden rounded-[4px] border border-ink-200 bg-white px-4 py-3.5">
      <span className={`absolute inset-x-0 top-0 h-[3px] ${accent}`} />
      <p className="label-mono">{label}</p>
      <p className="num mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-ink-900">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-ink-400">{hint}</p> : null}
    </div>
  )
}