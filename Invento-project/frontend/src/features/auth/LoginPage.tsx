import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { Button, Field, Input, Spinner } from '../../components/ui'
import { describeError } from '../../lib/api'

// The development account list is a local aid. A production build hides it unless
// VITE_SHOW_DEMO_ACCOUNTS=true is set at build time.
const showDevAccounts =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true'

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
    <div className="grid min-h-screen bg-ink-50 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink-950 px-10 py-10 text-ink-300 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #17b8a6 1px, transparent 1px), linear-gradient(to bottom, #17b8a6 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative">
          <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-brand-300">
            Nexus Inventory OS
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[3px] border border-ink-700 bg-ink-900 font-mono text-[10px] font-bold text-brand-300">
              IN
            </span>
            <div>
                             <p className="text-[14px] font-semibold leading-tight text-white">Nexus</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-400">
                Enterprise inventory &amp; orders
              </p>
            </div>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-500">
            Employee access
          </p>
          <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-tight text-white">
            Stock is reserved before an order is ever confirmed.
          </h1>
          <p className="mt-4 text-[13px] leading-relaxed text-ink-400">
            One console for products, warehouses, stock movements and the full order lifecycle. Every
            reservation is atomic, every stock change keeps an audit trail, and every action is
            authorised on the server.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[3px] border border-ink-800 bg-ink-800">
            {[
              ['Reservation', 'Atomic · all lines or none'],
              ['Ledger', 'Actor, reason, timestamp'],
              ['Access', 'Four roles, server enforced'],
              ['Order states', 'Validated state machine'],
            ].map(([title, detail]) => (
              <div key={title} className="bg-ink-950 px-4 py-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-brand-300">
                  {title}
                </dt>
                <dd className="mt-1 text-[12px] text-ink-300">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative flex items-center justify-between border-t border-ink-800 pt-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-500">
                         © {new Date().getFullYear()} Nexus
          </p>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-500">
            app.enterprise-inventory.local
          </p>
        </div>
      </aside>

      <main className="grid-paper flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[380px]">
          <div className="mb-5 flex items-center gap-2 lg:hidden">
            <span className="grid h-7 w-7 place-items-center rounded-[3px] bg-ink-900 font-mono text-[10px] font-bold text-brand-300">
              IN
            </span>
                         <span className="text-[13px] font-semibold text-ink-900">Nexus</span>
          </div>

          <div className="rounded-[4px] border border-ink-200 bg-white">
            <div className="border-b border-ink-200 px-5 py-4">
              <p className="label-mono">Employee sign in</p>
              <h2 className="mt-1.5 text-[19px] font-semibold tracking-tight text-ink-900">
                Access the operations console
              </h2>
              <p className="mt-1 text-[12px] text-ink-500">
                Use your employee account. Roles decide what you can do.
              </p>
            </div>

            <form className="space-y-4 px-5 py-5" onSubmit={handleSubmit(onSubmit)} noValidate>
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
                <p
                  role="alert"
                  className="rounded-[3px] border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800"
                >
                  <span className="label-mono mr-2 text-rose-500">Error</span>
                  {error}
                </p>
              ) : null}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? <Spinner className="border-white/40 border-t-white" /> : null}
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            {showDevAccounts ? (
              <div className="border-t border-ink-200 bg-ink-50 px-5 py-3">
                <p className="label-mono">Local development accounts</p>
              <dl className="mt-1.5 space-y-1 font-mono text-[10px] text-ink-500">
                <div className="flex justify-between gap-3">
                  <dt>admin</dt>
                  <dd>Admin@12345 · ADMIN</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>order.manager</dt>
                  <dd>Order@12345 · ORDER_MANAGER</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>inventory.manager</dt>
                  <dd>Inventory@12345 · INVENTORY_MANAGER</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>viewer</dt>
                  <dd>Viewer@12345 · VIEWER</dd>
                </div>
                </dl>
              </div>
            ) : null}
          </div>

          <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-ink-400">
            ADMIN · INVENTORY_MANAGER · ORDER_MANAGER · VIEWER
          </p>
        </div>
      </main>
    </div>
  )
}
