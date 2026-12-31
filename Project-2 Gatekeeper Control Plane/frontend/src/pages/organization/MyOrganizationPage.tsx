import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Card } from '../../components/common/Card'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { StatusPill } from '../../components/common/StatusPill'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { tenantOrganizationApi } from '../../api/organizations.api'
import type { OrganizationResponse, OrganizationStatus } from '../../types/api'

function apiErrorMessage(error: unknown, fallback: string) {
  const ax = error as { response?: { data?: { message?: string } }; message?: string } | null
  return ax?.response?.data?.message ?? ax?.message ?? fallback
}

function statusTone(status: OrganizationStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'ACTIVE') return 'success'
  if (status === 'PENDING') return 'warning'
  if (status === 'SUSPENDED') return 'danger'
  return 'neutral'
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export function MyOrganizationPage() {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const orgQuery = useQuery({
    queryKey: ['tenant-organization'],
    queryFn: tenantOrganizationApi.get,
  })

  useEffect(() => {
    if (orgQuery.data) setName(orgQuery.data.name)
  }, [orgQuery.data])

  const updateMutation = useMutation({
    mutationFn: (value: string) => tenantOrganizationApi.update({ name: value }),
    onSuccess: (saved) => {
      qc.setQueryData(['tenant-organization'], saved)
      setFormError(null)
      setNotice(`Organization "${saved.name}" updated.`)
    },
    onError: (err) => setFormError(apiErrorMessage(err, 'Could not update organization.')),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setFormError('Organization name is required.')
      return
    }
    setFormError(null)
    setNotice(null)
    updateMutation.mutate(name.trim())
  }

  const breadcrumb = <Breadcrumb items={[{ label: 'Tenant' }, { label: 'Organization' }]} />

  if (orgQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader
          title="Organization"
          subtitle="View and rename your organization."
          breadcrumb={breadcrumb}
        />
        <div className="card">
          <LoadingSkeleton rows={4} height={34} />
        </div>
      </div>
    )
  }

  if (orgQuery.isError) {
    const statusCode = (orgQuery.error as { response?: { status?: number } } | null)?.response?.status
    return (
      <div className="page">
        <PageHeader
          title="Organization"
          subtitle="View and rename your organization."
          breadcrumb={breadcrumb}
        />
        <ErrorAlert
          error={{
            status: statusCode ?? 0,
            message:
              statusCode === 403
                ? 'You do not have permission to view this organization.'
                : 'Failed to load organization.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  const org = orgQuery.data as OrganizationResponse

  return (
    <div className="page">
      <PageHeader
        title="Organization"
        subtitle="View and rename your organization."
        breadcrumb={breadcrumb}
      />

      {notice && (
        <p className="page-note" role="status">
          {notice}
        </p>
      )}

      <Card title={org.name} subtitle="Organization details">
        <div className="form-grid form-grid--2">
          <div>
            <span className="cell-sub">Slug</span>
            <div className="mono">{org.slug}</div>
          </div>
          <div>
            <span className="cell-sub">Status</span>
            <div>
              <StatusPill tone={statusTone(org.status)} caps small>
                {org.status}
              </StatusPill>
            </div>
          </div>
          <div>
            <span className="cell-sub">Created</span>
            <div>{formatDate(org.createdAt)}</div>
          </div>
          <div>
            <span className="cell-sub">Updated</span>
            <div>{formatDate(org.updatedAt)}</div>
          </div>
        </div>
      </Card>

      <Card title="Rename organization" subtitle="Only the organization name can be changed.">
        <form onSubmit={handleSubmit} noValidate>
          <Input
            label="Organization name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Acme Corp"
            error={formError && !name.trim() ? 'Organization name is required' : undefined}
          />

          {formError && (
            <ErrorAlert
              error={{
                status: 0,
                message: formError,
                errors: null,
                timestamp: new Date().toISOString(),
              }}
              canDismiss
              onDismiss={() => setFormError(null)}
            />
          )}

          <div className="before-saving-actions">
            <Button type="submit" loading={updateMutation.isPending}>
              Save name
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}