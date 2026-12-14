import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { useToast } from '../../components/Toast'
import {
  Badge,
  Button,
  EmptyState,
  ExportButton,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  TableShell,
  Td,
  Textarea,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { useWarehouses } from '../../lib/hooks'
import type { Warehouse } from '../../types'

const schema = z.object({
  code: z.string().min(1, 'Code is required').max(40),
  name: z.string().min(1, 'Name is required').max(160),
  address: z.string().max(400).optional(),
  active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function WarehousesPage() {
  const { hasRole } = useAuth()
  const canWrite = hasRole('ADMIN', 'INVENTORY_MANAGER')
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const warehouses = useWarehouses()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Warehouse | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openCreate = () => {
    setEditing(null)
    reset({ code: '', name: '', address: '', active: true })
    setOpen(true)
  }

  const openEdit = (warehouse: Warehouse) => {
    setEditing(warehouse)
    reset({ code: warehouse.code, name: warehouse.name, address: warehouse.address ?? '', active: warehouse.active })
    setOpen(true)
  }

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      editing
        ? api.put<Warehouse>(`/api/v1/warehouses/${editing.id}`, values)
        : api.post<Warehouse>('/api/v1/warehouses', values),
    onSuccess: () => {
      notify(editing ? 'Warehouse updated.' : 'Warehouse created.')
      setOpen(false)
      queryClient.invalidateQueries({ queryKey: ['warehouses'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Warehouses"
        description="Stock locations. Warehouse codes must be unique."
        actions={
          <>
            <ExportButton
              filename="warehouses.csv"
              rows={[
                ['Code', 'Warehouse', 'Location', 'Status'],
                ...(warehouses.data?.content ?? []).map((warehouse) => [
                  warehouse.code,
                  warehouse.name,
                  warehouse.address ?? '',
                  warehouse.active ? 'ACTIVE' : 'INACTIVE',
                ]),
              ]}
            />
            {canWrite ? <Button onClick={openCreate}>+ Create</Button> : null}
          </>
        }
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {warehouses.data?.totalElements ?? 0} warehouses · admin manages · inventory manager operates
          </span>
        }
      />

      {warehouses.isLoading ? <LoadingState /> : null}
      {warehouses.data && warehouses.data.content.length === 0 ? (
        <EmptyState
          title="No warehouses yet"
          description="Create a warehouse before receiving stock."
          action={canWrite ? <Button onClick={openCreate}>New warehouse</Button> : undefined}
        />
      ) : null}

      {warehouses.data && warehouses.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Code</Th>
              <Th>Name</Th>
              <Th>Address</Th>
              <Th>Status</Th>
              {canWrite ? <Th className="text-right">Actions</Th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {warehouses.data.content.map((warehouse) => (
              <tr key={warehouse.id}>
                <Td className="font-mono text-xs">{warehouse.code}</Td>
                <Td>
                  <Link
                    to={`/warehouses/${warehouse.id}`}
                    className="font-medium text-ink-800 hover:text-brand-700"
                  >
                    {warehouse.name}
                  </Link>
                </Td>
                <Td className="max-w-md whitespace-normal text-ink-600">{warehouse.address ?? '—'}</Td>
                <Td>
                  <Badge tone={warehouse.active ? 'green' : 'slate'}>
                    {warehouse.active ? 'Active' : 'Inactive'}
                  </Badge>
                </Td>
                {canWrite ? (
                  <Td className="text-right">
                    <Button variant="secondary" onClick={() => openEdit(warehouse)}>
                      Edit
                    </Button>
                  </Td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      <Modal
        open={open}
        title={editing ? 'Edit warehouse' : 'New warehouse'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit((values) => save.mutate(values))}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" error={formState.errors.code?.message} required>
              <Input {...register('code')} placeholder="WH-01" />
            </Field>
            <Field label="Name" error={formState.errors.name?.message} required>
              <Input {...register('name')} placeholder="Central warehouse" />
            </Field>
          </div>
          <Field label="Address">
            <Textarea {...register('address')} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" {...register('active')} className="h-4 w-4 rounded border-ink-300" />
            Active
          </label>
        </form>
      </Modal>
    </div>
  )
}
