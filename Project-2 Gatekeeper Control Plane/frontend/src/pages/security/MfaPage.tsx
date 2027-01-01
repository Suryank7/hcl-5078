import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Card } from '../../components/common/Card'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { mfaApi } from '../../api/mfa.api'
import type { MfaEnrollmentResponse } from '../../api/mfa.api'

function apiErrorMessage(error: unknown, fallback: string) {
  const ax = error as { response?: { data?: { message?: string } }; message?: string } | null
  return ax?.response?.data?.message ?? ax?.message ?? fallback
}

export function MfaPage() {
  const [enrollment, setEnrollment] = useState<MfaEnrollmentResponse | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const enrollMutation = useMutation({
    mutationFn: () => mfaApi.enroll(),
    onSuccess: (data) => {
      setEnrollment(data)
      setMessage('Scan or enter the secret in your authenticator app, then verify a code.')
      setError(null)
    },
    onError: (err) => setError(apiErrorMessage(err, 'Could not start MFA enrollment.')),
  })

  const verifyMutation = useMutation({
    mutationFn: (code: string) => mfaApi.verify(code),
    onSuccess: () => {
      setEnrollment(null)
      setVerifyCode('')
      setMessage('MFA is now enabled.')
      setError(null)
    },
    onError: (err) => setError(apiErrorMessage(err, 'Could not verify MFA code.')),
  })

  const disableMutation = useMutation({
    mutationFn: ({ password, code }: { password: string; code: string }) =>
      mfaApi.disable(password, code),
    onSuccess: () => {
      setDisablePassword('')
      setDisableCode('')
      setMessage('MFA is now disabled.')
      setError(null)
    },
    onError: (err) => setError(apiErrorMessage(err, 'Could not disable MFA.')),
  })

  const handleVerify = (event: FormEvent) => {
    event.preventDefault()
    if (!verifyCode.trim()) {
      setError('MFA code is required.')
      return
    }
    setError(null)
    verifyMutation.mutate(verifyCode.trim())
  }

  const handleDisable = (event: FormEvent) => {
    event.preventDefault()
    if (!disablePassword || !disableCode.trim()) {
      setError('Password and MFA code are required.')
      return
    }
    setError(null)
    disableMutation.mutate({ password: disablePassword, code: disableCode.trim() })
  }

  const breadcrumb = <Breadcrumb items={[{ label: 'Security' }, { label: 'MFA' }]} />

  return (
    <div className="page">
      <PageHeader
        title="Multi-factor authentication"
        subtitle="Enroll, verify, or disable TOTP for your account."
        breadcrumb={breadcrumb}
      />

      {message && (
        <p className="page-note" role="status">
          {message}
        </p>
      )}

      {error && (
        <ErrorAlert
          error={{ status: 0, message: error, errors: null, timestamp: new Date().toISOString() }}
          canDismiss
          onDismiss={() => setError(null)}
        />
      )}

      <Card title="Enroll" subtitle="Create a new TOTP secret.">
        <div className="before-saving-actions">
          <Button
            variant="secondary"
            loading={enrollMutation.isPending}
            disabled={enrollMutation.isPending}
            onClick={() => enrollMutation.mutate()}
          >
            Start enrollment
          </Button>
        </div>

        {enrollment && (
          <div className="form-grid">
            <div>
              <span className="cell-sub">Secret</span>
              <div className="mono">{enrollment.secret}</div>
            </div>
            <div>
              <span className="cell-sub">Provisioning URI</span>
              <div className="mono">{enrollment.provisioningUri}</div>
            </div>
            <form onSubmit={handleVerify} noValidate>
              <Input
                label="Verification code"
                name="mfaCode"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="123456"
              />
              <div className="before-saving-actions">
                <Button type="submit" loading={verifyMutation.isPending}>
                  Verify and enable
                </Button>
              </div>
            </form>
          </div>
        )}
      </Card>

      <Card title="Disable MFA" subtitle="Requires your password and a current code.">
        <form onSubmit={handleDisable} noValidate>
          <Input
            label="Password"
            name="password"
            type="password"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
          />
          <Input
            label="MFA code"
            name="mfaCode"
            value={disableCode}
            onChange={(e) => setDisableCode(e.target.value)}
            placeholder="123456"
          />
          <div className="before-saving-actions">
            <Button
              variant="secondary"
              type="submit"
              loading={disableMutation.isPending}
            >
              Disable MFA
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
