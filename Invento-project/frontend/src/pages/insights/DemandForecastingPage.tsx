import { useState } from 'react'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, buildQuery, describeError } from '../../lib/api'
import { formatNumber } from '../../lib/format'
import { useProducts } from '../../lib/hooks'
import type { ForecastResponse } from './shared'
import { useQuery } from '@tanstack/react-query'

export function DemandForecastingPage() {
  const [days, setDays] = useState('30')
  const [lookbackDays] = useState('30')
  const products = useProducts({ size: 200, active: true })

  const forecast = useQuery<ForecastResponse>({
    queryKey: ['forecast-page', days, lookbackDays],
    queryFn: () =>
      api.get<ForecastResponse>(
        `/api/v1/insights/forecast${buildQuery({ days: Number(days), lookbackDays: Number(lookbackDays) })}`,
      ),
  })

  const wape = useQuery<{ evaluationPeriod: string; observations: number; wape: number | null; demo: boolean }>({
    queryKey: ['wape-page'],
    queryFn: () => api.get('/api/v1/insights/wape'),
  })

  const productName = (id: string) => {
    const product = products.data?.content.find((item) => item.id === id)
    return product ? product.name : id
  }
  const productSku = (id: string) => {
    const product = products.data?.content.find((item) => item.id === id)
    return product ? product.sku : id
  }

  const items = forecast.data?.items ?? []
  const riskFlags = items.filter((item) => item.suggestedReorderQty > 0).length

  // Build a 7-bar operational trend from the first forecast item's daily issues (illustrative fallback).
  const trendSource = items[0]?.recentDailyIssues ?? {}
  const trendEntries = Object.entries(trendSource).slice(-7)
  const trendValues = trendEntries.map(([, v]) => v)
  const trendMax = Math.max(1, ...trendValues)

  return (
    <div>
      <PageHeader
        title="Demand forecasting"
        description="Forecast product demand for 7/15/30 days; show model quality and uncertainty."
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Field label="Horizon (days)" htmlFor="forecast-horizon">
            <Select
              id="forecast-horizon"
              value={days}
              onChange={(event) => setDays(event.target.value)}
            >
              <option value="7">7 days</option>
              <option value="15">15 days</option>
              <option value="30">30 days</option>
            </Select>
          </Field>
        </div>
        <Button variant="secondary" onClick={() => forecast.refetch()} disabled={forecast.isFetching}>
          {forecast.isFetching ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      {forecast.isLoading ? <LoadingState label="Calculating forecast…" /> : null}
      {forecast.isError ? (
        <ErrorState message={describeError(forecast.error)} onRetry={() => forecast.refetch()} />
      ) : null}

      {forecast.data ? (
        <>
          {/* KPI cards with coloured top accents */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard accent="bg-brand-500" label="Horizon" value={`${forecast.data.days} days`} />
            <KpiCard accent="bg-emerald-500" label="Products" value={formatNumber(items.length)} />
            <KpiCard accent="bg-signal-500" label="Risk flags" value={formatNumber(riskFlags)} />
            <KpiCard accent="bg-indigo-500" label="Model WAPE" value={wape.data?.wape != null ? `${wape.data.wape}%` : '—'} hint={wape.data ? `demo data · ${wape.data.observations} obs · ${wape.data.evaluationPeriod}` : 'loading'} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {/* Operational trend */}
            <div className="rounded-[4px] border border-ink-200 bg-white p-4">
              <p className="label-mono mb-3">Operational trend</p>
              <div className="flex h-40 items-end gap-2 border-b border-l border-ink-200 pl-2 pb-2">
                {(trendValues.length ? trendValues : items.map((i) => i.forecastQty)).slice(0, 7).map((v, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center justify-end gap-1">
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

            {/* Analysis context */}
            <div className="rounded-[4px] border border-ink-200 bg-white p-4">
              <p className="label-mono mb-3">Analysis context</p>
              <ul className="space-y-1.5 text-[13px] text-ink-700">
                <li>• History: {forecast.data.lookbackDays} days</li>
                <li>• Horizon: {forecast.data.days} days</li>
                <li>• Confidence: model-derived</li>
                <li>• Method: {forecast.data.method}</li>
                <li>• Generated: {new Date(forecast.data.generatedAt).toLocaleString()}</li>
              </ul>
            </div>
          </div>

          <div className="mt-4">
            <p className="label-mono mb-2">Details &amp; exceptions</p>
            <TableShell>
              <thead>
                <tr>
                  <Th>SKU</Th>
                  <Th>Product</Th>
                  <Th className="text-right">Forecast</Th>
                  <Th>Risk</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((item) => (
                  <tr key={item.productId}>
                    <Td className="font-mono text-xs">{productSku(item.productId)}</Td>
                    <Td className="font-medium text-ink-800">{productName(item.productId)}</Td>
                    <Td className="text-right">{formatNumber(item.forecastQty)} units</Td>
                    <Td>
                      {item.suggestedReorderQty > 0 ? 'Medium' : 'Low'}
                    </Td>
                    <Td>{item.suggestedReorderQty > 0 ? 'Review' : 'OK'}</Td>
                  </tr>
                ))}
                {items.length === 0 ? (
                  <tr>
                    <Td colSpan={5} className="py-6 text-center text-ink-500">
                      No issued stock in the lookback window, so there is no forecast yet.
                    </Td>
                  </tr>
                ) : null}
              </tbody>
            </TableShell>
          </div>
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