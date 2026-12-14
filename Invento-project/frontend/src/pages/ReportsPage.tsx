import { Card, ErrorState, LoadingState, PageHeader, TableShell, Td, Th } from '../components/ui'
import { describeError } from '../lib/api'
import { formatCurrency, formatNumber, humanise } from '../lib/format'
import { useInventory, useOrderSummary } from '../lib/hooks'

export function ReportsPage() {
  const inventory = useInventory({ size: 100 })
  const summary = useOrderSummary()

  if (inventory.isLoading || summary.isLoading) return <LoadingState label="Building report…" />
  if (inventory.isError) return <ErrorState message={describeError(inventory.error)} onRetry={() => inventory.refetch()} />

  const balances = inventory.data?.content ?? []

  const byWarehouse = new Map<string, { name: string; onHand: number; reserved: number; available: number; value: number; lowStock: number }>()
  balances.forEach((balance) => {
    const key = balance.warehouseId
    const entry = byWarehouse.get(key) ?? {
      name: `${balance.warehouseCode ?? ''} ${balance.warehouseName ?? ''}`.trim() || key,
      onHand: 0,
      reserved: 0,
      available: 0,
      value: 0,
      lowStock: 0,
    }
    entry.onHand += balance.onHandQty
    entry.reserved += balance.reservedQty
    entry.available += balance.availableQty
    entry.value += balance.onHandQty * (balance.unitPrice ?? 0)
    entry.lowStock += balance.lowStock ? 1 : 0
    byWarehouse.set(key, entry)
  })

  const totals = [...byWarehouse.values()].reduce(
    (accumulator, entry) => ({
      onHand: accumulator.onHand + entry.onHand,
      reserved: accumulator.reserved + entry.reserved,
      available: accumulator.available + entry.available,
      value: accumulator.value + entry.value,
      lowStock: accumulator.lowStock + entry.lowStock,
    }),
    { onHand: 0, reserved: 0, available: 0, value: 0, lowStock: 0 },
  )

  const counts = summary.data ?? {}
  const statuses = Object.keys(counts).filter((key) => key !== 'TOTAL')

  return (
    <div>
      <PageHeader
        title="Reports and analytics"
        description="Inventory and order figures calculated from the service APIs."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['On-hand units', formatNumber(totals.onHand)],
          ['Reserved units', formatNumber(totals.reserved)],
          ['Available units', formatNumber(totals.available)],
          ['Stock value', formatCurrency(totals.value)],
        ].map(([label, value]) => (
          <Card key={label} className="p-5">
            <p className="text-xs uppercase tracking-wide text-ink-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink-900">{value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Stock by warehouse</h2>
          <TableShell>
            <thead>
              <tr>
                <Th>Warehouse</Th>
                <Th className="text-right">On hand</Th>
                <Th className="text-right">Reserved</Th>
                <Th className="text-right">Available</Th>
                <Th className="text-right">Value</Th>
                <Th className="text-right">Low stock</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {[...byWarehouse.values()].map((entry) => (
                <tr key={entry.name}>
                  <Td className="font-medium text-ink-800">{entry.name}</Td>
                  <Td className="text-right">{formatNumber(entry.onHand)}</Td>
                  <Td className="text-right">{formatNumber(entry.reserved)}</Td>
                  <Td className="text-right">{formatNumber(entry.available)}</Td>
                  <Td className="text-right">{formatCurrency(entry.value)}</Td>
                  <Td className="text-right">{entry.lowStock}</Td>
                </tr>
              ))}
              {byWarehouse.size === 0 ? (
                <tr>
                  <Td className="py-6 text-center text-ink-500">No stock recorded.</Td>
                </tr>
              ) : null}
            </tbody>
          </TableShell>
          <p className="mt-2 text-xs text-ink-500">
            Value uses the current catalogue price × on-hand quantity for the first 100 balances.
          </p>
        </div>

        <div className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Orders by status</h2>
          <TableShell>
            <thead>
              <tr>
                <Th>Status</Th>
                <Th className="text-right">Orders</Th>
                <Th className="text-right">Share</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {statuses.map((status) => {
                const count = counts[status] ?? 0
                const total = counts.TOTAL ?? 0
                return (
                  <tr key={status}>
                    <Td>{humanise(status)}</Td>
                    <Td className="text-right">{count}</Td>
                    <Td className="text-right">{total === 0 ? '—' : `${Math.round((count / total) * 100)}%`}</Td>
                  </tr>
                )
              })}
              <tr className="bg-ink-50 font-semibold">
                <Td>Total</Td>
                <Td className="text-right">{counts.TOTAL ?? 0}</Td>
                <Td className="text-right">100%</Td>
              </tr>
            </tbody>
          </TableShell>
        </div>
      </div>
    </div>
  )
}
