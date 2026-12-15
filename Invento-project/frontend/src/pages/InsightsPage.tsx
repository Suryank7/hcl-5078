import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  TableShell,
  Td,
  Th,
  type Tone,
} from '../components/ui'
import { api, buildQuery, describeError } from '../lib/api'
import { formatNumber, humanise } from '../lib/format'
import { useProducts } from '../lib/hooks'

interface ForecastItem {
  productId: string
  issuedInLookback: number
  avgDailyDemand: number
  forecastQty: number
  availableQty: number
  suggestedReorderQty: number
  trendPct: number | null
}

interface ForecastResponse {
  days: number
  lookbackDays: number
  method: string
  generatedAt: string
  items: ForecastItem[]
}

interface Alert {
  severity: string
  type: string
  productId: string | null
  warehouseId: string | null
  referenceId: string | null
  message: string
  detectedAt: string
}

interface AnomalyResponse {
  generatedAt: string
  total: number
  alerts: Alert[]
}

interface AllocationCandidate {
  rank: number
  warehouseId: string
  code: string
  name: string
  availableQty: number
  eligible: boolean
  reason: string
}

interface AllocationResponse {
  productId: string
  requestedQty: number
  chosenWarehouseId: string | null
  chosenCode: string | null
  reason: string
  candidates: AllocationCandidate[]
}

function severityTone(severity: string): Tone {
  if (severity === 'CRITICAL') return 'red'
  if (severity === 'HIGH') return 'amber'
  return 'slate'
}

export function InsightsPage() {
  const forecast = useQuery({
    queryKey: ['insights-forecast'],
    queryFn: () => api.get<ForecastResponse>('/api/v1/insights/forecast?days=7&lookbackDays=30'),
  })
  const anomalies = useQuery({
    queryKey: ['insights-anomalies'],
    queryFn: () => api.get<AnomalyResponse>('/api/v1/insights/anomalies'),
  })
  const products = useProducts({ size: 100, active: true })

  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [allocationQuery, setAllocationQuery] = useState<{ productId: string; quantity: number } | null>(null)

  const allocation = useQuery({
    queryKey: ['insights-allocation', allocationQuery],
    queryFn: () =>
      api.get<AllocationResponse>(
        `/api/v1/insights/allocation${buildQuery({
          productId: allocationQuery?.productId,
          quantity: allocationQuery?.quantity,
        })}`,
      ),
    enabled: Boolean(allocationQuery?.productId && allocationQuery.quantity > 0),
  })

  const productName = (id: string) => {
    const product = products.data?.content.find((item) => item.id === id)
    return product ? `${product.sku} · ${product.name}` : id
  }

  const forecastItems = forecast.data?.items ?? []
  const totalSuggested = forecastItems.reduce((sum, item) => sum + item.suggestedReorderQty, 0)

  return (
    <div>
      <PageHeader
        title="Insights"
        description="Rule-based demand forecast, warehouse allocation and inventory anomaly alerts."
      />

      <div className="grid gap-4">
        <section className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Demand forecast (next 7 days)</h2>
          {forecast.isLoading ? (
            <LoadingState label="Calculating forecast…" />
          ) : forecast.isError ? (
            <ErrorState message={describeError(forecast.error)} onRetry={() => forecast.refetch()} />
          ) : (
            <>
              <TableShell>
                <thead>
                  <tr>
                    <Th>Product</Th>
                    <Th className="text-right">Issued (30d)</Th>
                    <Th className="text-right">Avg / day</Th>
                    <Th className="text-right">Forecast (7d)</Th>
                    <Th className="text-right">Available</Th>
                    <Th className="text-right">Suggested reorder</Th>
                    <Th className="text-right">Trend (7d vs prior)</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {forecastItems.map((item) => (
                    <tr key={item.productId}>
                      <Td className="font-medium text-ink-800">{productName(item.productId)}</Td>
                      <Td className="text-right">{formatNumber(item.issuedInLookback)}</Td>
                      <Td className="text-right">{item.avgDailyDemand}</Td>
                      <Td className="text-right">{formatNumber(item.forecastQty)}</Td>
                      <Td className="text-right">{formatNumber(item.availableQty)}</Td>
                      <Td className="text-right">{formatNumber(item.suggestedReorderQty)}</Td>
                      <Td className="text-right">
                        {item.trendPct === null ? '—' : `${item.trendPct > 0 ? '+' : ''}${item.trendPct}%`}
                      </Td>
                    </tr>
                  ))}
                  {forecastItems.length === 0 ? (
                    <tr>
                      <Td colSpan={7} className="py-6 text-center text-ink-500">
                        No issued stock in the last 30 days, so there is no forecast yet.
                      </Td>
                    </tr>
                  ) : null}
                </tbody>
              </TableShell>
              <p className="mt-2 text-xs text-ink-500">
                {forecast.data?.method}. Suggested reorder = forecast − available. Total suggested reorder:{' '}
                {formatNumber(totalSuggested)} units.
              </p>
            </>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Warehouse allocation</h2>
          <Card className="p-5">
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                const qty = Number(quantity)
                if (productId && qty > 0) {
                  setAllocationQuery({ productId, quantity: qty })
                }
              }}
            >
              <div className="min-w-56 flex-1">
                <Field label="Product" htmlFor="allocation-product">
                  <Select
                    id="allocation-product"
                    value={productId}
                    onChange={(event) => setProductId(event.target.value)}
                  >
                    <option value="">Choose a product</option>
                    {(products.data?.content ?? []).map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.sku} · {product.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="w-32">
                <Field label="Quantity" htmlFor="allocation-quantity">
                  <Input
                    id="allocation-quantity"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                  />
                </Field>
              </div>
              <Button type="submit" disabled={!productId || Number(quantity) <= 0 || allocation.isFetching}>
                {allocation.isFetching ? 'Checking…' : 'Find warehouse'}
              </Button>
            </form>

            {allocation.isError ? (
              <div className="mt-4">
                <ErrorState message={describeError(allocation.error)} onRetry={() => allocation.refetch()} />
              </div>
            ) : null}

            {allocation.data ? (
              <div className="mt-4">
                <p className="mb-2 text-[13px] text-ink-700">
                  <span className="label-mono mr-2 text-ink-500">Result</span>
                  {allocation.data.chosenWarehouseId
                    ? `Chosen warehouse: ${allocation.data.chosenCode} (${allocation.data.chosenWarehouseId})`
                    : 'No warehouse can fulfil this quantity'}
                  <span className="block text-xs text-ink-500">{allocation.data.reason}</span>
                </p>
                <TableShell>
                  <thead>
                    <tr>
                      <Th>Rank</Th>
                      <Th>Warehouse</Th>
                      <Th className="text-right">Available</Th>
                      <Th>Eligible</Th>
                      <Th>Reason</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {allocation.data.candidates.map((candidate) => (
                      <tr key={candidate.warehouseId}>
                        <Td>{candidate.rank}</Td>
                        <Td className="font-medium text-ink-800">
                          {candidate.code} · {candidate.name}
                        </Td>
                        <Td className="text-right">{formatNumber(candidate.availableQty)}</Td>
                        <Td>
                          <Badge tone={candidate.eligible ? 'green' : 'slate'}>
                            {candidate.eligible ? 'Yes' : 'No'}
                          </Badge>
                        </Td>
                        <Td className="whitespace-normal text-ink-500">{candidate.reason}</Td>
                      </tr>
                    ))}
                  </tbody>
                </TableShell>
              </div>
            ) : null}
          </Card>
        </section>

        <section className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Inventory anomalies</h2>
          {anomalies.isLoading ? (
            <LoadingState label="Scanning inventory…" />
          ) : anomalies.isError ? (
            <ErrorState message={describeError(anomalies.error)} onRetry={() => anomalies.refetch()} />
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>Severity</Th>
                  <Th>Type</Th>
                  <Th>Product</Th>
                  <Th>Detail</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(anomalies.data?.alerts ?? []).map((alert, index) => (
                  <tr key={`${alert.type}-${alert.referenceId ?? index}`}>
                    <Td>
                      <Badge tone={severityTone(alert.severity)}>{alert.severity}</Badge>
                    </Td>
                    <Td>{humanise(alert.type)}</Td>
                    <Td>{alert.productId ? productName(alert.productId) : '—'}</Td>
                    <Td className="whitespace-normal text-ink-600">{alert.message}</Td>
                  </tr>
                ))}
                {(anomalies.data?.alerts ?? []).length === 0 ? (
                  <tr>
                    <Td colSpan={4} className="py-6 text-center text-ink-500">
                      No anomalies detected.
                    </Td>
                  </tr>
                ) : null}
              </tbody>
            </TableShell>
          )}
        </section>
      </div>
    </div>
  )
}
