import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, loadSession, logoutRequest, saveSession, type StoredSession } from '../lib/api'
import type { LoginResponse, Role } from '../types'

interface AuthContextValue {
  session: StoredSession | null
  roles: Role[]
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => loadSession())

  const logout = useCallback(() => {
    void logoutRequest()
    setSession(null)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => setSession(null)
    window.addEventListener('invento:unauthorized', onUnauthorized)
    return () => window.removeEventListener('invento:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const response = await api.post<LoginResponse>('/api/v1/auth/login', { username, password })
    const next: StoredSession = {
      accessToken: response.accessToken,
      expiresAt: response.expiresAt,
      refreshToken: response.refreshToken,
      refreshExpiresAt: response.refreshExpiresAt,
      user: {
        id: response.user.id,
        username: response.user.username,
        email: response.user.email,
        fullName: response.user.fullName,
        roles: response.user.roles,
      },
    }
    saveSession(next)
    setSession(next)
  }, [])

  const roles = (session?.user.roles ?? []) as Role[]

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      roles,
      login,
      logout,
      hasRole: (...required: Role[]) => required.some((role) => roles.includes(role)),
    }),
    [session, roles, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
