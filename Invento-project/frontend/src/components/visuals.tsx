import { cn } from './ui'
import type { OrderStatus } from '../types'

/**
 * Bar trend rendered from API values only. No synthetic series is drawn here;
 * an empty series shows an explicit empty state instead.
 */
export function TrendBars({
  data,
  height = 92,
}: {
  data: { label: string; value: number }[]
  height?: number
}) {
  const max = Math.max(1, ...data.map((point) => point.value))
  const total = data.reduce((sum, point) => sum + point.value, 0)

  if (data.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center border border-dashed border-ink-200">
        <span className="label-mono">No data in range</span>
      </div>
    )
  }

  return (
    <div>
      <div className="relative" style={{ height }}>
        <div className="absolute inset-x-0 bottom-0 border-b border-ink-200" />
        <div className="relative flex h-full items-end justify-between gap-2">
          {data.map((point, index) => {
            const isLast = index === data.length - 1
            return (
              <div
                key={point.label}
                className="group flex h-full max-w-[28px] flex-1 flex-col justify-end"
                title={`${point.label}: ${point.value}`}
              >
                <div
                  className={cn(
                    'w-full rounded-t-[1px] transition',
                    point.value === 0
                      ? 'bg-ink-100'
                      : isLast
                        ? 'bg-brand-600'
                        : 'bg-brand-400 group-hover:bg-brand-600',
                  )}
                  style={{
                    height: point.value === 0 ? '3px' : `${Math.max(8, Math.round((point.value / max) * 100))}%`,
                  }}
                />
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-2 flex justify-between border-t border-ink-100 pt-1.5">
        <span className="label-mono">{data[0].label}</span>
        <span className="label-mono num text-ink-500">{total.toLocaleString('en-IN')} movements</span>
        <span className="label-mono">{data[data.length - 1].label}</span>
      </div>
    </div>
  )
}

const flow: OrderStatus[] = ['PENDING_STOCK', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']

const short: Record<string, string> = {
  PENDING_STOCK: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  PROCESSING: 'PROCESSING',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
}

/**
 * Order state machine trail. `reached` is the list of statuses the order actually
 * passed through (from the status history), so a cancelled order still shows the
 * states it reached before it was cancelled.
 */
export function StatusTrail({ status, reached }: { status: OrderStatus; reached?: string[] }) {
  const terminalFailure = status === 'CANCELLED' || status === 'REJECTED'
  const passed = new Set(reached ?? [])
  const index = flow.indexOf(status)

  return (
    <div>
      <ol className="flex flex-wrap items-center gap-y-2">
        {flow.map((state, position) => {
          const done = reached
            ? passed.has(state)
            : index >= position && !terminalFailure
          return (
            <li key={state} className="flex items-center">
              <span
                className={cn(
                  'rounded-[3px] border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]',
                  done
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-ink-200 bg-white text-ink-400',
                )}
              >
                {short[state]}
              </span>
              {position < flow.length - 1 ? (
                <span
                  className={cn(
                    'mx-1 h-px w-4',
                    done && passed.has(flow[position + 1]) ? 'bg-brand-500' : 'bg-ink-200',
                  )}
                />
              ) : null}
            </li>
          )
        })}
      </ol>
      {terminalFailure ? (
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-rose-600">
          Terminal state · {status} · no further actions
        </p>
      ) : null}
    </div>
  )
}
