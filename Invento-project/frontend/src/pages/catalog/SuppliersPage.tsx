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
import { useSuppliers } from '../../lib/hooks'
import type { Supplier } from '../../types'

const schema = z.object({
  supplierCode: z.string().min(1, 'Supplier code is required').max(40),
  name: z.string().min(1, 'Name is required').max(160),
  email: z.union([z.string().email('Enter a valid email'), z.literal('')]).optional(),
  phone: z.string().max(40).optional(),
  address: z.string().max(400).optional(),
  active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function SuppliersPage() {
  const { hasRole } = useAuth()
  const canWrite = hasRole('ADMIN')
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const suppliers = useSuppliers()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Supplier | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openCreate = () => {
    setEditing(null)
    reset({ supplierCode: '', name: '', email: '', phone: '', address: '', active: true })
    setOpen(true)
  }

  const openEdit = (supplier: Supplier) => {
    setEditing(supplier)
    reset({
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      email: supplier.email ?? '',
      phone: supplier.phone ?? '',
      address: supplier.address ?? '',
      active: supplier.active,
    })
    setOpen(true)
  }

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      editing
        ? api.put<Supplier>(`/api/v1/suppliers/${editing.id}`, values)
        : api.post<Supplier>('/api/v1/suppliers', values),
    onSuccess: () => {
      notify(editing ? 'Supplier updated.' : 'Supplier created.')
      setOpen(false)
      queryClient.invalidateQueries({ queryKey: ['suppliers'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="Contact records referenced by catalogue products."
        actions={
          <>
            <ExportButton
              filename="suppliers.csv"
              rows={[
                ['Code', 'Supplier', 'Email', 'Phone', 'Status'],
                ...(suppliers.data?.content ?? []).map((supplier) => [
                  supplier.supplierCode,
                  supplier.name,
                  supplier.email ?? '',
                  supplier.phone ?? '',
                  supplier.active ? 'ACTIVE' : 'INACTIVE',
                ]),
              ]}
            />
            {canWrite ? <Button onClick={openCreate}>+ Create</Button> : null}
          </>
        }
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {suppliers.data?.totalElements ?? 0} suppliers · admin manages · authorised users read
          </span>
        }
      />

      {suppliers.isLoading ? <LoadingState /> : null}
      {suppliers.data && suppliers.data.content.length === 0 ? (
        <EmptyState
          title="No suppliers yet"
          description="Add supplier contact information so products can reference them."
          action={canWrite ? <Button onClick={openCreate}>New supplier</Button> : undefined}
        />
      ) : null}

      {suppliers.data && suppliers.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Code</Th>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Phone</Th>
              <Th>Status</Th>
              {canWrite ? <Th className="text-right">Actions</Th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {suppliers.data.content.map((supplier) => (
              <tr key={supplier.id}>
                <Td className="font-mono text-xs">{supplier.supplierCode}</Td>
                <Td>
                  <Link
                    to={`/suppliers/${supplier.id}`}
                    className="font-medium text-ink-800 hover:text-brand-700"
                  >
                    {supplier.name}
                  </Link>
                </Td>
                <Td>{supplier.email ?? '—'}</Td>
                <Td>{supplier.phone ?? '—'}</Td>
                <Td>
                  <Badge tone={supplier.active ? 'green' : 'slate'}>
                    {supplier.active ? 'Active' : 'Inactive'}
                  </Badge>
                </Td>
                {canWrite ? (
                  <Td className="text-right">
                    <Button variant="secondary" onClick={() => openEdit(supplier)}>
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
        title={editing ? 'Edit supplier' : 'New supplier'}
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
            <Field label="Supplier code" error={formState.errors.supplierCode?.message} required>
              <Input {...register('supplierCode')} placeholder="SUP-01" />
            </Field>
            <Field label="Name" error={formState.errors.name?.message} required>
              <Input {...register('name')} />
            </Field>
            <Field label="Email" error={formState.errors.email?.message}>
              <Input type="email" {...register('email')} />
            </Field>
            <Field label="Phone">
              <Input {...register('phone')} />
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
