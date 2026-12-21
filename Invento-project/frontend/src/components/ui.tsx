import { forwardRef } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { Link, useLocation } from 'react-router-dom'

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'dark'

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-300 border border-transparent',
  secondary:
    'bg-white text-ink-700 border border-ink-200 hover:border-ink-300 hover:bg-ink-50 disabled:text-ink-300',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300 border border-transparent',
  ghost: 'text-ink-500 hover:bg-ink-100 hover:text-ink-800 border border-transparent',
  dark: 'bg-ink-900 text-white hover:bg-ink-800 disabled:bg-ink-400 border border-transparent',
}

export function Button({
  variant = 'primary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[3px] px-3 py-1.5 text-[13px] font-medium transition',
        'disabled:cursor-not-allowed',
        buttonStyles[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Label({
  htmlFor,
  children,
  required,
}: {
  htmlFor?: string
  children: ReactNode
  required?: boolean
}) {
  return (
    <label htmlFor={htmlFor} className="label-mono mb-1.5 block text-ink-500">
      {children}
      {required ? <span className="ml-0.5 text-rose-500">*</span> : null}
    </label>
  )
}

const fieldClass =
  'w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-1.5 text-[13px] text-ink-800 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none disabled:bg-ink-100'

// The ref is forwarded so React Hook Form can register the field. Without it the
// library cannot read the field value and React logs a ref warning.
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(fieldClass, className)} {...rest} />
  },
)

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(fieldClass, 'pr-8', className)} {...rest}>
        {children}
      </select>
    )
  },
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn(fieldClass, 'min-h-20', className)} {...rest} />
  },
)

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1 text-xs text-rose-600">{message}</p>
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div>
      <Label htmlFor={htmlFor} required={required}>
        {label}
      </Label>
      {children}
      {hint ? <p className="mt-1 text-[11px] text-ink-400">{hint}</p> : null}
      <FieldError message={error} />
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-[4px] border border-ink-200 bg-white', className)}>{children}</div>
  )
}

/* Specific paths must come before their wildcard parent, otherwise a register such as
   /inventory/receipts would be labelled as an inventory detail screen. */
const registerLabels: { match: RegExp; label: string }[] = [
  { match: /^\/$/, label: 'Overview · Dashboard' },
  { match: /^\/products$/, label: 'Catalog · Products register' },
  { match: /^\/products\/[^/]+$/, label: 'Catalog · Product detail' },
  { match: /^\/categories$/, label: 'Catalog · Categories register' },
  { match: /^\/suppliers$/, label: 'Catalog · Suppliers register' },
  { match: /^\/suppliers\/[^/]+$/, label: 'Catalog · Supplier detail' },
  { match: /^\/warehouses$/, label: 'Operations · Warehouses register' },
  { match: /^\/warehouses\/[^/]+$/, label: 'Operations · Warehouse detail' },
  { match: /^\/inventory$/, label: 'Operations · Inventory register' },
  { match: /^\/inventory\/receipts$/, label: 'Operations · Stock receiving' },
  { match: /^\/inventory\/adjustments$/, label: 'Operations · Stock adjustment' },
  { match: /^\/inventory\/movements$/, label: 'Operations · Stock movements register' },
  { match: /^\/inventory\/low-stock$/, label: 'Operations · Low-stock alerts' },
  { match: /^\/inventory\/[^/]+$/, label: 'Operations · Inventory detail' },
  { match: /^\/reservations$/, label: 'Operations · Reservations register' },
  { match: /^\/reservations\/expiry$/, label: 'Operations · Reservation expiry' },
  { match: /^\/reservations\/[^/]+$/, label: 'Operations · Reservation detail' },
  { match: /^\/orders$/, label: 'Orders · Orders register' },
  { match: /^\/orders\/new$/, label: 'Orders · Create order' },
  { match: /^\/orders\/history$/, label: 'Orders · Order history register' },
  { match: /^\/orders\/[^/]+$/, label: 'Orders · Order detail' },
  { match: /^\/notifications$/, label: 'Engagement · Notifications register' },
  { match: /^\/reports$/, label: 'Engagement · Reports & analytics' },
  { match: /^\/insights$/, label: 'Engagement · Insights' },
  { match: /^\/insights\/forecast$/, label: 'Engagement · Demand forecasting' },
  { match: /^\/insights\/allocation$/, label: 'Engagement · Warehouse allocation' },
  { match: /^\/insights\/anomalies$/, label: 'Engagement · Inventory anomalies' },
  { match: /^\/users$/, label: 'Admin · Users register' },
  { match: /^\/admin\/roles$/, label: 'Admin · Roles & permissions register' },
  { match: /^\/profile$/, label: 'Admin · Settings' },
]

export function PageHeader({
  title,
  description,
  actions,
  meta,
  status,
}: {
  title: string
  description?: string
  actions?: ReactNode
  meta?: ReactNode
  status?: ReactNode
}) {
  const location = useLocation()
  const eyebrow =
    registerLabels.find((entry) => entry.match.test(location.pathname))?.label ?? 'Nexus console'

  return (
    <div className="mb-5 border-b border-ink-200 pb-4">
      <p className="label-mono">{eyebrow}</p>
      <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-ink-900">
            {title}
          </h1>
          {description ? <p className="mt-1 text-[13px] text-ink-500">{description}</p> : null}
          {meta ? <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions || status ? (
          <div className="flex flex-wrap items-center gap-2">
            {status}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  )
}

const badgeTones: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  indigo: 'bg-brand-50 text-brand-700 ring-brand-200',
  slate: 'bg-ink-100 text-ink-600 ring-ink-200',
}

const dotTones: Record<string, string> = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-rose-500',
  blue: 'bg-sky-500',
  indigo: 'bg-brand-500',
  slate: 'bg-ink-400',
}

export type Tone = keyof typeof badgeTones

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[3px] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] ring-1 ring-inset',
        badgeTones[tone] ?? badgeTones.slate,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', dotTones[tone] ?? dotTones.slate)} />
      {children}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-200 border-t-brand-600',
        className,
      )}
    />
  )
}

export function LoadingState({ label = 'Loading register…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-[4px] border border-dashed border-ink-200 bg-white px-6 py-14">
      <Spinner />
      <span className="label-mono text-ink-500">{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-[4px] border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <span className="label-mono mr-2 text-rose-500">Error</span>
          {message}
        </p>
        {onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-[4px] border border-dashed border-ink-300 bg-white px-6 py-14 text-center">
      <p className="label-mono">No records</p>
      <h3 className="mt-1.5 text-sm font-semibold text-ink-800">{title}</h3>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-500">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function Pagination({
  page,
  totalPages,
  totalElements,
  pageSize = 20,
  onPage,
}: {
  page: number
  totalPages: number
  totalElements: number
  pageSize?: number
  onPage: (page: number) => void
}) {
  const total = Math.max(totalPages, 1)
  const pages = Array.from({ length: Math.min(total, 7) }, (_, index) => {
    if (total <= 7) return index
    if (page <= 3) return index
    if (page >= total - 4) return total - 7 + index
    return page - 3 + index
  })
  const from = totalElements === 0 ? 0 : page * pageSize + 1
  const to = totalElements === 0 ? 0 : Math.min(totalElements, page * pageSize + pageSize)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-ink-200 px-4 py-2.5 sm:flex-row">
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-400">
        {totalElements === 0
          ? 'No records'
          : `Showing ${from}–${to} of ${totalElements.toLocaleString('en-IN')} records`}
      </p>
      <div className="flex items-center gap-1">
        <Button variant="ghost" disabled={page === 0} onClick={() => onPage(page - 1)}>
          ‹
        </Button>
        {pages.map((index) => (
          <button
            key={index}
            type="button"
            onClick={() => onPage(index)}
            className={cn(
              'h-7 min-w-7 rounded-[3px] border px-2 font-mono text-[11px]',
              index === page
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50',
            )}
          >
            {index + 1}
          </button>
        ))}
        <Button variant="ghost" disabled={page + 1 >= total} onClick={() => onPage(page + 1)}>
          ›
        </Button>
      </div>
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  to,
  tone = 'slate',
}: {
  label: string
  value: ReactNode
  hint?: string
  to?: string
  tone?: Tone
}) {
  const body = (
    <Card className="group h-full px-4 py-3.5 transition hover:border-ink-300">
      <p className="label-mono">{label}</p>
      <p className="num mt-1.5 text-[26px] font-semibold leading-none tracking-tight text-ink-900">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[11px] text-ink-400">{hint}</p> : null}
      <span
        className={cn('mt-3 block h-[2px] w-8 rounded-full', dotTones[tone] ?? dotTones.slate)}
      />
    </Card>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export function StatStrip({
  items,
}: {
  items: { label: string; value: ReactNode; hint?: string; tone?: Tone }[]
}) {
  return (
    <div className="grid divide-y divide-ink-200 rounded-[4px] border border-ink-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      {items.map((item) => (
        <div key={item.label} className="px-4 py-3.5">
          <p className="label-mono">{item.label}</p>
          <p className="num mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-ink-900">
            {item.value}
          </p>
          {item.hint ? <p className="mt-1 text-[11px] text-ink-400">{item.hint}</p> : null}
        </div>
      ))}
    </div>
  )
}

export function SectionTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: string[]
  active: string
  onChange: (tab: string) => void
}) {
  return (
    <div role="tablist" className="flex gap-1 rounded-t-[4px] border-x border-t border-ink-200 bg-ink-50/60 px-1">
      {tabs.map((tab) => (
        <button
          key={tab}
          role="tab"
          type="button"
          aria-selected={tab === active}
          onClick={() => onChange(tab)}
          className={cn(
            'label-mono px-3.5 py-2.5 transition',
            tab === active
              ? 'border-b-2 border-brand-600 bg-white text-ink-900'
              : 'border-b-2 border-transparent text-ink-400 hover:text-ink-700',
          )}
        >
          {tab}
        </button>
      ))}
    </div>
  )
}

export function ExportButton({
  rows,
  filename,
  disabled,
}: {
  rows: (string | number | null | undefined)[][]
  filename: string
  disabled?: boolean
}) {
  const download = () => {
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(url)
  }
  return (
    <Button variant="secondary" onClick={download} disabled={disabled || rows.length <= 1}>
      Export CSV
    </Button>
  )
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-xl rounded-[4px] border border-ink-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-ink-200 px-5 py-3.5">
          <div>
            <p className="label-mono">Form</p>
            <h2 className="mt-1 text-[15px] font-semibold text-ink-900">{title}</h2>
            {description ? <p className="mt-0.5 text-[12px] text-ink-500">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-[3px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex justify-end gap-2 border-t border-ink-200 bg-ink-50 px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function TableShell({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[4px] border border-ink-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-ink-200 text-[13px]">{children}</table>
      </div>
    </div>
  )
}

export function Th({
  children,
  className,
  colSpan,
}: {
  children?: ReactNode
  className?: string
  colSpan?: number
}) {
  return (
    <th
      scope="col"
      colSpan={colSpan}
      className={cn(
        'whitespace-nowrap border-b border-ink-200 bg-ink-50 px-3.5 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-500',
        className,
      )}
    >
      {children}
    </th>
  )
}

export function Td({
  children,
  className,
  colSpan,
}: {
  children?: ReactNode
  className?: string
  colSpan?: number
}) {
  return (
    <td
      colSpan={colSpan}
      className={cn('whitespace-nowrap px-3.5 py-2.5 align-middle text-ink-700', className)}
    >
      {children}
    </td>
  )
}
