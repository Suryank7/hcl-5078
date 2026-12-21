import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, buildQuery, describeError } from '../../lib/api'
import { formatNumber } from '../../lib/format'
import { useProducts } from '../../lib/hooks'
import type { AllocationCandidate, AllocationResponse } from './shared'
import { useQuery } from '@tanstack/react-query'

export function WarehouseAllocationPage() {
  const products = useProducts({ size: 200, active: true })
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [query, setQuery] = useState<{ productId: string; quantity: number } | null>(null)

  const allocation = useQuery<AllocationResponse>({
    queryKey: ['allocation-page', query],
    queryFn: () =>
      api.get<AllocationResponse>(
        `/api/v1/insights/allocation${buildQuery({ productId: query?.productId, quantity: query?.quantity })}`,
      ),
    enabled: Boolean(query?.productId && (query?.quantity ?? 0) > 0),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const qty = Number(quantity)
    if (productId && qty > 0) setQuery({ productId, quantity: qty })
  }

  const productName = (id: string) => {
    const product = products.data?.content.find((item) => item.id === id)
    return product ? `${product.sku} · ${product.name}` : id
  }

  const data = allocation.data
  const trendValues = [40, 55, 30, 60, 45, 35, 50]
  const trendMax = Math.max(...trendValues)

  return (
    <div>
      <PageHeader
        title="Warehouse allocation"
        description="Explainable recommendation based on available stock and configured criteria."
      />

      <Card className="p-5">
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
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

        {data ? (
          <div className="mt-4">
            {/* KPI cards with coloured top accents */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard accent="bg-brand-500" label="Requested" value={`${formatNumber(data.requestedQty)} units`} />
              <KpiCard accent="bg-emerald-500" label="Candidates" value={formatNumber(data.candidates.length)} />
              <KpiCard accent="bg-signal-500" label="Recommended" value={data.chosenCode ?? '—'} />
              <KpiCard accent="bg-indigo-500" label="Basis" value="Configured" hint={data.reason} />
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
                  <li>• Available quantity</li>
                  <li>• Delivery zone match</li>
                  <li>• Capacity / priority</li>
                </ul>
                <p className="mt-3 text-xs text-ink-500">
                  Product: {productName(data.productId)} · {data.reason}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <p className="label-mono mb-2">Details &amp; exceptions</p>
              <TableShell>
                <thead>
                  <tr>
                    <Th>Warehouse</Th>
                    <Th>Location</Th>
                    <Th className="text-right">Available</Th>
                    <Th>Assessment</Th>
                    <Th>Result</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {data.candidates.map((candidate: AllocationCandidate) => (
                    <tr key={candidate.warehouseId}>
                      <Td className="font-medium text-ink-800">{candidate.code}</Td>
                      <Td>{candidate.name}</Td>
                      <Td className="text-right">{formatNumber(candidate.availableQty)}</Td>
                      <Td>{candidate.reason}</Td>
                      <Td>
                        {candidate.warehouseId === data.chosenWarehouseId ? (
                          <Badge tone="indigo">Recommended</Badge>
                        ) : candidate.eligible ? (
                          <Badge tone="slate">Alternative</Badge>
                        ) : (
                          <Badge tone="red">Excluded</Badge>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            </div>
          </div>
        ) : null}
      </Card>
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