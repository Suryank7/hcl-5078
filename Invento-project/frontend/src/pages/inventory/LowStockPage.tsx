import { Link } from 'react-router-dom'
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { useState } from 'react'
import { describeError } from '../../lib/api'
import { useInventory } from '../../lib/hooks'

export function LowStockPage() {
  const [page, setPage] = useState(0)
  const inventory = useInventory({ lowStock: true, page, size: 25 })

  return (
    <div>
      <PageHeader
        title="Low-stock alerts"
        description="Products whose available quantity is at or below the configured reorder level."
      />

      {inventory.isLoading ? <LoadingState /> : null}
      {inventory.isError ? (
        <ErrorState message={describeError(inventory.error)} onRetry={() => inventory.refetch()} />
      ) : null}
      {inventory.data && inventory.data.content.length === 0 ? (
        <EmptyState
          title="No low-stock items"
          description="Every product currently has more available stock than its reorder level."
        />
      ) : null}

      {inventory.data && inventory.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th>Warehouse</Th>
              <Th className="text-right">Available</Th>
              <Th className="text-right">Reorder level</Th>
              <Th className="text-right">On hand</Th>
              <Th className="text-right">Reserved</Th>
              <Th>State</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inventory.data.content.map((balance) => (
              <tr key={balance.id}>
                <Td>
                  <Link to={`/inventory/${balance.productId}`} className="font-medium text-slate-800 hover:text-brand-600">
                    {balance.productName ?? balance.productId}
                  </Link>
                  <p className="font-mono text-xs text-slate-500">{balance.sku}</p>
                </Td>
                <Td>{balance.warehouseName}</Td>
                <Td className="text-right font-medium text-amber-700">{balance.availableQty}</Td>
                <Td className="text-right">{balance.reorderLevel ?? '—'}</Td>
                <Td className="text-right">{balance.onHandQty}</Td>
                <Td className="text-right">{balance.reservedQty}</Td>
                <Td>
                  <Badge tone="amber">Low</Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {inventory.data ? (
        <div className="mt-4">
          <Pagination
            page={inventory.data.page}
            totalPages={inventory.data.totalPages}
            totalElements={inventory.data.totalElements}
            onPage={setPage}
          />
        </div>
      ) : null}
    </div>
  )
}
