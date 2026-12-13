import { Link, useParams } from 'react-router-dom'
import { Badge, Card, EmptyState, ErrorState, LoadingState, PageHeader, TableShell, Td, Th } from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { useInventory, useProduct, useWarehouses } from '../../lib/hooks'

export function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>()
  const product = useProduct(productId)
  const inventory = useInventory({ productId, size: 50 })
  const warehouses = useWarehouses()

  if (product.isLoading) return <LoadingState />
  if (product.isError) return <ErrorState message={describeError(product.error)} onRetry={() => product.refetch()} />
  if (!product.data) return <EmptyState title="Product not found" />

  const warehouseNames = new Map((warehouses.data?.content ?? []).map((w) => [w.id, w.name]))
  const balances = inventory.data?.content ?? []
  const folder = (warehouseId: string) => balances.filter((balance) => balance.warehouseId === warehouseId)

  return (
    <div>
      <PageHeader
        title={product.data.name}
        description={`SKU ${product.data.sku}`}
        actions={
          <Link to="/inventory" className="text-sm font-medium text-brand-600 hover:underline">
            Back to stock overview
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Catalogue record</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Status</dt>
              <dd className="mt-1">
                <Badge tone={product.data.active ? 'green' : 'slate'}>
                  {product.data.active ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Category</dt>
              <dd className="mt-1 text-sm text-slate-800">{product.data.categoryName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Supplier</dt>
              <dd className="mt-1 text-sm text-slate-800">{product.data.supplierName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Unit price</dt>
              <dd className="mt-1 text-sm text-slate-800">{formatCurrency(product.data.unitPrice)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Reorder level</dt>
              <dd className="mt-1 text-sm text-slate-800">{product.data.reorderLevel}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Last updated</dt>
              <dd className="mt-1 text-sm text-slate-800">{formatDateTime(product.data.updatedAt)}</dd>
            </div>
          </dl>
          {product.data.description ? (
            <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{product.data.description}</p>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Stock summary</h2>
          <p className="mt-3 text-sm text-slate-600">
            {balances.length === 0
              ? 'This product has no stock balance yet. Receive stock to start tracking it.'
              : `${balances.length} warehouse balance(s) recorded.`}
          </p>
          <Link to={`/inventory/${product.data.id}`} className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
            Open inventory details
          </Link>
        </Card>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">Stock by warehouse</h2>
        {inventory.isLoading ? <LoadingState /> : null}
        {balances.length === 0 && !inventory.isLoading ? (
          <EmptyState title="No stock balances" description="Receive stock for this product in a warehouse." />
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>Warehouse</Th>
                <Th className="text-right">On hand</Th>
                <Th className="text-right">Reserved</Th>
                <Th className="text-right">Available</Th>
                <Th className="text-right">Reorder level</Th>
                <Th>State</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {balances.map((balance) => (
                <tr key={balance.id}>
                  <Td>{warehouseNames.get(balance.warehouseId) ?? balance.warehouseName ?? folder(balance.warehouseId)[0]?.warehouseId}</Td>
                  <Td className="text-right">{balance.onHandQty}</Td>
                  <Td className="text-right">{balance.reservedQty}</Td>
                  <Td className="text-right font-medium">{balance.availableQty}</Td>
                  <Td className="text-right">{balance.reorderLevel ?? '—'}</Td>
                  <Td>
                    <Badge tone={balance.lowStock ? 'amber' : 'green'}>
                      {balance.lowStock ? 'Low stock' : 'Healthy'}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </div>
    </div>
  )
}
