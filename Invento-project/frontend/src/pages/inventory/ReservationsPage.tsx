import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatDateTime, shortId } from '../../lib/format'
import { useReservations } from '../../lib/hooks'

const tones: Record<string, 'green' | 'blue' | 'slate' | 'red'> = {
  ACTIVE: 'green',
  RELEASED: 'slate',
  FULFILLED: 'blue',
  EXPIRED: 'red',
}

export function ReservationsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const reservations = useReservations({ status, page, size: 20 })

  return (
    <div>
      <PageHeader
        title="Stock reservations"
        description="Stock committed to orders but not yet shipped. Reservations are released on cancellation and expire automatically."
      />

      <div className="mb-4">
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-48"
          aria-label="Filter reservations by status"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="RELEASED">Released</option>
          <option value="FULFILLED">Fulfilled</option>
          <option value="EXPIRED">Expired</option>
        </Select>
      </div>

      {reservations.isLoading ? <LoadingState /> : null}
      {reservations.isError ? (
        <ErrorState message={describeError(reservations.error)} onRetry={() => reservations.refetch()} />
      ) : null}
      {reservations.data && reservations.data.content.length === 0 ? (
        <EmptyState title="No reservations" description="Reservations appear when orders are confirmed." />
      ) : null}

      {reservations.data && reservations.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Reservation</Th>
              <Th>Order</Th>
              <Th>Status</Th>
              <Th className="text-right">Lines</Th>
              <Th className="text-right">Units</Th>
              <Th>Reserved</Th>
              <Th>Expires</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reservations.data.content.map((reservation) => (
              <tr key={reservation.reservationId}>
                <Td className="font-mono text-xs">{shortId(reservation.reservationId)}</Td>
                <Td>{reservation.orderId}</Td>
                <Td>
                  <Badge tone={tones[reservation.status] ?? 'slate'}>{reservation.status}</Badge>
                </Td>
                <Td className="text-right">{reservation.lines.length}</Td>
                <Td className="text-right">
                  {reservation.lines.reduce((total, line) => total + line.quantity, 0)}
                </Td>
                <Td className="text-xs text-slate-500">{formatDateTime(reservation.reservedAt)}</Td>
                <Td className="text-xs text-slate-500">{formatDateTime(reservation.expiresAt)}</Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {reservations.data ? (
        <div className="mt-4">
          <Pagination
            page={reservations.data.page}
            totalPages={reservations.data.totalPages}
            totalElements={reservations.data.totalElements}
            onPage={setPage}
          />
        </div>
      ) : null}

      <p className="mt-4 text-xs text-slate-500">
        Need the order for a reservation? Open <Link to="/orders" className="text-brand-600 hover:underline">Orders</Link>.
      </p>
    </div>
  )
}
