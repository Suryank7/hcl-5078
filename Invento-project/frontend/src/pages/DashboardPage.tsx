import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useInventory, useMovements, useOrderSummary, useOrders, useProducts, useReservations, useWarehouses } from '../lib/hooks'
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
} from '../components/ui'
import type { OrderStatus } from '../types'

const statusTone: Record<string, 'green' | 'amber' | 'red' | 'blue' | 'indigo' | 'slate'> = {
  PENDING_STOCK: 'amber',
  CONFIRMED: 'green',
  PROCESSING: 'indigo',
  SHIPPED: 'blue',
  DELIVERED: 'slate',
  CANCELLED: 'red',
  REJECTED: 'red',
}

const statusOrder: OrderStatus[] = [
  'PENDING_STOCK',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
]

export function DashboardPage() {
  const products = useProducts({ size: 1 })
  const warehouses = useWarehouses()
  const inventory = useInventory({ size: 100 })
  const lowStock = useInventory({ lowStock: true, size: 5 })
  const reservations = useReservations({ status: 'ACTIVE', size: 5 })
  const movements = useMovements({ size: 6 })
  const recentOrders = useOrders({ size: 5 })
  const summary = useOrderSummary()
  const alerts = useQuery({
    queryKey: ['notifications', 'dashboard'],
    queryFn: () => api.get<{ content: { id: string; subject: string; message: string; createdAt: string }[] }>(
      '/api/v1/notifications?status=UNREAD&size=4',
    ),
  })

  const isLoading =
    products.isLoading || warehouses.isLoading || inventory.isLoading || summary.isLoading

  const balances = inventory.data?.content ?? []
  const onHand = balances.reduce((total, balance) => total + balance.onHandQty, 0)
  const reserved = balances.reduce((total, balance) => total + balance.reservedQty, 0)
  const value = balances.reduce(
    (total, balance) => total + balance.onHandQty * (balance.unitPrice ?? 0),
    0,
  )
  const counts = summary.data ?? {}
  const maxStatus = Math.max(1, ...statusOrder.map((status) => counts[status] ?? 0))

  return (
    <div>
      <PageHeader
        title="Operational dashboard"
        description="Live figures from the product, inventory and order services."
      />

      {isLoading ? <LoadingState label="Loading dashboard…" /> : null}
      {products.isError ? <ErrorState message="Could not load dashboard data." /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Products"
          value={formatNumber(products.data?.totalElements ?? 0)}
          hint="Active and inactive catalogue records"
          to="/products"
        />
        <StatCard
          label="Warehouses"
          value={formatNumber(warehouses.data?.totalElements ?? 0)}
          hint="Stock locations"
          to="/warehouses"
          tone="blue"
        />
        <StatCard
          label="On-hand units"
          value={formatNumber(onHand)}
          hint={`${formatNumber(reserved)} reserved for open orders`}
          to="/inventory"
          tone="indigo"
        />
        <StatCard
          label="Inventory value"
          value={formatCurrency(value)}
          hint="On-hand quantity × catalogue price"
          to="/reports"
          tone="green"
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Low-stock items"
          value={formatNumber(lowStock.data?.totalElements ?? 0)}
          hint="Available at or below reorder level"
          to="/inventory/low-stock"
          tone="amber"
        />
        <StatCard
          label="Active reservations"
          value={formatNumber(reservations.data?.totalElements ?? 0)}
          hint="Stock held for confirmed orders"
          to="/reservations"
          tone="indigo"
        />
        <StatCard
          label="Orders in progress"
          value={formatNumber((counts.CONFIRMED ?? 0) + (counts.PROCESSING ?? 0))}
          hint="Confirmed or processing"
          to="/orders"
          tone="blue"
        />
        <StatCard
          label="Awaiting stock"
          value={formatNumber(counts.PENDING_STOCK ?? 0)}
          hint="Reservation not completed"
          to="/orders"
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Orders by status</h2>
            <Link to="/orders" className="text-xs font-medium text-brand-600 hover:underline">
              View all orders
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {statusOrder.map((status) => {
              const count = counts[status] ?? 0
              return (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 text-xs text-slate-600">{humanise(status)}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.round((count / maxStatus) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-xs font-medium text-slate-700">{count}</span>
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-xs text-slate-500">
            {formatNumber(counts.TOTAL ?? 0)} orders in total. Counts are read from the Order Service.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Unread notifications</h2>
          {alerts.isLoading ? <p className="mt-3 text-sm text-slate-500">Loading…</p> : null}
          {alerts.data && alerts.data.content.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Nothing needs your attention.</p>
          ) : null}
          <ul className="mt-3 space-y-3">
            {(alerts.data?.content ?? []).map((alert) => (
              <li key={alert.id} className="rounded-lg border border-slate-200 px-3 py-2">
                <p className="text-sm font-medium text-slate-800">{alert.subject}</p>
                <p className="mt-0.5 text-xs text-slate-600">{alert.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(alert.createdAt)}</p>
              </li>
            ))}
          </ul>
          <Link to="/notifications" className="mt-4 inline-block text-xs font-medium text-brand-600 hover:underline">
            Open notifications
          </Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Low stock</h2>
            <Link to="/inventory/low-stock" className="text-xs font-medium text-brand-600 hover:underline">
              All low stock
            </Link>
          </div>
          <TableShell>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Warehouse</Th>
                <Th className="text-right">Available</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(lowStock.data?.content ?? []).map((balance) => (
                <tr key={balance.id}>
                  <Td>
                    <Link to={`/inventory/${balance.productId}`} className="font-medium text-slate-800 hover:text-brand-600">
                      {balance.productName ?? balance.productId}
                    </Link>
                    <p className="text-xs text-slate-500">{balance.sku}</p>
                  </Td>
                  <Td>{balance.warehouseName}</Td>
                  <Td className="text-right">
                    <Badge tone="amber">{balance.availableQty} / {balance.reorderLevel}</Badge>
                  </Td>
                </tr>
              ))}
              {!lowStock.isLoading && (lowStock.data?.content.length ?? 0) === 0 ? (
                <tr>
                  <Td className="py-6 text-center text-slate-500">No low-stock items.</Td>
                </tr>
              ) : null}
            </tbody>
          </TableShell>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent stock movements</h2>
            <Link to="/inventory/movements" className="text-xs font-medium text-brand-600 hover:underline">
              Full ledger
            </Link>
          </div>
          <TableShell>
            <thead>
              <tr>
                <Th>Type</Th>
                <Th>Product</Th>
                <Th className="text-right">Qty</Th>
                <Th>When</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(movements.data?.content ?? []).map((movement) => (
                <tr key={movement.id}>
                  <Td>
                    <Badge tone={movement.movementType === 'ISSUE' ? 'blue' : movement.movementType === 'ADJUSTMENT' ? 'amber' : 'green'}>
                      {movement.movementType}
                    </Badge>
                  </Td>
                  <Td>{movement.productName ?? movement.productId}</Td>
                  <Td className="text-right">{movement.quantity}</Td>
                  <Td className="text-xs text-slate-500">{formatDateTime(movement.createdAt)}</Td>
                </tr>
              ))}
              {!movements.isLoading && (movements.data?.content.length ?? 0) === 0 ? (
                <tr>
                  <Td className="py-6 text-center text-slate-500">No movements recorded yet.</Td>
                </tr>
              ) : null}
            </tbody>
          </TableShell>
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent orders</h2>
          <Link to="/orders" className="text-xs font-medium text-brand-600 hover:underline">
            All orders
          </Link>
        </div>
        <TableShell>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Status</Th>
              <Th>Created by</Th>
              <Th className="text-right">Total</Th>
              <Th>Created</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(recentOrders.data?.content ?? []).map((order) => (
              <tr key={order.orderId}>
                <Td>
                  <Link to={`/orders/${order.orderId}`} className="font-medium text-slate-800 hover:text-brand-600">
                    {order.orderNumber}
                  </Link>
                </Td>
                <Td>
                  <Badge tone={statusTone[order.status]}>{humanise(order.status)}</Badge>
                </Td>
                <Td>{order.createdByName ?? order.createdBy}</Td>
                <Td className="text-right">{formatCurrency(order.totalAmount, order.currency)}</Td>
                <Td className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</Td>
              </tr>
            ))}
            {!recentOrders.isLoading && (recentOrders.data?.content.length ?? 0) === 0 ? (
              <tr>
                <Td className="py-6 text-center text-slate-500">No orders yet.</Td>
              </tr>
            ) : null}
          </tbody>
        </TableShell>
      </div>
    </div>
  )
}
