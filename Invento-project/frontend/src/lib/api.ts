const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
const TOKEN_KEY = 'invento.auth'

export interface StoredSession {
  accessToken: string
  expiresAt: string
  user: {
    id: string
    username: string
    email: string
    fullName?: string | null
    roles: string[]
  }
}

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as StoredSession
    if (!session.accessToken || new Date(session.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(TOKEN_KEY)
      return null
    }
    return session
  } catch {
    return null
  }
}

export function saveSession(session: StoredSession | null) {
  if (session) {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(session))
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

type QueryValue = string | number | boolean | undefined | null

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const session = loadSession()
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers ?? {}),
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (session) {
    headers.Authorization = `Bearer ${session.accessToken}`
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  let payload: { code?: string; message?: string; details?: unknown } | undefined
  try {
    payload = text ? JSON.parse(text) : undefined
  } catch {
    // A non-JSON body usually means the dev proxy or a gateway failed, not the API.
    payload = undefined
  }

  if (!response.ok) {
    const upstreamDown = [500, 502, 503, 504].includes(response.status) && !payload?.code
    const code = payload?.code ?? (upstreamDown ? 'UPSTREAM_UNAVAILABLE' : 'REQUEST_FAILED')
    const message =
      payload?.message ??
      (upstreamDown
        ? 'The API server is not reachable. Start the backend services, then try again.'
        : `Request failed with status ${response.status}`)
    if (response.status === 401) {
      saveSession(null)
      window.dispatchEvent(new Event('invento:unauthorized'))
    }
    throw new ApiError(response.status, code, message, payload?.details)
  }

  return payload as T
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    request<T>(path, { method: 'POST', body, headers }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'INSUFFICIENT_STOCK' && Array.isArray(error.details)) {
      const lines = (error.details as { productId: string; requested: number; available: number }[])
        .map((d) => `${d.productId}: requested ${d.requested}, available ${d.available}`)
        .join('; ')
      return `${error.message} (${lines})`
    }
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
