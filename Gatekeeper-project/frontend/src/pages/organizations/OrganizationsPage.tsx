import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Card } from '../../components/common/Card'
import { DataTable } from '../../components/common/DataTable'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { StatusPill } from '../../components/common/StatusPill'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { ConfirmationDialog } from '../../components/common/ConfirmationDialog'
import { useAuth } from '../../features/auth/AuthContext'
import { organizationsApi } from '../../api/organizations.api'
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

export function OrganizationsPage() {
  const { user } = useAuth()
  const isPlatform = user?.role === 'PLATFORM_ADMIN'
  const qc = useQueryClient()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<OrganizationResponse | null>(null)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<OrganizationResponse | null>(null)

  const [adminOrg, setAdminOrg] = useState<OrganizationResponse | null>(null)
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminEnabled, setAdminEnabled] = useState(true)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [adminNotice, setAdminNotice] = useState<string | null>(null)
  const [deleteAdminOpen, setDeleteAdminOpen] = useState(false)

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: organizationsApi.list,
    enabled: isPlatform,
  })

  const adminQuery = useQuery({
    queryKey: ['tenant-admin', adminOrg?.id],
    queryFn: () => organizationsApi.getTenantAdmin(adminOrg!.id),
    enabled: isPlatform && adminOrg !== null,
    retry: false,
  })

  useEffect(() => {
    if (adminQuery.data) {
      setAdminUsername(adminQuery.data.username)
      setAdminPassword('')
      setAdminEnabled(adminQuery.data.enabled)
    }
  }, [adminQuery.data])

  const invalidateOrgs = () => qc.invalidateQueries({ queryKey: ['organizations'] })

  const orgMutation = useMutation({
    mutationFn: (payload: { id?: number; name: string; slug: string }) =>
      payload.id
        ? organizationsApi.update(payload.id, { name: payload.name, slug: payload.slug })
        : organizationsApi.create({ name: payload.name, slug: payload.slug }),
    onSuccess: (saved, payload) => {
      invalidateOrgs()
      setFormOpen(false)
      setEditing(null)
      setFormError(null)
      setNotice(
        payload.id
          ? `Organization "${saved.name}" updated.`
          : `Organization "${saved.name}" created in PENDING status.`,
      )
    },
    onError: (err) => setFormError(apiErrorMessage(err, 'Could not save organization.')),
  })

  const statusMutation = useMutation({
    mutationFn: (payload: { id: number; status: OrganizationStatus }) =>
      organizationsApi.changeStatus(payload.id, { status: payload.status }),
    onSuccess: (saved) => {
      invalidateOrgs()
      setBannerError(null)
      setNotice(`Organization "${saved.name}" is now ${saved.status}.`)
      if (adminOrg?.id === saved.id) setAdminOrg(saved)
    },
    onError: (err) =>
      setBannerError(apiErrorMessage(err, 'Could not change organization status.')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => organizationsApi.delete(id),
    onSuccess: (_data, id) => {
      invalidateOrgs()
      setDeleteTarget(null)
      setBannerError(null)
      setNotice('Organization deleted.')
      if (adminOrg?.id === id) setAdminOrg(null)
    },
    onError: (err) => {
      setDeleteTarget(null)
      setBannerError(apiErrorMessage(err, 'Could not delete organization.'))
    },
  })

  const saveAdminMutation = useMutation({
    mutationFn: (payload: {
      orgId: number
      exists: boolean
      username: string
      password: string
      enabled: boolean
    }) =>
      payload.exists
        ? organizationsApi.updateTenantAdmin(payload.orgId, {
            username: payload.username,
            password: payload.password,
            enabled: payload.enabled,
          })
        : organizationsApi.createTenantAdmin(payload.orgId, {
            username: payload.username,
            password: payload.password,
            enabled: payload.enabled,
          }),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['tenant-admin', saved.organizationId] })
      setAdminPassword('')
      setAdminError(null)
      setAdminNotice(`Tenant administrator "${saved.username}" saved.`)
    },
    onError: (err) => setAdminError(apiErrorMessage(err, 'Could not save tenant administrator.')),
  })

  const deleteAdminMutation = useMutation({
    mutationFn: (orgId: number) => organizationsApi.deleteTenantAdmin(orgId),
    onSuccess: (_data, orgId) => {
      qc.invalidateQueries({ queryKey: ['tenant-admin', orgId] })
      setDeleteAdminOpen(false)
      setAdminUsername('')
      setAdminPassword('')
      setAdminEnabled(true)
      setAdminError(null)
      setAdminNotice('Tenant administrator deleted.')
    },
    onError: (err) => {
      setDeleteAdminOpen(false)
      setAdminError(apiErrorMessage(err, 'Could not delete tenant administrator.'))
    },
  })

  if (!isPlatform) {
    return (
      <div className="page">
        <PageHeader
          title="Organizations"
          subtitle="Create organizations and manage their tenant administrators."
          breadcrumb={<Breadcrumb items={[{ label: 'Platform' }, { label: 'Organizations' }]} />}
        />
        <ErrorAlert
          error={{
            status: 403,
            message: 'You do not have permission to manage organizations.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  const openCreate = () => {
    setEditing(null)
    setName('')
    setSlug('')
    setFormError(null)
    setNotice(null)
    setFormOpen(true)
  }

  const openEdit = (org: OrganizationResponse) => {
    setEditing(org)
    setName(org.name)
    setSlug(org.slug)
    setFormError(null)
    setNotice(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setFormError(null)
  }

  const handleOrgSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !slug.trim()) {
      setFormError('Organization name and slug are required.')
      return
    }
    setFormError(null)
    orgMutation.mutate({
      id: editing?.id,
      name: name.trim(),
      slug: slug.trim(),
    })
  }

  const openAdmin = (org: OrganizationResponse) => {
    setAdminOrg(org)
    setAdminUsername('')
    setAdminPassword('')
    setAdminEnabled(true)
    setAdminError(null)
    setAdminNotice(null)
  }

  const handleAdminSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!adminOrg) return
    if (!adminUsername.trim()) {
      setAdminError('Username is required.')
      return
    }
    if (adminPassword.length < 8) {
      setAdminError('Password must be at least 8 characters.')
      return
    }
    setAdminError(null)
    setAdminNotice(null)
    saveAdminMutation.mutate({
      orgId: adminOrg.id,
      exists: !!adminQuery.data,
      username: adminUsername.trim(),
      password: adminPassword,
      enabled: adminEnabled,
    })
  }

  const adminStatus = (adminQuery.error as { response?: { status?: number } } | null)
    ?.response?.status
  const adminNotFound = adminQuery.isError && adminStatus === 404
  const hasAdmin = !!adminQuery.data

  const breadcrumb = <Breadcrumb items={[{ label: 'Platform' }, { label: 'Organizations' }]} />

  if (orgsQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader
          title="Organizations"
          subtitle="Create organizations and manage their tenant administrators."
          breadcrumb={breadcrumb}
        />
        <div className="card">
          <LoadingSkeleton rows={6} height={34} />
        </div>
      </div>
    )
  }

  if (orgsQuery.isError) {
    const statusCode = (orgsQuery.error as { response?: { status?: number } } | null)?.response
      ?.status
    return (
      <div className="page">
        <PageHeader
          title="Organizations"
          subtitle="Create organizations and manage their tenant administrators."
          breadcrumb={breadcrumb}
        />
        <ErrorAlert
          error={{
            status: statusCode ?? 0,
            message:
              statusCode === 403
                ? 'You do not have permission to manage organizations.'
                : 'Failed to load organizations.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  const organizations = orgsQuery.data ?? []

  return (
    <div className="page">
      <PageHeader
        title="Organizations"
        subtitle="Create organizations and manage their tenant administrators."
        breadcrumb={breadcrumb}
        actions={
          <Button onClick={openCreate}>
            <Plus size={19} aria-hidden="true" />
            New organization
          </Button>
        }
      />

      {notice && (
        <p className="page-note" role="status">
          {notice}
        </p>
      )}

      {bannerError && (
        <ErrorAlert
          error={{
            status: 0,
            message: bannerError,
            errors: null,
            timestamp: new Date().toISOString(),
          }}
          canDismiss
          onDismiss={() => setBannerError(null)}
        />
      )}

      {formOpen && (
        <Card
          title={editing ? 'Edit organization' : 'New organization'}
          subtitle={
            editing
              ? 'Update the organization name and slug.'
              : 'New organizations start in PENDING status until you activate them.'
          }
        >
          <form onSubmit={handleOrgSubmit} noValidate>
            <div className="form-grid form-grid--2">
              <Input
                label="Organization name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Acme Corp"
                error={formError && !name.trim() ? 'Organization name is required' : undefined}
              />
              <Input
                label="Slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. acme"
                helper="Lowercase letters, numbers and single hyphens. Routes use /<slug>/ as prefix."
                error={formError && !slug.trim() ? 'Slug is required' : undefined}
              />
            </div>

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
              <Button variant="secondary" onClick={closeForm}>
                Cancel
              </Button>
              <Button type="submit" loading={orgMutation.isPending}>
                Save organization
              </Button>
            </div>
          </form>
        </Card>
      )}

      {adminOrg && (
        <Card
          title={`Tenant administrator · ${adminOrg.name}`}
          subtitle={
            hasAdmin
              ? 'Each organization has exactly one tenant administrator. Update the account or change its password.'
              : adminNotFound
                ? 'This organization has no tenant administrator yet. Create one to let the tenant sign in.'
                : 'Loading tenant administrator.'
          }
          actions={
            <Button variant="ghost" onClick={() => setAdminOrg(null)}>
              Close
            </Button>
          }
        >
          {adminQuery.isLoading && !adminNotFound && (
            <LoadingSkeleton rows={3} height={28} />
          )}

          {adminQuery.isError && !adminNotFound && (
            <ErrorAlert
              error={{
                status: adminStatus ?? 0,
                message: 'Failed to load tenant administrator.',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}

          {!adminQuery.isLoading && !adminQuery.isError && adminQuery.data !== undefined && (
            <p className="page-note">
              Username: <span className="mono">{adminQuery.data.username}</span>
            </p>
          )}

          {adminNotFound && (
            <p className="page-note">No tenant administrator exists for this organization.</p>
          )}

          {!adminQuery.isLoading && (hasAdmin || adminNotFound) && (
            <form onSubmit={handleAdminSubmit} noValidate>
              <div className="form-grid form-grid--2">
                <Input
                  label="Username"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="e.g. acme-admin"
                />
                <Input
                  label={hasAdmin ? 'New password' : 'Password'}
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  helper={
                    hasAdmin
                      ? 'Saving saves this password for the tenant administrator.'
                      : 'Minimum 8 characters.'
                  }
                />
              </div>

              <label className="switch-row">
                <span className="switch-row__text">
                  <span className="switch-row__title">Account enabled</span>
                  <span className="switch-row__hint">
                    Disabled accounts cannot sign in to the tenant workspace.
                  </span>
                </span>
                <input
                  type="checkbox"
                  className="switch-row__input"
                  checked={adminEnabled}
                  onChange={(e) => setAdminEnabled(e.target.checked)}
                />
                <span className="switch-row__track" aria-hidden="true">
                  <span className="switch-row__thumb" />
                </span>
              </label>

              {adminError && (
                <ErrorAlert
                  error={{
                    status: 0,
                    message: adminError,
                    errors: null,
                    timestamp: new Date().toISOString(),
                  }}
                  canDismiss
                  onDismiss={() => setAdminError(null)}
                />
              )}

              {adminNotice && (
                <p className="page-note" role="status">
                  {adminNotice}
                </p>
              )}

              <div className="before-saving-actions">
                {hasAdmin && (
                  <Button
                    variant="danger"
                    onClick={() => setDeleteAdminOpen(true)}
                    disabled={deleteAdminMutation.isPending}
                  >
                    Delete tenant admin
                  </Button>
                )}
                <Button type="submit" loading={saveAdminMutation.isPending}>
                  {hasAdmin ? 'Update tenant administrator' : 'Create tenant administrator'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      <section className="card card--table" aria-label="Organizations">
        {organizations.length === 0 ? (
          <EmptyState
            title="No organizations yet"
            message="Create an organization, add its tenant administrator, then set the organization to ACTIVE."
          />
        ) : (
          <DataTable<OrganizationResponse>
            rows={organizations}
            keyField="id"
            caption="Organizations"
            columns={[
              {
                key: 'name',
                header: 'Organization',
                render: (org) => (
                  <>
                    <div className="cell-primary">{org.name}</div>
                    <span className="cell-sub mono">{org.slug}</span>
                  </>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (org) => (
                  <StatusPill tone={statusTone(org.status)} caps small>
                    {org.status}
                  </StatusPill>
                ),
              },
              {
                key: 'createdAt',
                header: 'Created',
                render: (org) => <span className="cell-sub">{formatDate(org.createdAt)}</span>,
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (org) => (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <Button variant="ghost" className="btn-sm" onClick={() => openEdit(org)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      className="btn-sm"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: org.id,
                          status: org.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                        })
                      }
                    >
                      {org.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </Button>
                    <Button variant="ghost" className="btn-sm" onClick={() => openAdmin(org)}>
                      Tenant admin
                    </Button>
                    <Button
                      variant="ghost"
                      className="btn-sm"
                      onClick={() => setDeleteTarget(org)}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </section>

      <p className="page-note">
        Organization lifecycle: create the organization, create its tenant administrator, then set
        the status to ACTIVE. Suspending or deleting an organization blocks tenant sign-in and
        removes its routes from the gateway.
      </p>

      <ConfirmationDialog
        open={deleteTarget !== null}
        title="Delete organization?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? This soft-deletes the organization and blocks its tenant sign-in.`
            : ''
        }
        confirmLabel="Delete organization"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
        busy={deleteMutation.isPending}
      />

      <ConfirmationDialog
        open={deleteAdminOpen}
        title="Delete tenant administrator?"
        message={
          adminOrg
            ? `Delete the tenant administrator for "${adminOrg.name}"? The tenant will not be able to sign in.`
            : ''
        }
        confirmLabel="Delete tenant admin"
        onConfirm={() => {
          if (adminOrg) deleteAdminMutation.mutate(adminOrg.id)
        }}
        onCancel={() => setDeleteAdminOpen(false)}
        busy={deleteAdminMutation.isPending}
      />
    </div>
  )
}
