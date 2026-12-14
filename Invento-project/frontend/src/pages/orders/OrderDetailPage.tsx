import { useState } from 'react'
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
  SectionTabs,
  StatStrip,
  TableShell,
  Td,
  Th,
  type Tone,
} from '../../components/ui'
import { StatusTrail } from '../../components/visuals'
import { api, describeError } from '../../lib/api'
import { formatCurrency, formatDateTime, humanise } from '../../lib/format'
import { useOrder, useOrderHistory, useWarehouses } from '../../lib/hooks'
import type { Order } from '../../types'

const tones: Record<string, Tone> = {
  PENDING_STOCK: 'amber',
  CONFIRMED: 'green',
  PROCESSING: 'indigo',
  SHIPPED: 'blue',
  DELIVERED: 'slate',
  CANCELLED: 'red',
  REJECTED: 'red',
}

type Action = 'process' | 'fulfil' | 'cancel' | 'deliver'

const actionCopy: Record<Action, { label: string; rule: string; success: string }> = {
  process: {
    label: 'Move to processing',
    rule: 'The backend checks the transition CONFIRMED → PROCESSING and the reservation status. An invalid transition returns a conflict.',
    success: 'Order moved to processing.',
  },
  fulfil: {
    label: 'Fulfil and ship',
    rule: 'Fulfilment decreases reserved and on-hand quantity together and appends ISSUE movements. A second fulfilment must not issue stock twice.',
    success: 'Stock issued and order shipped.',
  },
  cancel: {
    label: 'Cancel and release stock',
    rule: 'Release decreases reserved quantity only. On-hand quantity never changes and release is idempotent.',
    success: 'Order cancelled and reservation released.',
  },
  deliver: {
    label: 'Confirm delivery',
    rule: 'Delivery is only valid after shipment. The order state machine validates the transition on the server.',
    success: 'Delivery confirmed.',
  },
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const { hasRole } = useAuth()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('Details')

  const order = useOrder(orderId)
  const history = useOrderHistory(orderId)
  const warehouses = useWarehouses()

  const mutate = useMutation({
    mutationFn: (action: Action) => api.post<Order>(`/api/v1/orders/${orderId}/${action}`),
    onSuccess: (updated, action) => {
      notify(`${actionCopy[action].success} Order is now ${humanise(updated.status)}.`)
      queryClient.invalidateQueries({ queryKey: ['order', orderId] })
      queryClient.invalidateQueries({ queryKey: ['order-history', orderId] })
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['reservations'] })
      queryClient.invalidateQueries({ queryKey: ['order-summary'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  if (order.isLoading) return <LoadingState label="Loading order…" />
  if (order.isError)
    return <ErrorState message={describeError(order.error)} onRetry={() => order.refetch()} />
  if (!order.data) return <EmptyState title="Order not found" />

  const data = order.data
  const canOperate = hasRole('ADMIN', 'ORDER_MANAGER')
  const warehouse = (warehouses.data?.content ?? []).find((entry) => entry.id === data.warehouseId)
  const units = data.items.reduce((total, item) => total + item.quantity, 0)

  const available: Action[] = []
  if (canOperate) {
    if (data.status === 'CONFIRMED') available.push('process')
    if (data.status === 'PROCESSING') available.push('fulfil')
    if (data.status === 'SHIPPED') available.push('deliver')
    if (data.status === 'CONFIRMED' || data.status === 'PROCESSING') available.push('cancel')
  }
  const nextAction = available[0]

  return (
    <div>
      <PageHeader
        title={data.orderNumber}
        description={`Created by ${data.createdByName ?? data.createdBy} · ${formatDateTime(data.createdAt)} · ${warehouse?.code ?? data.warehouseId}.`}
        status={<Badge tone={tones[data.status] ?? 'slate'}>{humanise(data.status)}</Badge>}
        actions={
          <Link to="/orders" className="font-mono text-[10px] uppercase tracking-[0.1em] text-brand-700 hover:underline">
            Back to orders
          </Link>
        }
      />

      <div className="mb-4">
        <Card className="px-4 py-3">
          <p className="label-mono mb-2">Order lifecycle</p>
          <StatusTrail
            status={data.status}
            reached={(history.data ?? []).map((entry) => entry.toStatus)}
          />
        </Card>
      </div>

      <StatStrip
        items={[
          { label: 'Order total', value: formatCurrency(data.totalAmount, data.currency) },
          {
            label: 'Items',
            value: `${data.items.length} ${data.items.length === 1 ? 'line' : 'lines'} · ${units} ${units === 1 ? 'unit' : 'units'}`,
          },
          {
            label: 'Reservation',
            value: data.reservationId ? `${data.reservationId.slice(0, 8)}…` : 'None',
            hint: data.reservationId ? 'Held stock reference' : 'No stock reserved',
          },
          { label: 'Warehouse', value: warehouse?.code ?? '—', hint: warehouse?.name },
        ]}
      />

      <div className="mt-4 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <SectionTabs tabs={['Details', 'Related records']} active={tab} onChange={setTab} />

          {tab === 'Details' ? (
            <div className="mt-3 space-y-3">
              <TableShell>
                <thead>
                  <tr>
                    <Th>SKU</Th>
                    <Th>Product snapshot</Th>
                    <Th className="text-right">Qty</Th>
                    <Th className="text-right">Unit price</Th>
                    <Th className="text-right">Line total</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {data.items.map((item) => (
                    <tr key={item.productId}>
                      <Td className="font-mono text-[11px] text-ink-500">{item.sku}</Td>
                      <Td className="font-medium text-ink-800">{item.productName}</Td>
                      <Td className="num text-right">{item.quantity}</Td>
                      <Td className="num text-right">{formatCurrency(item.unitPrice, data.currency)}</Td>
                      <Td className="num text-right font-medium">
                        {formatCurrency(item.lineTotal, data.currency)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>

              <Card className="px-4 py-3">
                <dl className="ml-auto max-w-xs space-y-1.5 text-[13px]">
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Subtotal</dt>
                    <dd className="num">{formatCurrency(data.subtotal, data.currency)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Tax</dt>
                    <dd className="num">{formatCurrency(data.taxAmount, data.currency)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Shipping</dt>
                    <dd className="num">{formatCurrency(data.shippingAmount, data.currency)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-ink-200 pt-1.5 text-[14px] font-semibold text-ink-900">
                    <dt>Total</dt>
                    <dd className="num">{formatCurrency(data.totalAmount, data.currency)}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] text-ink-400">
                  Line prices are snapshots taken when the order was created, so later catalogue
                  changes do not alter this order.
                </p>
              </Card>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <Card className="px-4 py-3">
                <p className="label-mono">Related records</p>
                <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                  {[
                    ['Order id', data.orderId],
                    ['Order number', data.orderNumber],
                    ['Reservation', data.reservationId ?? 'None'],
                    ['Warehouse', `${warehouse?.code ?? '—'} · ${warehouse?.name ?? '—'}`],
                    ['Status', humanise(data.status)],
                    ['Last updated', formatDateTime(data.updatedAt)],
                  ].map(([label, valueText]) => (
                    <div key={String(label)}>
                      <dt className="label-mono">{label}</dt>
                      <dd className="mt-1 break-all font-mono text-[11px] text-ink-700">
                        {valueText}
                      </dd>
                    </div>
                  ))}
                </dl>
                {data.notes ? (
                  <p className="mt-3 border-t border-ink-100 pt-3 text-[12px] text-ink-600">
                    Notes: {data.notes}
                  </p>
                ) : null}
                <Link
                  to="/reservations"
                  className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.1em] text-brand-700 hover:underline"
                >
                  Open reservation register
                </Link>
              </Card>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Card>
            <div className="border-b border-ink-200 px-4 py-2.5">
              <p className="label-mono">Operation details</p>
            </div>
            <div className="px-4 py-3">
              {nextAction ? (
                <>
                  <dl className="space-y-2 text-[12px]">
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-500">Order</dt>
                      <dd className="font-mono text-[11px]">{data.orderNumber}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-500">Created by</dt>
                      <dd>{data.createdByName ?? data.createdBy}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-500">Stock check</dt>
                      <dd>{data.reservationId ? 'Lines reserved' : 'No reservation'}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-500">Next action</dt>
                      <dd className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-800">
                        {humanise(nextAction)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 border-t border-ink-100 pt-3 text-[11px] leading-relaxed text-ink-500">
                    {actionCopy[nextAction].rule}
                  </p>
                  <div className="mt-3 space-y-2">
                    {available.map((action) => (
                      <Button
                        key={action}
                        variant={action === 'cancel' ? 'secondary' : 'primary'}
                        className="w-full"
                        disabled={mutate.isPending}
                        onClick={() => mutate.mutate(action)}
                      >
                        {mutate.isPending && mutate.variables === action ? 'Working…' : actionCopy[action].label}
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[12px] text-ink-500">
                  No action is available for status {humanise(data.status)}. Only transitions allowed
                  by the order state machine are offered.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <div className="border-b border-ink-200 px-4 py-2.5">
              <p className="label-mono">Recent activity</p>
            </div>
            {history.isLoading ? (
              <p className="px-4 py-3 text-[12px] text-ink-500">Loading…</p>
            ) : (
              <ol className="divide-y divide-ink-100">
                {(history.data ?? []).map((entry) => (
                  <li key={entry.id} className="px-4 py-2.5">
                    <p className="text-[12px] font-medium text-ink-800">
                      {entry.fromStatus ? `${humanise(entry.fromStatus)} → ` : ''}
                      {humanise(entry.toStatus)}
                    </p>
                    {entry.reason ? (
                      <p className="mt-0.5 text-[11px] text-ink-500">{entry.reason}</p>
                    ) : null}
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-400">
                      {entry.actorName ?? entry.actorId ?? 'System'} · {formatDateTime(entry.changedAt)}
                    </p>
                  </li>
                ))}
                {(history.data?.length ?? 0) === 0 ? (
                  <li className="px-4 py-3 text-[12px] text-ink-500">No history recorded.</li>
                ) : null}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
