import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Badge,
  Button,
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
import { describeError } from '../../lib/api'
import { formatCurrency, formatDayTime } from '../../lib/format'
import { useInventory, useWarehouses } from '../../lib/hooks'

export function InventoryPage() {
  const [warehouseId, setWarehouseId] = useState('')
  const [q, setQ] = useState('')
  const [lowStock, setLowStock] = useState(false)
  const [page, setPage] = useState(0)

  const warehouses = useWarehouses()
  const inventory = useInventory({ warehouseId, lowStock, page, size: 20 })

  const content = (inventory.data?.content ?? []).filter((balance) => {
    if (!q) return true
    const term = q.toLowerCase()
    return (
      (balance.productName ?? '').toLowerCase().includes(term) || (balance.sku ?? '').toLowerCase().includes(term)
    )
  })

  return (
    <div>
      <PageHeader
        title="Stock overview"
        description="On-hand, reserved and available quantities per product and warehouse."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {inventory.data?.totalElements ?? 0}{' '}
            {(inventory.data?.totalElements ?? 0) === 1 ? 'stock balance' : 'stock balances'} · all
            warehouses
          </span>
        }
        actions={
          <div className="flex gap-2">
            <Link to="/inventory/receipts">
              <Button variant="secondary">Receive stock</Button>
            </Link>
            <Link to="/inventory/adjustments">
              <Button variant="secondary">Adjust stock</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          placeholder="Filter by product or SKU"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          className="sm:max-w-xs"
          aria-label="Filter balances by product"
        />
        <Select
          value={warehouseId}
          onChange={(event) => {
            setWarehouseId(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-56"
          aria-label="Filter by warehouse"
        >
          <option value="">All warehouses</option>
          {(warehouses.data?.content ?? []).map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} · {warehouse.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(event) => {
              setLowStock(event.target.checked)
              setPage(0)
            }}
            className="h-4 w-4 rounded border-ink-300"
          />
          Low stock only
        </label>
      </div>

      {inventory.isLoading ? <LoadingState /> : null}
      {inventory.isError ? (
        <ErrorState message={describeError(inventory.error)} onRetry={() => inventory.refetch()} />
      ) : null}

      {inventory.data && content.length === 0 ? (
        <EmptyState
          title="No stock balances"
          description="Receive stock for a product to create a balance for this warehouse."
        />
      ) : null}

      {content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th>Warehouse</Th>
              <Th className="text-right">On hand</Th>
              <Th className="text-right">Reserved</Th>
              <Th className="text-right">Available</Th>
              <Th className="text-right">Value</Th>
              <Th>State</Th>
              <Th>Updated</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {content.map((balance) => (
              <tr key={balance.id} className="hover:bg-ink-50/60">
                <Td>
                  <Link to={`/inventory/${balance.productId}`} className="font-medium text-ink-800 hover:text-brand-600">
                    {balance.productName ?? balance.productId}
                  </Link>
                  <p className="font-mono text-xs text-ink-500">{balance.sku}</p>
                </Td>
                <Td>
                  {balance.warehouseCode ?? '—'}
                  <p className="text-xs text-ink-500">{balance.warehouseName}</p>
                </Td>
                <Td className="text-right">{balance.onHandQty}</Td>
                <Td className="text-right">{balance.reservedQty}</Td>
                <Td className="text-right font-medium">{balance.availableQty}</Td>
                <Td className="text-right">
                  {formatCurrency(balance.onHandQty * (balance.unitPrice ?? 0))}
                </Td>
                <Td>
                  <Badge tone={balance.lowStock ? 'amber' : 'green'}>
                    {balance.lowStock ? 'Low' : 'Healthy'}
                  </Badge>
                </Td>
                <Td className="whitespace-nowrap text-[12px] text-ink-500">
                  {formatDayTime(balance.updatedAt)}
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
            pageSize={20}
            onPage={setPage}
          />
        </div>
      ) : null}
    </div>
  )
}
