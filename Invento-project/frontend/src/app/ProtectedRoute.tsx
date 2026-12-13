import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import type { Role } from '../types'
import { EmptyState } from '../components/ui'

export function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { session, hasRole } = useAuth()
  const location = useLocation()

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return (
      <EmptyState
        title="You do not have access to this section"
        description="Your role does not include the permission for this page. Ask an administrator if you need access."
      />
    )
  }

  return <>{children}</>
}
