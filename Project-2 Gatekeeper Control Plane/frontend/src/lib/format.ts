export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Math.abs(value) >= 1_000_000) {
    const compact = value / 1_000_000
    return `${compact >= 100 ? compact.toFixed(0) : compact.toFixed(1).replace(/\.0$/, '')}M`
  }
  if (Math.abs(value) >= 10_000) {
    const compact = value / 1_000
    return `${compact >= 100 ? compact.toFixed(0) : compact.toFixed(1).replace(/\.0$/, '')}K`
  }
  return value.toLocaleString()
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—'
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`
  return `${Math.round(ms)} ms`
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString(undefined, { hour12: false })
}

export function formatBucket(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const hasTime = value.includes('T') || value.includes(':')
  if (!hasTime) return value
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function responseGroupFor(status: number | null | undefined): string {
  if (status === null || status === undefined) return '—'
  if (status >= 200 && status < 300) return '2xx'
  if (status >= 300 && status < 400) return '3xx'
  if (status >= 400 && status < 500) return '4xx'
  if (status >= 500 && status < 600) return '5xx'
  return 'Other'
}

export type PillTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export function statusTone(status: number | null | undefined): PillTone {
  if (status === null || status === undefined) return 'neutral'
  if (status >= 200 && status < 300) return 'success'
  if (status >= 300 && status < 400) return 'info'
  if (status >= 400 && status < 500) return 'warning'
  if (status >= 500) return 'danger'
  return 'neutral'
}

export function outcomeTone(outcome: string | null | undefined): PillTone {
  switch (outcome) {
    case 'SUCCESS':
      return 'success'
    case 'RATE_LIMITED':
    case 'METHOD_NOT_ALLOWED':
    case 'ROUTE_NOT_FOUND':
      return 'warning'
    case 'UPSTREAM_ERROR':
    case 'UPSTREAM_TIMEOUT':
      return 'danger'
    default:
      return 'neutral'
  }
}

export function isoFromNow(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}
