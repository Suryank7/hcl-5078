import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { Button, Card, Field, Input, Spinner } from '../../components/ui'
import { describeError } from '../../lib/api'

const schema = z.object({
  username: z.string().min(1, 'Enter your username or email'),
  password: z.string().min(1, 'Enter your password'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { session, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { username: '', password: '' },
  })

  if (session) {
    return <Navigate to="/" replace />
  }

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      await login(values.username, values.password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from !== '/login' ? from : '/', { replace: true })
    } catch (apiError) {
      setError(describeError(apiError))
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 px-10 py-12 text-slate-300 lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            IN
          </span>
          <div>
            <p className="text-base font-semibold text-white">Invento</p>
            <p className="text-xs text-slate-400">Enterprise Inventory &amp; Orders</p>
          </div>
        </div>
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight text-white">
            Stock is reserved before an order is ever confirmed.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Manage products, warehouses, stock movements and the full order lifecycle from one operational
            console. Every reservation is atomic, every stock change is auditable and every action is
            authorised on the server.
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-4 text-sm">
            {[
              ['Atomic reservations', 'All lines or none'],
              ['Auditable ledger', 'Actor, reason, time'],
              ['Role-based access', 'Enforced on the API'],
              ['Order state machine', 'Validated in the backend'],
            ].map(([title, detail]) => (
              <div key={title} className="rounded-lg border border-slate-800 bg-slate-800/40 px-4 py-3">
                <dt className="font-medium text-white">{title}</dt>
                <dd className="mt-0.5 text-xs text-slate-400">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="text-xs text-slate-500">© {new Date().getFullYear()} Invento</p>
      </div>

      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <Card className="w-full max-w-md p-8">
          <h2 className="text-xl font-semibold text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your employee account to access the console.</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label="Username or email" htmlFor="username" error={errors.username?.message} required>
              <Input
                id="username"
                autoComplete="username"
                placeholder="order.manager"
                {...register('username')}
              />
            </Field>
            <Field label="Password" htmlFor="password" error={errors.password?.message} required>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
              />
            </Field>

            {error ? (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? <Spinner className="border-white/40 border-t-white" /> : null}
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <p className="font-medium text-slate-700">Local development accounts</p>
            <p className="mt-1">admin / Admin@12345 · inventory.manager / Inventory@12345</p>
            <p>order.manager / Order@12345 · viewer / Viewer@12345</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
