import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import {
  useInventory,
  useMovements,
  useOrderSummary,
  useOrders,
  useProducts,
  useWarehouses,
} from '../lib/hooks'
import { formatCurrency, formatDateTime, formatNumber, humanise } from '../lib/format'
import {
  Badge,
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
  TableShell,
  Td,
  Th,
  type Tone,
} from '../components/ui'
import { TrendBars } from '../components/visuals'

const statusTone: Record<string, Tone> = {
  PENDING_STOCK: 'amber',
  CONFIRMED: 'green',
  PROCESSING: 'indigo',
  SHIPPED: 'blue',
  DELIVERED: 'slate',
  CANCELLED: 'red',
  REJECTED: 'red',
}

function lastDays(count: number) {
  const days: { key: string; label: string }[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date()
    date.setDate(date.getDate() - offset)
    days.push({
      key: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(date),
    })
  }
  return days
}

export function DashboardPage() {
  const products = useProducts({ size: 1 })
  const warehouses = useWarehouses()
  const inventory = useInventory({ size: 100 })
  const lowStock = useInventory({ lowStock: true, size: 5 })
  const movements = useMovements({ size: 100 })
  const recentOrders = useOrders({ size: 5 })
  const summary = useOrderSummary()
  const alerts = useQuery({
    queryKey: ['notifications', 'dashboard'],
    queryFn: () =>
      api.get<{
        content: { id: string; subject: string; createdAt: string }[]
        totalElements: number
      }>('/api/v1/notifications?status=UNREAD&size=4'),
    retry: 0,
  })

  const isLoading = products.isLoading || inventory.isLoading || summary.isLoading
  const failed = products.isError || inventory.isError || summary.isError

  const balances = inventory.data?.content ?? []
  const onHand = balances.reduce((total, balance) => total + balance.onHandQty, 0)
  const reserved = balances.reduce((total, balance) => total + balance.reservedQty, 0)
  const value = balances.reduce(
    (total, balance) => total + balance.onHandQty * (balance.unitPrice ?? 0),
    0,
  )
  const counts = summary.data ?? {}
  const activeOrders = (counts.CONFIRMED ?? 0) + (counts.PROCESSING ?? 0)
  const warehouseNames = new Map((warehouses.data?.content ?? []).map((item) => [item.id, item]))

  const trend = useMemo(() => {
    const days = lastDays(14)
    const buckets = new Map(days.map((day) => [day.key, 0]))
    ;(movements.data?.content ?? []).forEach((movement) => {
      const key = movement.createdAt.slice(0, 10)
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
    })
    return days.map((day) => ({ label: day.label, value: buckets.get(day.key) ?? 0 }))
  }, [movements.data])

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Live operational overview from the catalogue, inventory and order services."
        status={
          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-ink-200 bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Live data
          </span>
        }
      />

      {isLoading ? <LoadingState label="Loading metrics…" /> : null}
      {failed && !isLoading ? (
        <ErrorState
          message="Some dashboard metrics could not be loaded. The counters below may be incomplete."
          onRetry={() => {
            products.refetch()
            inventory.refetch()
            summary.refetch()
          }}
        />
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[1.15fr_repeat(3,1fr)]">
        <Card className="px-4 py-3.5">
          <p className="label-mono">Inventory value</p>
          <p className="num mt-1.5 text-[32px] font-semibold leading-none tracking-tight text-ink-900">
            {formatCurrency(value)}
          </p>
          <p className="mt-1 text-[11px] text-ink-400">
            On-hand × catalogue price · updated just now
          </p>
          <div className="mt-3 flex gap-4 border-t border-ink-100 pt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-500">
            <span className="num">Units {formatNumber(onHand)}</span>
            <span className="num">Reserved {formatNumber(reserved)}</span>
          </div>
        </Card>
        <StatCard
          label="Total products"
          value={formatNumber(products.data?.totalElements ?? 0)}
          hint="Catalogue records"
          to="/products"
          tone="indigo"
        />
        <StatCard
          label="Low stock"
          value={formatNumber(lowStock.data?.totalElements ?? 0)}
          hint="Available at or below reorder level"
          to="/inventory/low-stock"
          tone="amber"
        />
        <StatCard
          label="Active orders"
          value={formatNumber(activeOrders)}
          hint="Confirmed or processing"
          to="/orders"
          tone="green"
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-ink-200 px-4 py-2.5">
            <p className="label-mono">Operational trend · 14 days</p>
            <Link to="/inventory/movements" className="font-mono text-[10px] uppercase tracking-[0.1em] text-brand-700 hover:underline">
              Movement ledger
            </Link>
          </div>
          <div className="px-4 py-4">
            {movements.isLoading ? (
              <div className="flex h-24 items-center justify-center">
                <span className="label-mono">Loading series…</span>
              </div>
            ) : (
              <TrendBars data={trend} />
            )}
            <p className="mt-3 text-[11px] text-ink-400">
              Stock movements recorded per day. Bars use the ledger counts returned by the
              inventory service.
            </p>
          </div>
        </Card>

        <Card>
          <div className="border-b border-ink-200 px-4 py-2.5">
            <p className="label-mono">Priority alerts</p>
          </div>
          <ul className="divide-y divide-ink-100">
            <li className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-400">
                  Low stock
                </p>
                <p className="mt-0.5 text-[13px] text-ink-700">SKUs at or below threshold</p>
              </div>
              <Link
                to="/inventory/low-stock"
                className="num font-mono text-[15px] font-semibold text-ink-900 hover:text-brand-700"
              >
                {formatNumber(lowStock.data?.totalElements ?? 0)}
              </Link>
            </li>
            <li className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-400">
                  Order risk
                </p>
                <p className="mt-0.5 text-[13px] text-ink-700">Rejected or awaiting stock</p>
              </div>
              <Link
                to="/orders"
                className="num font-mono text-[15px] font-semibold text-ink-900 hover:text-brand-700"
              >
                {formatNumber((counts.REJECTED ?? 0) + (counts.PENDING_STOCK ?? 0))}
              </Link>
            </li>
            <li className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-400">
                  Notifications
                </p>
                <p className="mt-0.5 text-[13px] text-ink-700">Unread in-app events</p>
              </div>
              <Link
                to="/notifications"
                className="num font-mono text-[15px] font-semibold text-ink-900 hover:text-brand-700"
              >
                {formatNumber(alerts.data?.totalElements ?? alerts.data?.content.length ?? 0)}
              </Link>
            </li>
            <li className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-400">
                  System
                </p>
                <p className="mt-0.5 text-[13px] text-ink-700">Core services reachable</p>
              </div>
              <Badge tone={failed ? 'red' : 'green'}>{failed ? 'Degraded' : 'Healthy'}</Badge>
            </li>
          </ul>
        </Card>
      </div>

      <div className="mt-3">
        <div className="mb-2 flex items-end justify-between">
          <p className="label-mono">Recent orders</p>
          <Link to="/orders" className="font-mono text-[10px] uppercase tracking-[0.1em] text-brand-700 hover:underline">
            All orders
          </Link>
        </div>
        <TableShell>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Created by</Th>
              <Th>Warehouse</Th>
              <Th className="text-right">Total</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {(recentOrders.data?.content ?? []).map((order) => {
              const warehouse = warehouseNames.get(order.warehouseId)
              return (
                <tr key={order.orderId} className="hover:bg-ink-50/70">
                  <Td>
                    <Link
                      to={`/orders/${order.orderId}`}
                      className="font-mono text-[12px] font-medium text-ink-900 hover:text-brand-700"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-[11px] text-ink-400">{formatDateTime(order.createdAt)}</p>
                  </Td>
                  <Td>{order.createdByName ?? order.createdBy}</Td>
                  <Td className="font-mono text-[11px] text-ink-500">
                    {warehouse?.code ?? '—'}
                  </Td>
                  <Td className="num text-right font-medium">
                    {formatCurrency(order.totalAmount, order.currency)}
                  </Td>
                  <Td>
                    <Badge tone={statusTone[order.status] ?? 'slate'}>{humanise(order.status)}</Badge>
                  </Td>
                </tr>
              )
            })}
            {!recentOrders.isLoading && (recentOrders.data?.content.length ?? 0) === 0 ? (
              <tr>
                <Td colSpan={5} className="py-8 text-center text-ink-400">
                  No orders yet. Create an order to reserve stock and start the workflow.
                </Td>
              </tr>
            ) : null}
          </tbody>
        </TableShell>
      </div>
    </div>
  )
}
