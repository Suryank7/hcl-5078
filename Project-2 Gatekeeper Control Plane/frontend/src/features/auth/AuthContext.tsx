import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { managementApi, setAuthToken, setUnauthorizedHandler } from '../../api/client'
import type { LoginRequest, LoginResponse } from '../../types/api'

export interface AuthUser {
  username: string
  role: string
  organizationId: number | null
}

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (username: string, password: string, mfaCode?: string) => Promise<void>
  completeSso: (token: string) => void
  logout: () => void
}

interface StoredAuth {
  token: string
  username: string
  role: string
  organizationId: number | null
  expiresAt: number | null
}

const AUTH_STORAGE_KEY = 'gatekeeper-auth'

function readStoredAuth(): StoredAuth | null {
  try {
    if (typeof window === 'undefined') return null
    const raw = window.sessionStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as StoredAuth
    if (!stored || !stored.token || !stored.username || !stored.role) return null
    if (
      stored.expiresAt !== null &&
      stored.expiresAt !== undefined &&
      Date.now() >= stored.expiresAt
    ) {
      window.sessionStorage.removeItem(AUTH_STORAGE_KEY)
      return null
    }
    return stored
  } catch {
    return null
  }
}

function saveStoredAuth(stored: StoredAuth | null) {
  try {
    if (typeof window === 'undefined') return
    if (stored) {
      window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(stored))
    } else {
      window.sessionStorage.removeItem(AUTH_STORAGE_KEY)
    }
  } catch {
    // Ignore storage failures; the session still works in memory.
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredAuth | null>(() => {
    const stored = readStoredAuth()
    setAuthToken(stored?.token ?? null)
    return stored
  })

  const completeSso = useCallback((token: string) => {
    const parts = token.split('.')
    if (parts.length < 2) throw new Error('Malformed SSO token')
    const payload = JSON.parse(
      atob((parts[1] as string).replace(/-/g, '+').replace(/_/g, '/')),
    ) as { sub?: string; role?: string; organizationId?: number | null; exp?: number }
    if (!payload.sub || !payload.role) throw new Error('Malformed SSO token')
    const expiresInSeconds =
      typeof payload.exp === 'number'
        ? Math.max(0, payload.exp - Math.floor(Date.now() / 1000))
        : null
    const next: StoredAuth = {
      token,
      username: payload.sub,
      role: payload.role,
      organizationId: payload.organizationId ?? null,
      expiresAt:
        expiresInSeconds && expiresInSeconds > 0
          ? Date.now() + expiresInSeconds * 1000
          : null,
    }
    setAuthToken(next.token)
    saveStoredAuth(next)
    setSession(next)
  }, [])

  const logout = useCallback(() => {
    setAuthToken(null)
    saveStoredAuth(null)
    setSession(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const login = useCallback(async (username: string, password: string, mfaCode?: string) => {
    const body: LoginRequest = { username, password, mfaCode }
    const res = await managementApi.post<LoginResponse>('/api/auth/login', body)
    const data = res.data
    if (!data || !data.token) {
      throw new Error('Malformed login response')
    }
    const next: StoredAuth = {
      token: data.token,
      username,
      role: data.role,
      organizationId: data.organizationId,
      expiresAt:
        typeof data.expiresInSeconds === 'number' && data.expiresInSeconds > 0
          ? Date.now() + data.expiresInSeconds * 1000
          : null,
    }
    setAuthToken(next.token)
    saveStoredAuth(next)
    setSession(next)
  }, [])

  const user = useMemo<AuthUser | null>(
    () =>
      session
        ? {
            username: session.username,
            role: session.role,
            organizationId: session.organizationId,
          }
        : null,
    [session],
  )

  const token = session?.token ?? null

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: !!token,
      login,
      completeSso,
      logout,
    }),
    [user, token, login, completeSso, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
