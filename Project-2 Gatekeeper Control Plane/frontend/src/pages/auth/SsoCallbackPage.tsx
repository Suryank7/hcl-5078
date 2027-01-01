import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import type { ErrorResponse } from '../../types/api'

export function SsoCallbackPage() {
  const { completeSso } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState<ErrorResponse | null>(null)

  useEffect(() => {
    const token = searchParams.get('token')
    if (!token) {
      setError({
        status: 400,
        message: 'SSO sign-in did not return a token.',
        errors: null,
        timestamp: new Date().toISOString(),
      })
      return
    }
    try {
      completeSso(token)
      navigate('/', { replace: true })
    } catch {
      setError({
        status: 400,
        message: 'SSO token is invalid.',
        errors: null,
        timestamp: new Date().toISOString(),
      })
    }
  }, [completeSso, navigate, searchParams])

  return (
    <div className="sign-in-page">
      <section className="sign-in-form-section" aria-labelledby="sso-heading">
        <div className="sign-in-card">
          <h1 id="sso-heading" className="sign-in-card__title">
            Completing sign-in
          </h1>
          <p className="sign-in-card__subtitle">Please wait while we finish SSO sign-in.</p>
          <ErrorAlert error={error} />
          {error && (
            <a href="/sign-in" className="sign-in-card__switch">
              Back to sign in
            </a>
          )}
        </div>
      </section>
    </div>
  )
}
