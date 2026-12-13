import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { useToast } from '../../components/Toast'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatCurrency, formatDateTime, humanise } from '../../lib/format'
import { useOrder, useOrderHistory } from '../../lib/hooks'
import type { Order } from '../../types'

const tones: Record<string, 'green' | 'amber' | 'red' | 'blue' | 'indigo' | 'slate'> = {
  PENDING_STOCK: 'amber',
  CONFIRMED: 'green',
  PROCESSING: 'indigo',
  SHIPPED: 'blue',
  DELIVERED: 'slate',
  CANCELLED: 'red',
  REJECTED: 'red',
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const { hasRole } = useAuth()
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const order = useOrder(orderId)
  const history = useOrderHistory(orderId)

  const action = (path: string, label: string) =>
    useMutation({
      mutationFn: () => api.post<Order>(`/api/v1/orders/${orderId}/${path}`),
      onSuccess: (updated) => {
        notify(`${label} done. Order is now ${humanise(updated.status)}.`)
        queryClient.invalidateQueries({ queryKey: ['order', orderId] })
        queryClient.invalidateQueries({ queryKey: ['order-history', orderId] })
        queryClient.invalidateQueries({ queryKey: ['orders'] })
        queryClient.invalidateQueries({ queryKey: ['inventory'] })
        queryClient.invalidateQueries({ queryKey: ['reservations'] })
        queryClient.invalidateQueries({ queryKey: ['order-summary'] })
      },
      onError: (error) => notify(describeError(error), 'error'),
    })

  const process = action('process', 'Move to processing')
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const cancel = action('cancel', 'Cancel order')
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const fulfil = action('fulfil', 'Ship order')
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const deliver = action('deliver', 'Confirm delivery')

  if (order.isLoading) return <LoadingState />
  if (order.isError) return <ErrorState message={describeError(order.error)} onRetry={() => order.refetch()} />
  if (!order.data) return <EmptyState title="Order not found" />

  const data = order.data
  const canProcess = hasRole('ADMIN', 'ORDER_MANAGER')
  const busy = process.isPending || cancel.isPending || fulfil.isPending || deliver.isPending

  return (
    <div>
      <PageHeader
        title={data.orderNumber}
        description={`Created ${formatDateTime(data.createdAt)} by ${data.createdByName ?? data.createdBy}`}
        actions={
          <Link to="/orders" className="text-sm font-medium text-brand-600 hover:underline">
            Back to orders
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={tones[data.status] ?? 'slate'}>{humanise(data.status)}</Badge>
            <span className="text-sm text-slate-500">Reservation {data.reservationId ?? 'none'}</span>
          </div>

          <TableShell>
            <thead>
              <tr>
                <Th>SKU</Th>
                <Th>Product (snapshot)</Th>
                <Th className="text-right">Qty</Th>
                <Th className="text-right">Unit price</Th>
                <Th className="text-right">Line total</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((item) => (
                <tr key={item.productId}>
                  <Td className="font-mono text-xs">{item.sku}</Td>
                  <Td>{item.productName}</Td>
                  <Td className="text-right">{item.quantity}</Td>
                  <Td className="text-right">{formatCurrency(item.unitPrice, data.currency)}</Td>
                  <Td className="text-right font-medium">{formatCurrency(item.lineTotal, data.currency)}</Td>
                </tr>
              ))}
            </tbody>
          </TableShell>

          <div className="mt-4 flex justify-end">
            <dl className="w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd>{formatCurrency(data.subtotal, data.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Tax</dt>
                <dd>{formatCurrency(data.taxAmount, data.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd>{formatCurrency(data.shippingAmount, data.currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatCurrency(data.totalAmount, data.currency)}</dd>
              </div>
            </dl>
          </div>

          {data.notes ? <p className="mt-4 text-sm text-slate-600">Notes: {data.notes}</p> : null}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Order actions</h2>
            <p className="mt-1 text-xs text-slate-500">
              Only transitions allowed by the state machine are offered. The backend validates every action.
            </p>
            <div className="mt-4 space-y-2">
              {canProcess && data.status === 'CONFIRMED' ? (
                <Button className="w-full" disabled={busy} onClick={() => process.mutate()}>
                  Move to processing
                </Button>
              ) : null}
              {canProcess && data.status === 'PROCESSING' ? (
                <Button className="w-full" disabled={busy} onClick={() => fulfil.mutate()}>
                  Ship (issue stock)
                </Button>
              ) : null}
              {canProcess && data.status === 'SHIPPED' ? (
                <Button className="w-full" disabled={busy} onClick={() => deliver.mutate()}>
                  Confirm delivery
                </Button>
              ) : null}
              {canProcess && (data.status === 'CONFIRMED' || data.status === 'PROCESSING') ? (
                <Button variant="danger" className="w-full" disabled={busy} onClick={() => cancel.mutate()}>
                  Cancel order and release stock
                </Button>
              ) : null}
              {!['CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(data.status) ? (
                <p className="text-sm text-slate-500">No actions are available for this status.</p>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Status history</h2>
            {history.isLoading ? <p className="mt-3 text-sm text-slate-500">Loading…</p> : null}
            <ol className="mt-3 space-y-3">
              {(history.data ?? []).map((entry) => (
                <li key={entry.id} className="border-l-2 border-brand-200 pl-3">
                  <p className="text-sm font-medium text-slate-800">
                    {entry.fromStatus ? `${humanise(entry.fromStatus)} → ` : ''}
                    {humanise(entry.toStatus)}
                  </p>
                  {entry.reason ? <p className="text-xs text-slate-600">{entry.reason}</p> : null}
                  <p className="text-[11px] text-slate-400">
                    {entry.actorName ?? entry.actorId ?? 'system'} · {formatDateTime(entry.changedAt)}
                  </p>
                </li>
              ))}
              {history.data && history.data.length === 0 ? (
                <li className="text-sm text-slate-500">No history recorded.</li>
              ) : null}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  )
}
