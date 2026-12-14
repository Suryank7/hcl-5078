import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  ExportButton,
  Input,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatCurrency, formatDay, humanise, shortId } from '../../lib/format'
import { useOrders } from '../../lib/hooks'
import type { OrderStatus } from '../../types'

const tones: Record<string, 'green' | 'amber' | 'red' | 'blue' | 'indigo' | 'slate'> = {
  PENDING_STOCK: 'amber',
  CONFIRMED: 'green',
  PROCESSING: 'indigo',
  SHIPPED: 'blue',
  DELIVERED: 'slate',
  CANCELLED: 'red',
  REJECTED: 'red',
}

const statuses: OrderStatus[] = [
  'PENDING_STOCK',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
]

export function OrdersPage() {
  const { hasRole } = useAuth()
  const [status, setStatus] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [page, setPage] = useState(0)
  const orders = useOrders({ status, orderNumber, page, size: 20 })

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Every order is confirmed only after its stock reservation succeeds."
        actions={
          <>
            <ExportButton
              filename="orders.csv"
              rows={[
                ['Order', 'Created by', 'Created', 'Items', 'Total', 'Status'],
                ...(orders.data?.content ?? []).map((order) => [
                  order.orderNumber,
                  order.createdByName ?? order.createdBy,
                  order.createdAt,
                  order.items.length,
                  order.totalAmount,
                  order.status,
                ]),
              ]}
            />
            <Link to="/orders/history">
              <Button variant="secondary">Order history</Button>
            </Link>
            {hasRole('ADMIN', 'ORDER_MANAGER') ? (
              <Link to="/orders/new">
                <Button>+ Create</Button>
              </Link>
            ) : null}
          </>
        }
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {orders.data?.totalElements ?? 0}{' '}
            {(orders.data?.totalElements ?? 0) === 1 ? 'order' : 'orders'} · admin and order manager write · viewer reads
          </span>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Search by order number"
          value={orderNumber}
          onChange={(event) => {
            setOrderNumber(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-xs"
          aria-label="Search orders"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-52"
          aria-label="Filter orders by status"
        >
          <option value="">All statuses</option>
          {statuses.map((option) => (
            <option key={option} value={option}>
              {humanise(option)}
            </option>
          ))}
        </Select>
      </div>

      {orders.isLoading ? <LoadingState /> : null}
      {orders.isError ? <ErrorState message={describeError(orders.error)} onRetry={() => orders.refetch()} /> : null}
      {orders.data && orders.data.content.length === 0 ? (
        <EmptyState
          title="No orders found"
          description="Create an order to reserve stock and start the fulfilment workflow."
          action={
            hasRole('ADMIN', 'ORDER_MANAGER') ? (
              <Link to="/orders/new">
                <Button>Create order</Button>
              </Link>
            ) : undefined
          }
        />
      ) : null}

      {orders.data && orders.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Status</Th>
              <Th>Items</Th>
              <Th>Created by</Th>
              <Th className="text-right">Total</Th>
              <Th>Reservation</Th>
              <Th>Created</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {orders.data.content.map((order) => (
              <tr key={order.orderId} className="hover:bg-ink-50/60">
                <Td>
                  <Link to={`/orders/${order.orderId}`} className="font-mono text-[12px] font-medium text-ink-900 hover:text-brand-700">
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-ink-500">
                    {order.items.length} {order.items.length === 1 ? 'line' : 'lines'}
                  </p>
                </Td>
                <Td>
                  <Badge tone={tones[order.status] ?? 'slate'}>{humanise(order.status)}</Badge>
                </Td>
                <Td className="text-right">{order.items.reduce((total, item) => total + item.quantity, 0)}</Td>
                <Td>{order.createdByName ?? order.createdBy}</Td>
                <Td className="text-right">{formatCurrency(order.totalAmount, order.currency)}</Td>
                <Td className="font-mono text-[11px] text-ink-500">
                  {order.reservationId ? shortId(order.reservationId) : '—'}
                </Td>
                <Td className="text-[12px] text-ink-500">{formatDay(order.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {orders.data ? (
        <div className="mt-4">
          <Pagination
            page={orders.data.page}
            totalPages={orders.data.totalPages}
            totalElements={orders.data.totalElements}
            onPage={setPage}
          />
        </div>
      ) : null}
    </div>
  )
}
