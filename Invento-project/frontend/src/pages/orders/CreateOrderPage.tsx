import { useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../components/Toast'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Spinner,
} from '../../components/ui'
import { ApiError, api, describeError } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { useInventory, useProducts, useWarehouses } from '../../lib/hooks'
import type { Order } from '../../types'

interface Line {
  productId: string
  quantity: number
}

interface Shortage {
  productId: string
  requested: number
  available: number
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `create-order-${crypto.randomUUID()}`
  }
  return `create-order-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function CreateOrderPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const warehouses = useWarehouses(true)
  const products = useProducts({ size: 100, active: true })

  const [warehouseId, setWarehouseId] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>([{ productId: '', quantity: 1 }])
  const [shortages, setShortages] = useState<Shortage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const idempotencyKey = useRef(newIdempotencyKey())

  const inventory = useInventory({ warehouseId, size: 100 })
  const availability = useMemo(() => {
    const map = new Map<string, number>()
    ;(inventory.data?.content ?? []).forEach((balance) => map.set(balance.productId, balance.availableQty))
    return map
  }, [inventory.data])

  const productList = products.data?.content ?? []

  const updateLine = (index: number, patch: Partial<Line>) => {
    setLines((current) => current.map((line, position) => (position === index ? { ...line, ...patch } : line)))
  }

  const total = lines.reduce((sum, line) => {
    const product = productList.find((item) => item.id === line.productId)
    return sum + (product ? product.unitPrice * (line.quantity || 0) : 0)
  }, 0)

  const createOrder = useMutation({
    mutationFn: () =>
      api.post<Order>(
        '/api/v1/orders',
        {
          warehouseId,
          notes: notes || null,
          items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
        },
        { 'Idempotency-Key': idempotencyKey.current },
      ),
    onSuccess: (order) => {
      notify(`Order ${order.orderNumber} created with status ${order.status}.`)
      navigate(`/orders/${order.orderId}`)
    },
    onError: (mutationError) => {
      setError(describeError(mutationError))
      if (mutationError instanceof ApiError && mutationError.code === 'INSUFFICIENT_STOCK') {
        setShortages((mutationError.details as Shortage[]) ?? [])
      } else {
        setShortages(null)
      }
      // A new key is only needed when nothing was stored, so a retry can reuse it.
      notify(describeError(mutationError), 'error')
    },
  })

  const canSubmit =
    Boolean(warehouseId) &&
    lines.length > 0 &&
    lines.every((line) => line.productId && line.quantity > 0) &&
    !createOrder.isPending

  return (
    <div>
      <PageHeader
        title="Create order"
        description="Compose order lines and request all-or-nothing stock reservation."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            Order becomes CONFIRMED only after every line is reserved
          </span>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Warehouse" required>
              <Select
                value={warehouseId}
                onChange={(event) => {
                  setWarehouseId(event.target.value)
                  setShortages(null)
                }}
              >
                <option value="">Select a warehouse</option>
                {(warehouses.data?.content ?? []).map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} · {warehouse.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Notes" hint="Optional delivery or handling notes">
              <Input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} />
            </Field>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-900">Order lines</h2>
              <Button
                variant="secondary"
                onClick={() => setLines((current) => [...current, { productId: '', quantity: 1 }])}
              >
                Add line
              </Button>
            </div>

            {lines.length === 0 ? (
              <EmptyState title="No lines yet" description="Add at least one product to the order." />
            ) : null}

            <div className="mt-3 space-y-3">
              {lines.map((line, index) => {
                const product = productList.find((item) => item.id === line.productId)
                const available = line.productId ? availability.get(line.productId) : undefined
                const insufficient = available !== undefined && line.quantity > available
                return (
                  <div key={index} className="grid gap-3 rounded-lg border border-ink-200 p-3 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <Select
                        value={line.productId}
                        onChange={(event) => updateLine(index, { productId: event.target.value })}
                        aria-label={`Product for line ${index + 1}`}
                      >
                        <option value="">Select a product</option>
                        {productList.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.sku} · {item.name} · {formatCurrency(item.unitPrice)}
                          </option>
                        ))}
                      </Select>
                      {line.productId ? (
                        <p className={`mt-1 text-xs ${insufficient ? 'text-rose-600' : 'text-ink-500'}`}>
                          {available === undefined
                            ? 'No stock recorded in this warehouse yet'
                            : `${available} available in the selected warehouse`}
                        </p>
                      ) : null}
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={(event) => updateLine(index, { quantity: Number(event.target.value) })}
                        aria-label={`Quantity for line ${index + 1}`}
                      />
                    </div>
                    <div className="flex items-center justify-end sm:col-span-2">
                      <Button
                        variant="ghost"
                        onClick={() => setLines((current) => current.filter((_, position) => position !== index))}
                        disabled={lines.length === 1}
                      >
                        Remove
                      </Button>
                    </div>
                    {product ? (
                      <p className="text-xs text-ink-500 sm:col-span-12">
                        Line total {formatCurrency(product.unitPrice * (line.quantity || 0))}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          {shortages && shortages.length > 0 ? (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p className="font-medium">Stock could not be reserved. The order was rejected.</p>
              <ul className="mt-2 list-disc pl-5">
                {shortages.map((shortage) => {
                  const product = productList.find((item) => item.id === shortage.productId)
                  return (
                    <li key={shortage.productId}>
                      {product ? `${product.sku} · ${product.name}` : shortage.productId}: requested{' '}
                      {shortage.requested}, available {shortage.available}
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}

          {error && !shortages?.length ? (
            <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
        </Card>

        <Card className="h-fit p-6">
          <h2 className="text-sm font-semibold text-ink-900">Summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-500">Lines</dt>
              <dd className="font-medium">{lines.filter((line) => line.productId).length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Units</dt>
              <dd className="font-medium">{lines.reduce((sum, line) => sum + (line.quantity || 0), 0)}</dd>
            </div>
            <div className="flex justify-between border-t border-ink-200 pt-2">
              <dt className="text-ink-500">Subtotal</dt>
              <dd className="text-base font-semibold">{formatCurrency(total)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-ink-500">
            Tax and shipping are zero in this release. Totals use the catalogue price at order time.
          </p>
          <Button
            className="mt-5 w-full"
            disabled={!canSubmit}
            onClick={() => {
              setError(null)
              setShortages(null)
              createOrder.mutate()
            }}
          >
            {createOrder.isPending ? <Spinner className="border-white/40 border-t-white" /> : null}
            {createOrder.isPending ? 'Reserving stock…' : 'Create and reserve stock'}
          </Button>
          {createOrder.isPending ? (
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-brand-700">
              Reserving every line — waiting for inventory
            </p>
          ) : null}
          <p className="mt-2 text-center text-[11px] text-ink-400">
            Request key {idempotencyKey.current.slice(0, 22)}…
          </p>
        </Card>
      </div>
    </div>
  )
}
