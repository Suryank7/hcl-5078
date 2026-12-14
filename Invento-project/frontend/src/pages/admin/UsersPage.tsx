import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
  Pagination,
  TableShell,
  Td,
  Th,
} from '../../components/ui'
import { api, describeError } from '../../lib/api'
import { formatDayTime } from '../../lib/format'
import { useUsers } from '../../lib/hooks'
import type { Role, User } from '../../types'

const schema = z.object({
  username: z.string().min(3, 'Use at least 3 characters').max(80),
  email: z.string().email('Enter a valid email'),
  fullName: z.string().max(160).optional(),
  password: z.string().min(8, 'Use at least 8 characters').max(100),
  roles: z.array(z.enum(['ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'VIEWER'])).min(1, 'Select at least one role'),
})

type FormValues = z.infer<typeof schema>

const allRoles: Role[] = ['ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'VIEWER']

export function UsersPage() {
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState(false)
  const users = useUsers({ q, page, size: 20 })

  const { register, handleSubmit, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', email: '', fullName: '', password: '', roles: ['VIEWER'] },
  })

  const createUser = useMutation({
    mutationFn: (values: FormValues) => api.post<User>('/api/v1/auth/users', values),
    onSuccess: () => {
      notify('User created.')
      setOpen(false)
      reset()
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  const toggleStatus = useMutation({
    mutationFn: (user: User) => api.patch<User>(`/api/v1/auth/users/${user.id}/status`, { enabled: !user.enabled }),
    onSuccess: () => {
      notify('User status updated.')
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (error) => notify(describeError(error), 'error'),
  })

  return (
    <div>
      <PageHeader
        title="Users and roles"
        description="Create accounts and control access. Roles are enforced on every backend endpoint."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {users.data?.totalElements ?? 0} accounts · bcrypt hashed
          </span>
        }
        actions={<Button onClick={() => setOpen(true)}>New user</Button>}
      />

      <div className="mb-4">
        <Input
          placeholder="Search users"
          value={q}
          onChange={(event) => {
            setQ(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-xs"
          aria-label="Search users"
        />
      </div>

      {users.isLoading ? <LoadingState /> : null}
      {users.data && users.data.content.length === 0 ? (
        <EmptyState title="No users found" description="Create a user account to grant access." />
      ) : null}

      {users.data && users.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Email</Th>
              <Th className="w-56">Roles</Th>
              <Th>Status</Th>
              <Th>Last login</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {users.data.content.map((user) => (
              <tr key={user.id}>
                <Td>
                  <p className="font-medium text-ink-800">{user.username}</p>
                  <p className="text-xs text-ink-500">{user.fullName ?? '—'}</p>
                </Td>
                <Td>{user.email}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {user.roles.map((role) => (
                      <Badge key={role} tone="indigo">
                        {role}
                      </Badge>
                    ))}
                  </div>
                </Td>
                <Td>
                  <Badge tone={user.enabled ? 'green' : 'red'}>{user.enabled ? 'Enabled' : 'Disabled'}</Badge>
                </Td>
                <Td className="whitespace-nowrap text-[12px] text-ink-500">
                  {formatDayTime(user.lastLoginAt)}
                </Td>
                <Td className="text-right">
                  <Button variant="secondary" onClick={() => toggleStatus.mutate(user)} disabled={toggleStatus.isPending}>
                    {user.enabled ? 'Disable' : 'Enable'}
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {users.data ? (
        <div className="mt-4">
          <Pagination
            page={users.data.page}
            totalPages={users.data.totalPages}
            totalElements={users.data.totalElements}
            pageSize={20}
            onPage={setPage}
          />
        </div>
      ) : null}

      <Modal
        open={open}
        title="New user"
        description="The password is hashed with BCrypt. Share it through your normal secure channel."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit((values) => createUser.mutate(values))}>Create user</Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((values) => createUser.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Username" error={formState.errors.username?.message} required>
              <Input {...register('username')} />
            </Field>
            <Field label="Email" error={formState.errors.email?.message} required>
              <Input type="email" {...register('email')} />
            </Field>
            <Field label="Full name">
              <Input {...register('fullName')} />
            </Field>
            <Field label="Password" error={formState.errors.password?.message} required>
              <Input type="password" {...register('password')} />
            </Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink-700">Roles</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {allRoles.map((role) => (
                <label key={role} className="flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm">
                  <input type="checkbox" value={role} {...register('roles')} className="h-4 w-4 rounded border-ink-300" />
                  {role}
                </label>
              ))}
            </div>
            {formState.errors.roles ? (
              <p className="mt-1 text-xs text-rose-600">{formState.errors.roles.message}</p>
            ) : null}
          </fieldset>
        </form>
      </Modal>
    </div>
  )
}
