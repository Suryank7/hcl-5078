import { Link, useParams } from 'react-router-dom'
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { useInventory, useMovements, useProduct } from '../../lib/hooks'

export function InventoryDetailPage() {
  const { productId } = useParams<{ productId: string }>()
  const product = useProduct(productId)
  const inventory = useInventory({ productId, size: 50 })
  const movements = useMovements({ productId, size: 15 })

  if (product.isLoading || inventory.isLoading) return <LoadingState />
  if (product.isError) return <ErrorState message={describeError(product.error)} onRetry={() => product.refetch()} />

  const balances = inventory.data?.content ?? []
  const totals = balances.reduce(
    (accumulator, balance) => ({
      onHand: accumulator.onHand + balance.onHandQty,
      reserved: accumulator.reserved + balance.reservedQty,
      available: accumulator.available + balance.availableQty,
      value: accumulator.value + balance.onHandQty * (balance.unitPrice ?? 0),
    }),
    { onHand: 0, reserved: 0, available: 0, value: 0 },
  )

  return (
    <div>
      <PageHeader
        title={product.data?.name ?? 'Inventory details'}
        description={`Product ${product.data?.sku ?? productId}`}
        actions={
          <Link to="/inventory" className="text-sm font-medium text-brand-600 hover:underline">
            Back to stock overview
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['On hand', totals.onHand],
          ['Reserved', totals.reserved],
          ['Available', totals.available],
          ['Stock value', formatCurrency(totals.value)],
        ].map(([label, value]) => (
          <Card key={String(label)} className="p-5">
            <p className="text-xs uppercase tracking-wide text-ink-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink-900">{value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Balances per warehouse</h2>
          {balances.length === 0 ? (
            <EmptyState title="No balances" description="This product has no stock recorded yet." />
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>Warehouse</Th>
                  <Th className="text-right">On hand</Th>
                  <Th className="text-right">Reserved</Th>
                  <Th className="text-right">Available</Th>
                  <Th>State</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {balances.map((balance) => (
                  <tr key={balance.id}>
                    <Td>
                      {balance.warehouseCode}
                      <p className="text-xs text-ink-500">{balance.warehouseName}</p>
                    </Td>
                    <Td className="text-right">{balance.onHandQty}</Td>
                    <Td className="text-right">{balance.reservedQty}</Td>
                    <Td className="text-right font-medium">{balance.availableQty}</Td>
                    <Td>
                      <Badge tone={balance.lowStock ? 'amber' : 'green'}>
                        {balance.lowStock ? 'Low' : 'Healthy'}
                      </Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </div>

        <div className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-ink-900">Recent movements</h2>
          {movements.isLoading ? <LoadingState /> : null}
          {movements.data && movements.data.content.length === 0 ? (
            <EmptyState title="No movements" description="Receipts, adjustments and shipments will appear here." />
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>Type</Th>
                  <Th className="text-right">Qty</Th>
                  <Th>Reference</Th>
                  <Th>By</Th>
                  <Th>When</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(movements.data?.content ?? []).map((movement) => (
                  <tr key={movement.id}>
                    <Td>
                      <Badge tone={movement.movementType === 'ISSUE' ? 'blue' : movement.movementType === 'ADJUSTMENT' ? 'amber' : 'green'}>
                        {movement.movementType}
                      </Badge>
                    </Td>
                    <Td className="text-right">{movement.quantity}</Td>
                    <Td className="text-xs text-ink-600">{movement.referenceId ?? movement.reason ?? '—'}</Td>
                    <Td className="text-xs">{movement.performedByName ?? movement.performedBy}</Td>
                    <Td className="text-xs text-ink-500">{formatDateTime(movement.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </div>
      </div>
    </div>
  )
}
