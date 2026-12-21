import { useParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatDayTime } from '../../lib/format'
import { useProducts } from '../../lib/hooks'
import { useQuery } from '@tanstack/react-query'
import type { Reservation } from '../../types'

const tones: Record<string, 'green' | 'blue' | 'slate' | 'red'> = {
  ACTIVE: 'green',
  RELEASED: 'slate',
  FULFILLED: 'blue',
  EXPIRED: 'red',
}

export function ReservationDetailPage() {
  const { reservationId } = useParams<{ reservationId: string }>()
  const products = useProducts({ size: 200, active: true })

  const reservation = useQuery<Reservation>({
    queryKey: ['reservation', reservationId],
    queryFn: () => api.get<Reservation>(`/api/v1/reservations/${reservationId}`),
    enabled: Boolean(reservationId),
  })

  const productName = (id: string) => {
    const product = products.data?.content.find((item) => item.id === id)
    return product ? `${product.sku} · ${product.name}` : id
  }

  if (reservation.isLoading) return <LoadingState label="Loading reservation…" />
  if (reservation.isError) {
    return <ErrorState message={describeError(reservation.error)} onRetry={() => reservation.refetch()} />
  }
  if (!reservation.data) {
    return <EmptyState title="Reservation not found" description="The requested reservation does not exist." />
  }

  const r = reservation.data
  const totalUnits = r.lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <div>
      <PageHeader
        title={`Reservation ${r.reservationId.slice(0, 8)}…`}
        description="Inspect reservation lifecycle, lines, order reference and warehouse."
        meta={
          <Badge tone={tones[r.status] ?? 'slate'}>{r.status}</Badge>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[4px] border border-ink-200 bg-white p-4">
          <p className="label-mono mb-2">Operation details</p>
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Order</dt>
              <dd>
                <Link to={`/orders/${r.orderId}`} className="text-brand-600 hover:underline">
                  {r.orderId}
                </Link>
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Warehouse</dt>
              <dd className="font-mono text-xs">{r.warehouseId}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Status</dt>
              <dd>{r.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Lines</dt>
              <dd>{r.lines.length}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Units</dt>
              <dd>{totalUnits}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-[4px] border border-ink-200 bg-white p-4">
          <p className="label-mono mb-2">Lifecycle</p>
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Reserved at</dt>
              <dd className="text-[12px] text-ink-700">{formatDayTime(r.reservedAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Expires at</dt>
              <dd className="text-[12px] text-ink-700">{formatDayTime(r.expiresAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Released at</dt>
              <dd className="text-[12px] text-ink-700">{formatDayTime(r.releasedAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Fulfilled at</dt>
              <dd className="text-[12px] text-ink-700">{formatDayTime(r.fulfilledAt)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-4">
        <p className="label-mono mb-2">Lines</p>
        <TableShell>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th className="text-right">Quantity</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {r.lines.map((line, index) => (
              <tr key={`${line.productId}-${index}`}>
                <Td className="font-medium text-ink-800">{productName(line.productId)}</Td>
                <Td className="text-right">{line.quantity}</Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </div>

      <p className="mt-4 text-xs text-ink-500">
        Release and fulfil are idempotent. A completed reservation must not be processed again.{' '}
        <Link to="/reservations" className="text-brand-600 hover:underline">
          Back to reservations
        </Link>
      </p>
    </div>
  )
}