import { useState } from 'react'
import {
  Badge,
  EmptyState,
  ErrorState,
  ExportButton,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatDayTime } from '../../lib/format'
import { useMovements, useWarehouses } from '../../lib/hooks'

const movementTones: Record<string, 'green' | 'amber' | 'blue' | 'slate'> = {
  RECEIVE: 'green',
  ADJUSTMENT: 'amber',
  ISSUE: 'blue',
  RETURN: 'slate',
}

export function MovementsPage() {
  const [type, setType] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [page, setPage] = useState(0)
  const warehouses = useWarehouses()
  const movements = useMovements({ type, warehouseId, page, size: 25 })

  return (
    <div>
      <PageHeader
        title="Stock movements"
        description="Append-only physical stock movement ledger."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {movements.data?.totalElements ?? 0} ledger entries · newest first
          </span>
        }
        actions={
          <ExportButton
            filename="stock-movements.csv"
            rows={[
              ['Date', 'Type', 'SKU', 'Product', 'Quantity', 'Reference', 'Actor'],
              ...(movements.data?.content ?? []).map((movement) => [
                movement.createdAt,
                movement.movementType,
                movement.sku ?? '',
                movement.productName ?? movement.productId,
                movement.quantity,
                movement.referenceId ?? movement.reason ?? '',
                movement.performedByName ?? movement.performedBy,
              ]),
            ]}
          />
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Select value={type} onChange={(event) => { setType(event.target.value); setPage(0) }} className="sm:max-w-48" aria-label="Filter by movement type">
          <option value="">All movement types</option>
          <option value="RECEIVE">Receive</option>
          <option value="ADJUSTMENT">Adjustment</option>
          <option value="ISSUE">Issue</option>
          <option value="RETURN">Return</option>
        </Select>
        <Select value={warehouseId} onChange={(event) => { setWarehouseId(event.target.value); setPage(0) }} className="sm:max-w-56" aria-label="Filter by warehouse">
          <option value="">All warehouses</option>
          {(warehouses.data?.content ?? []).map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} · {warehouse.name}
            </option>
          ))}
        </Select>
      </div>

      {movements.isLoading ? <LoadingState /> : null}
      {movements.isError ? (
        <ErrorState message={describeError(movements.error)} onRetry={() => movements.refetch()} />
      ) : null}
      {movements.data && movements.data.content.length === 0 ? (
        <EmptyState title="No movements found" description="Receipts, adjustments and shipments appear here." />
      ) : null}

      {movements.data && movements.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Product</Th>
              <Th className="text-right">Qty</Th>
              <Th>Reference</Th>
              <Th>Reason</Th>
              <Th>Actor</Th>
              <Th>When</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {movements.data.content.map((movement) => (
              <tr key={movement.id}>
                <Td>
                  <Badge tone={movementTones[movement.movementType] ?? 'slate'}>{movement.movementType}</Badge>
                </Td>
                <Td>
                  {movement.productName ?? movement.productId}
                  <p className="font-mono text-xs text-ink-500">{movement.sku}</p>
                </Td>
                <Td className="text-right">{movement.quantity}</Td>
                <Td className="text-xs text-ink-600">{movement.referenceId ?? movement.referenceType ?? '—'}</Td>
                <Td className="max-w-xs whitespace-normal text-xs text-ink-600">{movement.reason ?? '—'}</Td>
                <Td className="text-xs">{movement.performedByName ?? movement.performedBy}</Td>
                <Td className="whitespace-nowrap text-[12px] text-ink-500">
                  {formatDayTime(movement.createdAt)}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {movements.data ? (
        <div className="mt-4">
          <Pagination
            page={movements.data.page}
            totalPages={movements.data.totalPages}
            totalElements={movements.data.totalElements}
            pageSize={25}
            onPage={setPage}
          />
        </div>
      ) : null}
    </div>
  )
}
