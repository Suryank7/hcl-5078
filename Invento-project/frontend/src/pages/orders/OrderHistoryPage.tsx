import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import {
  Badge,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatDateTime, humanise } from '../../lib/format'
import { useOrders } from '../../lib/hooks'
import type { OrderHistory } from '../../types'

const PAGE_SIZE = 8

export function OrderHistoryPage() {
  const [status, setStatus] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [page, setPage] = useState(0)
  const orders = useOrders({ status, orderNumber, page, size: PAGE_SIZE })

  const histories = useQueries({
    queries: (orders.data?.content ?? []).map((order) => ({
      queryKey: ['order-history', order.orderId],
      queryFn: () => api.get<OrderHistory[]>(`/api/v1/orders/${order.orderId}/history`),
      retry: 0,
    })),
  })

  const rows = (orders.data?.content ?? []).flatMap((order, index) =>
    (histories[index]?.data ?? []).map((entry) => ({ order, entry })),
  )
  const isLoading = orders.isLoading || histories.some((query) => query.isLoading)

  return (
    <div>
      <PageHeader
        title="Order history"
        description="Auditable status timeline with actor, timestamp and reason."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            Last {PAGE_SIZE} orders · {rows.length} transitions
          </span>
        }
      />

      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <Input
          value={orderNumber}
          onChange={(event) => {
            setOrderNumber(event.target.value)
            setPage(0)
          }}
          placeholder="Search by order number"
          aria-label="Search order history by order number"
          className="sm:max-w-xs"
        />
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(0)
          }}
          aria-label="Filter orders by status"
          className="sm:max-w-52"
        >
          <option value="">All statuses</option>
          {['PENDING_STOCK', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REJECTED'].map(
            (option) => (
              <option key={option} value={option}>
                {humanise(option)}
              </option>
            ),
          )}
        </Select>
      </div>

      {isLoading ? <LoadingState label="Loading history…" /> : null}
      {orders.isError ? (
        <ErrorState message={describeError(orders.error)} onRetry={() => orders.refetch()} />
      ) : null}

      {!isLoading && rows.length === 0 && !orders.isError ? (
        <EmptyState
          title="No transitions found"
          description="Order status changes appear here after an order is created."
          action={
            <Link to="/orders" className="font-mono text-[11px] uppercase tracking-[0.1em] text-brand-700">
              Open the orders register
            </Link>
          }
        />
      ) : null}

      {rows.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>From</Th>
              <Th>To</Th>
              <Th>Actor</Th>
              <Th>Reason</Th>
              <Th>Changed</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.map(({ order, entry }) => (
              <tr key={entry.id} className="hover:bg-ink-50/70">
                <Td>
                  <Link
                    to={`/orders/${order.orderId}`}
                    className="font-mono text-[11px] font-medium text-ink-900 hover:text-brand-700"
                  >
                    {order.orderNumber}
                  </Link>
                </Td>
                <Td>
                  {entry.fromStatus ? (
                    <Badge tone="slate">{humanise(entry.fromStatus)}</Badge>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
                      New
                    </span>
                  )}
                </Td>
                <Td>
                  <Badge tone={entry.toStatus === 'CONFIRMED' ? 'green' : entry.toStatus === 'REJECTED' || entry.toStatus === 'CANCELLED' ? 'red' : 'indigo'}>
                    {humanise(entry.toStatus)}
                  </Badge>
                </Td>
                <Td className="text-ink-600">{entry.actorName ?? entry.actorId ?? 'System'}</Td>
                <Td className="max-w-xs whitespace-normal text-[12px] text-ink-500">
                  {entry.reason ?? '—'}
                </Td>
                <Td className="font-mono text-[11px] text-ink-500">
                  {formatDateTime(entry.changedAt)}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {orders.data ? (
        <Pagination
          page={orders.data.page}
          totalPages={orders.data.totalPages}
          totalElements={orders.data.totalElements}
          pageSize={PAGE_SIZE}
          onPage={setPage}
        />
      ) : null}
    </div>
  )
}
