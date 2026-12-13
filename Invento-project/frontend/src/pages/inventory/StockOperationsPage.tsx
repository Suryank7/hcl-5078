import { useState } from 'react'
import { useForm, type UseFormRegisterReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useToast } from '../../components/Toast'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { useProducts, useWarehouses } from '../../lib/hooks'
import type { Availability } from '../../types'

function useProductOptions() {
  const products = useProducts({ size: 100, active: true })
  return products.data?.content ?? []
}

function ProductSelect({ registration }: { registration: UseFormRegisterReturn }) {
  const products = useProductOptions()
  return (
    <Select {...registration}>
      <option value="">Select a product</option>
      {products.map((product) => (
        <option key={product.id} value={product.id}>
          {product.sku} · {product.name}
        </option>
      ))}
    </Select>
  )
}

function ResultCard({ availability }: { availability: Availability | null }) {
  if (!availability) return null
  return (
    <Card className="mt-6 p-5">
      <h2 className="text-sm font-semibold text-slate-900">Updated availability</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        {[
          ['On hand', availability.onHandQty],
          ['Reserved', availability.reservedQty],
          ['Available', availability.availableQty],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
          </div>
        ))}
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">State</p>
          <p className="mt-2">
            <Badge tone={availability.lowStock ? 'amber' : 'green'}>
              {availability.lowStock ? 'Low stock' : 'Healthy'}
            </Badge>
          </p>
        </div>
      </div>
      <Link
        to={`/inventory/${availability.productId}`}
        className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline"
      >
        Open product inventory
      </Link>
    </Card>
  )
}

const receiptSchema = z.object({
  warehouseId: z.string().min(1, 'Select a warehouse'),
  productId: z.string().min(1, 'Select a product'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
  reference: z.string().max(80).optional(),
  notes: z.string().max(500).optional(),
})

type ReceiptValues = z.infer<typeof receiptSchema>

export function ReceiptsPage() {
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const warehouses = useWarehouses(true)
  const [result, setResult] = useState<Availability | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<ReceiptValues>({ resolver: zodResolver(receiptSchema) })

  const receive = useMutation({
    mutationFn: (values: ReceiptValues) => api.post<Availability>('/api/v1/inventory/receipts', values),
    onSuccess: (availability) => {
      notify('Stock received. A RECEIVE movement was recorded.')
      setResult(availability)
      reset({ warehouseId: '', productId: '', quantity: 1, reference: '', notes: '' })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['movements'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Receive stock"
        description="Increase physical stock. Every receipt writes an auditable RECEIVE movement."
      />
      <Card className="max-w-2xl p-6">
        <form className="space-y-4" onSubmit={handleSubmit((values) => receive.mutate(values))} noValidate>
          <Field label="Warehouse" error={formState.errors.warehouseId?.message} required>
            <Select {...register('warehouseId')}>
              <option value="">Select a warehouse</option>
              {(warehouses.data?.content ?? []).map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} · {warehouse.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Product" error={formState.errors.productId?.message} required>
            <ProductSelect registration={register('productId')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quantity" error={formState.errors.quantity?.message} required>
              <Input type="number" min={1} {...register('quantity')} />
            </Field>
            <Field label="Reference" hint="For example a goods receipt note number">
              <Input {...register('reference')} placeholder="GRN-2026-0042" />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea {...register('notes')} />
          </Field>
          <Button type="submit" disabled={receive.isPending}>
            {receive.isPending ? <Spinner className="border-white/40 border-t-white" /> : null}
            Receive stock
          </Button>
        </form>
      </Card>
      <ResultCard availability={result} />
    </div>
  )
}

const adjustmentSchema = z.object({
  warehouseId: z.string().min(1, 'Select a warehouse'),
  productId: z.string().min(1, 'Select a product'),
  quantityDelta: z.coerce
    .number()
    .int()
    .refine((value) => value !== 0, 'Use a positive or negative non-zero quantity'),
  reason: z.string().min(3, 'A reason is required for every adjustment').max(500),
})

type AdjustmentValues = z.infer<typeof adjustmentSchema>

export function AdjustmentsPage() {
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const warehouses = useWarehouses(true)
  const [result, setResult] = useState<Availability | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<AdjustmentValues>({
    resolver: zodResolver(adjustmentSchema),
  })

  const adjust = useMutation({
    mutationFn: (values: AdjustmentValues) => api.post<Availability>('/api/v1/inventory/adjustments', values),
    onSuccess: (availability) => {
      notify('Adjustment recorded with an audit movement.')
      setResult(availability)
      reset({ warehouseId: '', productId: '', quantityDelta: 0, reason: '' })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      queryClient.invalidateQueries({ queryKey: ['movements'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Adjust stock"
        description="Correct physical stock with a mandatory reason. Adjustments cannot go below reserved stock."
      />
      <Card className="max-w-2xl p-6">
        <form className="space-y-4" onSubmit={handleSubmit((values) => adjust.mutate(values))} noValidate>
          <Field label="Warehouse" error={formState.errors.warehouseId?.message} required>
            <Select {...register('warehouseId')}>
              <option value="">Select a warehouse</option>
              {(warehouses.data?.content ?? []).map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} · {warehouse.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Product" error={formState.errors.productId?.message} required>
            <ProductSelect registration={register('productId')} />
          </Field>
          <Field
            label="Quantity change"
            hint="Use a negative value to reduce stock (for example -3 for damage)."
            error={formState.errors.quantityDelta?.message}
            required
          >
            <Input type="number" step={1} {...register('quantityDelta')} />
          </Field>
          <Field label="Reason" error={formState.errors.reason?.message} required>
            <Textarea {...register('reason')} placeholder="Cycle count correction" />
          </Field>
          <Button type="submit" disabled={adjust.isPending}>
            {adjust.isPending ? <Spinner className="border-white/40 border-t-white" /> : null}
            Record adjustment
          </Button>
        </form>
      </Card>
      <ResultCard availability={result} />
    </div>
  )
}
