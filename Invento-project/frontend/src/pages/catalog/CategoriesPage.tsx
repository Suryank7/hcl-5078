import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../app/AuthProvider'
import { useToast } from '../../components/Toast'
import {
  Badge,
  Button,
  EmptyState,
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
import { formatDateTime } from '../../lib/format'
import { useCategories } from '../../lib/hooks'
import type { Category } from '../../types'

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(120),
  description: z.string().max(500).optional(),
  active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function CategoriesPage() {
  const { hasRole } = useAuth()
  const canWrite = hasRole('ADMIN')
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const categories = useCategories()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openCreate = () => {
    setEditing(null)
    reset({ name: '', description: '', active: true })
    setOpen(true)
  }

  const openEdit = (category: Category) => {
    setEditing(category)
    reset({ name: category.name, description: category.description ?? '', active: category.active })
    setOpen(true)
  }

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      editing
        ? api.put<Category>(`/api/v1/categories/${editing.id}`, values)
        : api.post<Category>('/api/v1/categories', values),
    onSuccess: () => {
      notify(editing ? 'Category updated.' : 'Category created.')
      setOpen(false)
      queryClient.invalidateQueries({ queryKey: ['categories'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group products for search, filtering and reporting."
        actions={canWrite ? <Button onClick={openCreate}>New category</Button> : undefined}
      />

      {categories.isLoading ? <LoadingState /> : null}
      {categories.data && categories.data.content.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create a category to organise the product catalogue."
          action={canWrite ? <Button onClick={openCreate}>New category</Button> : undefined}
        />
      ) : null}

      {categories.data && categories.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Description</Th>
              <Th>Status</Th>
              <Th>Updated</Th>
              {canWrite ? <Th className="text-right">Actions</Th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.data.content.map((category) => (
              <tr key={category.id}>
                <Td className="font-medium text-slate-800">{category.name}</Td>
                <Td className="max-w-md whitespace-normal text-slate-600">{category.description ?? '—'}</Td>
                <Td>
                  <Badge tone={category.active ? 'green' : 'slate'}>
                    {category.active ? 'Active' : 'Inactive'}
                  </Badge>
                </Td>
                <Td className="text-xs text-slate-500">{formatDateTime(category.updatedAt)}</Td>
                {canWrite ? (
                  <Td className="text-right">
                    <Button variant="secondary" onClick={() => openEdit(category)}>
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
        title={editing ? 'Edit category' : 'New category'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit((values) => save.mutate(values))} disabled={formState.isSubmitting}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
          <Field label="Name" htmlFor="categoryName" error={formState.errors.name?.message} required>
            <Input id="categoryName" {...register('name')} />
          </Field>
          <Field label="Description" htmlFor="categoryDescription">
            <Textarea id="categoryDescription" {...register('description')} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" {...register('active')} className="h-4 w-4 rounded border-slate-300" />
            Active
          </label>
        </form>
      </Modal>
    </div>
  )
}
