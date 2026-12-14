import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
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
import { formatCurrency, formatDateTime } from '../../lib/format'
import { useProducts, useSuppliers } from '../../lib/hooks'

export function SupplierDetailPage() {
  const { supplierId } = useParams<{ supplierId: string }>()
  const { hasRole } = useAuth()
  const suppliers = useSuppliers()
  const products = useProducts({ size: 100 })
  const [tab, setTab] = useState('Details')

  if (suppliers.isLoading) return <LoadingState label="Loading supplier…" />
  if (suppliers.isError) {
    return <ErrorState message={describeError(suppliers.error)} onRetry={() => suppliers.refetch()} />
  }

  const supplier = (suppliers.data?.content ?? []).find((entry) => entry.id === supplierId)
  if (!supplier) {
    return (
      <EmptyState
        title="Supplier not found"
        description="This supplier code does not exist. Open the supplier register to continue."
        action={
          <Link to="/suppliers">
            <Button variant="secondary">Supplier register</Button>
          </Link>
        }
      />
    )
  }

  const linked = (products.data?.content ?? []).filter((product) => product.supplierId === supplier.id)

  return (
    <div>
      <PageHeader
        title={supplier.name}
        description={`${supplier.supplierCode} · ${supplier.active ? 'Active supplier' : 'Inactive supplier'} · ${linked.length} linked product(s).`}
        status={
          <Badge tone={supplier.active ? 'green' : 'slate'}>
            {supplier.active ? 'Active' : 'Inactive'}
          </Badge>
        }
        actions={
          hasRole('ADMIN') ? (
            <Link to="/suppliers">
              <Button variant="secondary">Manage suppliers</Button>
            </Link>
          ) : undefined
        }
      />

      <StatStrip
        items={[
          { label: 'Contact', value: supplier.email ?? '—', hint: 'Primary email' },
          { label: 'Phone', value: supplier.phone ?? '—', hint: 'Contact number' },
          { label: 'Linked SKUs', value: linked.length, hint: 'Catalogue products' },
          {
            label: 'Catalogue value',
            value: formatCurrency(linked.reduce((total, product) => total + product.unitPrice, 0)),
            hint: 'Sum of unit prices',
          },
        ]}
      />

      <div className="mt-4">
        <SectionTabs tabs={['Details', 'Related records']} active={tab} onChange={setTab} />
      </div>

      {tab === 'Details' ? (
        <Card className="mt-3 px-4 py-4">
          <p className="label-mono">Supplier record</p>
          <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Supplier code', supplier.supplierCode],
              ['Supplier name', supplier.name],
              ['Email', supplier.email ?? '—'],
              ['Phone', supplier.phone ?? '—'],
              ['Address', supplier.address ?? '—'],
              ['Status', supplier.active ? 'Active' : 'Inactive'],
              ['Created', formatDateTime(supplier.createdAt)],
              ['Updated', formatDateTime(supplier.updatedAt)],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt className="label-mono">{label}</dt>
                <dd className="mt-1 text-[13px] text-ink-800">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-ink-100 pt-3 text-[11px] text-ink-400">
            Supplier updates record the actor and timestamp. Read access is available to authorised
            roles only.
          </p>
        </Card>
      ) : (
        <div className="mt-3">
          {linked.length === 0 ? (
            <EmptyState
              title="No linked products"
              description="Products that reference this supplier appear here."
            />
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>SKU</Th>
                  <Th>Product</Th>
                  <Th>Category</Th>
                  <Th className="text-right">Unit price</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {linked.map((product) => (
                  <tr key={product.id} className="hover:bg-ink-50/70">
                    <Td className="font-mono text-[11px] text-ink-500">{product.sku}</Td>
                    <Td>
                      <Link
                        to={`/products/${product.id}`}
                        className="font-medium text-ink-800 hover:text-brand-700"
                      >
                        {product.name}
                      </Link>
                    </Td>
                    <Td className="text-ink-600">{product.categoryName ?? '—'}</Td>
                    <Td className="num text-right">{formatCurrency(product.unitPrice)}</Td>
                    <Td>
                      <Badge tone={product.active ? 'green' : 'slate'}>
                        {product.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </div>
      )}
    </div>
  )
}
