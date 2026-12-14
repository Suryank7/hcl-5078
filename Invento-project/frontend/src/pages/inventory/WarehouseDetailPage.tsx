import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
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
} from '../../components/ui'
import { describeError } from '../../lib/api'
import { formatCurrency, formatDateTime, formatNumber } from '../../lib/format'
import { useInventory, useMovements, useWarehouses } from '../../lib/hooks'

export function WarehouseDetailPage() {
  const { warehouseId } = useParams<{ warehouseId: string }>()
  const warehouses = useWarehouses()
  const inventory = useInventory({ warehouseId, size: 100 })
  const movements = useMovements({ warehouseId, size: 10 })
  const [tab, setTab] = useState('Details')

  if (warehouses.isLoading) return <LoadingState label="Loading warehouse…" />
  if (warehouses.isError) {
    return (
      <ErrorState message={describeError(warehouses.error)} onRetry={() => warehouses.refetch()} />
    )
  }

  const warehouse = (warehouses.data?.content ?? []).find((entry) => entry.id === warehouseId)
  if (!warehouse) {
    return (
      <EmptyState
        title="Warehouse not found"
        description="This warehouse code does not exist. Open the warehouse register to continue."
        action={
          <Link to="/warehouses">
            <Button variant="secondary">Warehouse register</Button>
          </Link>
        }
      />
    )
  }

  const balances = inventory.data?.content ?? []
  const onHand = balances.reduce((total, balance) => total + balance.onHandQty, 0)
  const reserved = balances.reduce((total, balance) => total + balance.reservedQty, 0)
  const value = balances.reduce(
    (total, balance) => total + balance.onHandQty * (balance.unitPrice ?? 0),
    0,
  )
  const lowStock = balances.filter((balance) => balance.lowStock)

  return (
    <div>
      <PageHeader
        title={warehouse.name}
        description={`${warehouse.code} · ${warehouse.address ?? 'No address recorded'} · ${warehouse.active ? 'Active warehouse' : 'Inactive warehouse'}.`}
        status={
          <Badge tone={warehouse.active ? 'green' : 'slate'}>
            {warehouse.active ? 'Active' : 'Inactive'}
          </Badge>
        }
        actions={
          <Link to="/inventory/receipts">
            <Button variant="secondary">Receive stock</Button>
          </Link>
        }
      />

      <StatStrip
        items={[
          { label: 'SKU count', value: formatNumber(balances.length), hint: 'Balances held here' },
          { label: 'On hand', value: formatNumber(onHand), hint: `${formatNumber(reserved)} reserved` },
          { label: 'Inventory value', value: formatCurrency(value), hint: 'On-hand × unit price' },
          { label: 'Low stock', value: formatNumber(lowStock.length), hint: 'At or below reorder level' },
        ]}
      />

      <div className="mt-4">
        <SectionTabs tabs={['Details', 'Related records']} active={tab} onChange={setTab} />
      </div>

      {tab === 'Details' ? (
        <Card className="mt-3 px-4 py-4">
          <p className="label-mono">Warehouse record</p>
          <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Warehouse code', warehouse.code],
              ['Warehouse name', warehouse.name],
              ['Address', warehouse.address ?? '—'],
              ['Status', warehouse.active ? 'Active' : 'Inactive'],
              ['Created', formatDateTime(warehouse.createdAt)],
              ['Updated', formatDateTime(warehouse.updatedAt)],
            ].map(([label, valueText]) => (
              <div key={String(label)}>
                <dt className="label-mono">{label}</dt>
                <dd className="mt-1 text-[13px] text-ink-800">{valueText}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-ink-100 pt-3 text-[11px] text-ink-400">
            Stock value uses the current catalogue price. Available quantity is always derived as
            on-hand minus reserved.
          </p>
        </Card>
      ) : (
        <div className="mt-3 space-y-3">
          {inventory.isLoading ? <LoadingState /> : null}
          {balances.length === 0 && !inventory.isLoading ? (
            <EmptyState
              title="No balances in this warehouse"
              description="Receive stock for a product to create the first balance."
              action={
                <Link to="/inventory/receipts">
                  <Button>Receive stock</Button>
                </Link>
              }
            />
          ) : (
            <>
              <TableShell>
                <thead>
                  <tr>
                    <Th>SKU</Th>
                    <Th>Product</Th>
                    <Th className="text-right">On hand</Th>
                    <Th className="text-right">Reserved</Th>
                    <Th className="text-right">Available</Th>
                    <Th>Health</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {balances.map((balance) => (
                    <tr key={balance.id} className="hover:bg-ink-50/70">
                      <Td className="font-mono text-[11px] text-ink-500">{balance.sku}</Td>
                      <Td>
                        <Link
                          to={`/inventory/${balance.productId}`}
                          className="font-medium text-ink-800 hover:text-brand-700"
                        >
                          {balance.productName ?? balance.productId}
                        </Link>
                      </Td>
                      <Td className="num text-right">{balance.onHandQty}</Td>
                      <Td className="num text-right">{balance.reservedQty}</Td>
                      <Td className="num text-right font-medium">{balance.availableQty}</Td>
                      <Td>
                        <Badge tone={balance.lowStock ? 'amber' : 'green'}>
                          {balance.lowStock ? 'Low stock' : 'Healthy'}
                        </Badge>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>

              <div>
                <p className="label-mono mb-2">Recent movements</p>
                <TableShell>
                  <thead>
                    <tr>
                      <Th>Date</Th>
                      <Th>Movement</Th>
                      <Th className="text-right">Qty</Th>
                      <Th>Reference</Th>
                      <Th>Actor</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {(movements.data?.content ?? []).map((movement) => (
                      <tr key={movement.id}>
                        <Td className="font-mono text-[11px] text-ink-500">
                          {formatDateTime(movement.createdAt)}
                        </Td>
                        <Td>
                          <Badge
                            tone={
                              movement.movementType === 'ISSUE'
                                ? 'blue'
                                : movement.movementType === 'ADJUSTMENT'
                                  ? 'amber'
                                  : 'green'
                            }
                          >
                            {movement.movementType}
                          </Badge>
                        </Td>
                        <Td className="num text-right">{movement.quantity}</Td>
                        <Td className="text-ink-600">{movement.referenceId ?? '—'}</Td>
                        <Td className="text-ink-600">
                          {movement.performedByName ?? movement.performedBy}
                        </Td>
                      </tr>
                    ))}
                    {(movements.data?.content.length ?? 0) === 0 ? (
                      <tr>
                        <Td className="py-6 text-center text-ink-400">No movements recorded.</Td>
                        <Td /><Td /><Td /><Td />
                      </tr>
                    ) : null}
                  </tbody>
                </TableShell>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
