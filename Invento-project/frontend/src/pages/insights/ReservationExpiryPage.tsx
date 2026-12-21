import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatDayTime } from '../../lib/format'
import { useReservations } from '../../lib/hooks'

const tones: Record<string, 'green' | 'blue' | 'slate' | 'red' | 'amber'> = {
  ACTIVE: 'green',
  RELEASED: 'slate',
  FULFILLED: 'blue',
  EXPIRED: 'red',
}

export function ReservationExpiryPage() {
  const [status, setStatus] = useState('ACTIVE')
  const reservations = useReservations({ status, page: 0, size: 50 })

  const active = (reservations.data?.content ?? []).filter((r) => r.status === 'ACTIVE')
  const focus = active[0]

  return (
    <div>
      <PageHeader
        title="Reservation expiry"
        description="Review reservations approaching expiry and automated release history."
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <label className="label-mono mb-1.5 block text-ink-500">Status</label>
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="ACTIVE">Active</option>
            <option value="EXPIRED">Expired (released)</option>
            <option value="RELEASED">Released</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="">All</option>
          </Select>
        </div>
      </div>

      {reservations.isLoading ? <LoadingState /> : null}
      {reservations.isError ? (
        <ErrorState message={describeError(reservations.error)} onRetry={() => reservations.refetch()} />
      ) : null}

      {focus ? (
        <>
          {/* Progress flow */}
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              {['CREATED', 'ACTIVE', 'EXPIRING', 'RELEASED'].map((step, index) => {
                const reached = index <= 1
                return (
                  <div key={step} className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex w-full items-center">
                      {index > 0 ? (
                        <div className={`h-[2px] flex-1 ${index <= 1 ? 'bg-emerald-500' : 'bg-ink-200'}`} />
                      ) : null}
                      <span
                        className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                          reached ? 'bg-emerald-500 text-white' : 'bg-ink-200 text-ink-500'
                        }`}
                      >
                        {index + 1}
                      </span>
                      {index < 3 ? (
                        <div className={`h-[2px] flex-1 ${index < 1 ? 'bg-emerald-500' : 'bg-ink-200'}`} />
                      ) : null}
                    </div>
                    <span className="label-mono">{step}</span>
                  </div>
                )
              })}
            </div>
          </Card>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <p className="label-mono mb-2">Operation details</p>
              <dl className="space-y-2 text-[13px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-500">Reservation</dt>
                  <dd className="font-mono text-xs">{focus.reservationId.slice(0, 8)}…</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-500">Order</dt>
                  <dd>
                    <Link to={`/orders/${focus.orderId}`} className="text-brand-600 hover:underline">
                      {focus.orderId}
                    </Link>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-500">Expires at</dt>
                  <dd className="text-[12px] text-ink-700">{formatDayTime(focus.expiresAt)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-500">Status</dt>
                  <dd>
                    <Badge tone={tones[focus.status] ?? 'slate'}>{focus.status === 'ACTIVE' ? 'Expiring soon' : focus.status}</Badge>
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="border-amber-200 bg-amber-50 p-4">
              <p className="label-mono mb-2 text-amber-700">Business rule</p>
              <p className="text-[13px] text-amber-900">
                Never release fulfilled or cancelled reservations. Expiry release must be safe under concurrency and idempotent.
              </p>
            </Card>
          </div>

          <div className="mt-4 flex gap-2">
            <Button>Confirm action</Button>
            <Button variant="secondary">
              <Link to="/reservations" className="text-inherit no-underline">Back</Link>
            </Button>
          </div>
        </>
      ) : reservations.data && reservations.data.content.length === 0 ? (
        <EmptyState title="No reservations" description="Reservations appear when orders are confirmed." />
      ) : null}

      {reservations.data && reservations.data.content.length > 0 ? (
        <div className="mt-6">
          <p className="label-mono mb-2">Release history</p>
          <TableShell>
            <thead>
              <tr>
                <Th>Reservation</Th>
                <Th>Order</Th>
                <Th>Status</Th>
                <Th className="text-right">Units</Th>
                <Th>Reserved</Th>
                <Th>Expires</Th>
                <Th>Released</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {reservations.data.content.map((reservation) => (
                <tr key={reservation.reservationId}>
                  <Td className="font-mono text-xs">
                    <Link to={`/reservations/${reservation.reservationId}`} className="text-brand-600 hover:underline">
                      {reservation.reservationId.slice(0, 8)}…
                    </Link>
                  </Td>
                  <Td>
                    <Link to={`/orders/${reservation.orderId}`} className="text-brand-600 hover:underline">
                      {reservation.orderId}
                    </Link>
                  </Td>
                  <Td>
                    <Badge tone={tones[reservation.status] ?? 'slate'}>{reservation.status}</Badge>
                  </Td>
                  <Td className="text-right">
                    {reservation.lines.reduce((total, line) => total + line.quantity, 0)}
                  </Td>
                  <Td className="whitespace-nowrap text-[12px] text-ink-500">
                    {formatDayTime(reservation.reservedAt)}
                  </Td>
                  <Td className="whitespace-nowrap text-[12px] text-ink-500">
                    {formatDayTime(reservation.expiresAt)}
                  </Td>
                  <Td className="whitespace-nowrap text-[12px] text-ink-500">
                    {formatDayTime(reservation.releasedAt)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </div>
      ) : null}
    </div>
  )
}