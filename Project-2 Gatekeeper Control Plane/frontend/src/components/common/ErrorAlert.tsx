import { X } from 'lucide-react'
import type { ErrorResponse } from '../../types/api'

interface ErrorAlertProps {
  error: ErrorResponse | null
  onDismiss?: () => void
  canDismiss?: boolean
}

export function ErrorAlert({ error, onDismiss, canDismiss }: ErrorAlertProps) {
  if (!error) return null
  return (
    <div className="alert alert-error" role="alert" aria-live="assertive">
      <span className="alert-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      </span>
      <div className="alert-body">
        <h3 className="alert-title">{error.message}</h3>
        {error.errors && Object.keys(error.errors).length > 0 && (
          <p className="alert-message">
            {Object.entries(error.errors)
              .map(([field, message]) => `${field}: ${message}`)
              .join(' · ')}
          </p>
        )}
      </div>
      {canDismiss && (
        <button
          type="button"
          className="alert-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss error"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
