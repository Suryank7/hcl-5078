import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { useToast } from '../../components/Toast'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  ExportButton,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Textarea,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatCurrency, formatDay } from '../../lib/format'
import { useCategories, useProducts, useSuppliers } from '../../lib/hooks'
import type { Product } from '../../types'

const schema = z.object({
  sku: z.string().min(1, 'SKU is required').max(60),
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(1000).optional(),
  categoryId: z.string().optional(),
  supplierId: z.string().optional(),
  unitPrice: z.coerce.number().min(0, 'Price cannot be negative'),
  reorderLevel: z.coerce.number().int().min(0, 'Reorder level cannot be negative'),
  active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function ProductsPage() {
  const { hasRole } = useAuth()
  const canWrite = hasRole('ADMIN')
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const [page, setPage] = useState(0)
  const [categoryId, setCategoryId] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const products = useProducts({ q, categoryId, page, size: 20 })
  const categories = useCategories()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openCreate = () => {
    setEditing(null)
    reset({ sku: '', name: '', description: '', categoryId: '', supplierId: '', unitPrice: 0, reorderLevel: 0, active: true })
    setModalOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditing(product)
    reset({
      sku: product.sku,
      name: product.name,
      description: product.description ?? '',
      categoryId: product.categoryId ?? '',
      supplierId: product.supplierId ?? '',
      unitPrice: product.unitPrice,
      reorderLevel: product.reorderLevel,
      active: product.active,
    })
    setModalOpen(true)
  }

  const save = useMutation({
    mutationFn: async (values: FormValues) => {
      const body = {
        ...values,
        categoryId: values.categoryId || null,
        supplierId: values.supplierId || null,
      }
      if (editing) {
        return api.put<Product>(`/api/v1/products/${editing.id}`, body)
      }
      return api.post<Product>('/api/v1/products', body)
    },
    onSuccess: () => {
      notify(editing ? 'Product updated.' : 'Product created.')
      setModalOpen(false)
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  const toggleStatus = useMutation({
    mutationFn: (product: Product) =>
      api.patch<Product>(`/api/v1/products/${product.id}/status`, { active: !product.active }),
    onSuccess: () => {
      notify('Product status updated.')
      queryClient.invalidateQueries({ queryKey: ['products'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Products"
        description="Catalogue master data with SKU uniqueness, pricing and reorder levels."
        actions={
          <>
            <ExportButton
              filename="products.csv"
              rows={[
                ['SKU', 'Product', 'Category', 'Unit price', 'Reorder level', 'Status'],
                ...(products.data?.content ?? []).map((product) => [
                  product.sku,
                  product.name,
                  product.categoryName ?? '',
                  product.unitPrice,
                  product.reorderLevel,
                  product.active ? 'ACTIVE' : 'INACTIVE',
                ]),
              ]}
            />
            {canWrite ? <Button onClick={openCreate}>+ Create</Button> : null}
          </>
        }
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {products.data?.totalElements ?? 0} products · all roles read · write actions admin
          </span>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Search by name or SKU"
          value={q}
          onChange={(event) => {
            const next = new URLSearchParams(searchParams)
            if (event.target.value) next.set('q', event.target.value)
            else next.delete('q')
            setSearchParams(next, { replace: true })
            setPage(0)
          }}
          className="sm:max-w-xs"
          aria-label="Search products"
        />
        <Select
          value={categoryId}
          onChange={(event) => {
            setCategoryId(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-52"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {(categories.data?.content ?? []).map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </div>

      {products.isLoading ? <LoadingState /> : null}
      {products.isError ? (
        <ErrorState message={describeError(products.error)} onRetry={() => products.refetch()} />
      ) : null}

      {products.data && products.data.content.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Adjust the filters or create the first product for this catalogue."
          action={canWrite ? <Button onClick={openCreate}>New product</Button> : undefined}
        />
      ) : null}

      {products.data && products.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>SKU</Th>
              <Th>Product</Th>
              <Th>Category</Th>
              <Th className="text-right">Unit price</Th>
              <Th className="text-right">Reorder level</Th>
              <Th>Status</Th>
              <Th>Updated</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {products.data.content.map((product) => (
              <tr key={product.id} className="hover:bg-ink-50/60">
                <Td className="font-mono text-xs">{product.sku}</Td>
                <Td>
                  <Link to={`/products/${product.id}`} className="font-medium text-ink-800 hover:text-brand-600">
                    {product.name}
                  </Link>
                </Td>
                <Td>{product.categoryName ?? '—'}</Td>
                <Td className="text-right">{formatCurrency(product.unitPrice)}</Td>
                <Td className="text-right">{product.reorderLevel}</Td>
                <Td>
                  <Badge tone={product.active ? 'green' : 'slate'}>{product.active ? 'Active' : 'Inactive'}</Badge>
                </Td>
                <Td className="text-[12px] text-ink-500">{formatDay(product.updatedAt)}</Td>
                <Td className="text-right">
                  {canWrite ? (
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" onClick={() => openEdit(product)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => toggleStatus.mutate(product)}
                        disabled={toggleStatus.isPending}
                      >
                        {product.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  ) : (
                    <Link to={`/products/${product.id}`} className="text-sm text-brand-600 hover:underline">
                      View
                    </Link>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {products.data ? (
        <div className="mt-4">
          <Pagination
            page={products.data.page}
            totalPages={products.data.totalPages}
            totalElements={products.data.totalElements}
            onPage={setPage}
          />
        </div>
      ) : null}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit product' : 'New product'}
        description="SKU and name are required. Price and reorder level drive stock alerts."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit((values) => save.mutate(values))} disabled={isSubmitting || save.isPending}>
              {editing ? 'Save changes' : 'Create product'}
            </Button>
          </>
        }
      >
        <form className="space-y-4" noValidate onSubmit={handleSubmit((values) => save.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU" htmlFor="sku" error={errors.sku?.message} required>
              <Input id="sku" {...register('sku')} placeholder="KB-1001" />
            </Field>
            <Field label="Name" htmlFor="name" error={errors.name?.message} required>
              <Input id="name" {...register('name')} placeholder="Wireless Keyboard" />
            </Field>
            <Field label="Category" htmlFor="categoryId">
              <Select id="categoryId" {...register('categoryId')}>
                <option value="">No category</option>
                {(categories.data?.content ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Supplier" htmlFor="supplierId">
              <SupplierSelect register={register('supplierId')} />
            </Field>
            <Field label="Unit price" htmlFor="unitPrice" error={errors.unitPrice?.message} required>
              <Input id="unitPrice" type="number" step="0.01" min="0" {...register('unitPrice')} />
            </Field>
            <Field label="Reorder level" htmlFor="reorderLevel" error={errors.reorderLevel?.message} required>
              <Input id="reorderLevel" type="number" min="0" {...register('reorderLevel')} />
            </Field>
          </div>
          <Field label="Description" htmlFor="description" error={errors.description?.message}>
            <Textarea id="description" {...register('description')} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" {...register('active')} className="h-4 w-4 rounded border-ink-300" />
            Active (available for ordering)
          </label>
        </form>
      </Modal>
    </div>
  )
}

function SupplierSelect({
  register,
}: {
  register: ReturnType<ReturnType<typeof useForm<FormValues>>['register']>
}) {
  const suppliers = useSuppliers()
  return (
    <Select id="supplierId" {...register}>
      <option value="">No supplier</option>
      {(suppliers.data?.content ?? []).map((supplier) => (
        <option key={supplier.id} value={supplier.id}>
          {supplier.name}
        </option>
      ))}
    </Select>
  )
}
