import { useState, type FormEvent } from 'react'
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
import type { OrganizationResponse, OrganizationStatus, TenantAdminResponse } from '../../types/api'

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
  const [adminFormOpen, setAdminFormOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<TenantAdminResponse | null>(null)
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminEnabled, setAdminEnabled] = useState(true)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [adminNotice, setAdminNotice] = useState<string | null>(null)
  const [deleteAdminTarget, setDeleteAdminTarget] = useState<TenantAdminResponse | null>(null)

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: organizationsApi.list,
    enabled: isPlatform,
  })

  const adminsQuery = useQuery({
    queryKey: ['tenant-admins', adminOrg?.id],
    queryFn: () => organizationsApi.listTenantAdmins(adminOrg!.id),
    enabled: isPlatform && adminOrg !== null,
    retry: false,
  })

  const invalidateOrgs = () => qc.invalidateQueries({ queryKey: ['organizations'] })
  const invalidateAdmins = (orgId?: number) =>
    qc.invalidateQueries({ queryKey: ['tenant-admins', orgId ?? adminOrg?.id] })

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
      adminId?: number
      username: string
      password: string
      enabled: boolean
    }) =>
      payload.adminId
        ? organizationsApi.updateTenantAdminById(payload.orgId, payload.adminId, {
            username: payload.username,
            password: payload.password,
            enabled: payload.enabled,
          })
        : organizationsApi.createTenantAdminById(payload.orgId, {
            username: payload.username,
            password: payload.password,
            enabled: payload.enabled,
          }),
    onSuccess: (saved) => {
      invalidateAdmins(saved.organizationId ?? adminOrg?.id)
      setAdminPassword('')
      setAdminError(null)
      setAdminNotice(`Tenant administrator "${saved.username}" saved.`)
      setAdminFormOpen(false)
      setEditingAdmin(null)
    },
    onError: (err) => setAdminError(apiErrorMessage(err, 'Could not save tenant administrator.')),
  })

  const deleteAdminMutation = useMutation({
    mutationFn: (payload: { orgId: number; adminId: number }) =>
      organizationsApi.deleteTenantAdminById(payload.orgId, payload.adminId),
    onSuccess: (_data, payload) => {
      invalidateAdmins(payload.orgId)
      setDeleteAdminTarget(null)
      setAdminError(null)
      setAdminNotice('Tenant administrator deleted.')
    },
    onError: (err) => {
      setDeleteAdminTarget(null)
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
    setAdminFormOpen(false)
    setEditingAdmin(null)
    setAdminUsername('')
    setAdminPassword('')
    setAdminEnabled(true)
    setAdminError(null)
    setAdminNotice(null)
  }

  const openEditAdmin = (admin: TenantAdminResponse) => {
    setEditingAdmin(admin)
    setAdminUsername(admin.username)
    setAdminPassword('')
    setAdminEnabled(admin.enabled)
    setAdminError(null)
    setAdminNotice(null)
    setAdminFormOpen(true)
  }

  const openNewAdmin = () => {
    setEditingAdmin(null)
    setAdminUsername('')
    setAdminPassword('')
    setAdminEnabled(true)
    setAdminError(null)
    setAdminNotice(null)
    setAdminFormOpen(true)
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
      adminId: editingAdmin?.id,
      username: adminUsername.trim(),
      password: adminPassword,
      enabled: adminEnabled,
    })
  }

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
  const admins = adminsQuery.data ?? []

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
          title={`Tenant administrators · ${adminOrg.name}`}
          subtitle="An organization can have several tenant administrators. Each can sign in to the tenant workspace."
          actions={
            <Button variant="ghost" onClick={() => setAdminOrg(null)}>
              Close
            </Button>
          }
        >
          {adminsQuery.isLoading && <LoadingSkeleton rows={3} height={28} />}

          {adminsQuery.isError && (
            <ErrorAlert
              error={{
                status: (adminsQuery.error as { response?: { status?: number } } | null)?.response
                  ?.status ?? 0,
                message: 'Failed to load tenant administrators.',
                errors: null,
                timestamp: new Date().toISOString(),
              }}
            />
          )}

          {!adminsQuery.isLoading && !adminsQuery.isError && (
            <>
              {admins.length === 0 ? (
                <p className="page-note">No tenant administrators exist for this organization.</p>
              ) : (
                <DataTable<TenantAdminResponse>
                  rows={admins}
                  keyField="id"
                  caption="Tenant administrators"
                  columns={[
                    {
                      key: 'username',
                      header: 'Username',
                      render: (admin) => <span className="mono">{admin.username}</span>,
                    },
                    {
                      key: 'enabled',
                      header: 'Enabled',
                      render: (admin) => (admin.enabled ? 'Yes' : 'No'),
                    },
                    {
                      key: 'actions',
                      header: 'Actions',
                      render: (admin) => (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <Button
                            variant="ghost"
                            className="btn-sm"
                            onClick={() => openEditAdmin(admin)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            className="btn-sm"
                            onClick={() => setDeleteAdminTarget(admin)}
                          >
                            Delete
                          </Button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}

              <div className="before-saving-actions">
                <Button variant="secondary" onClick={openNewAdmin}>
                  Add administrator
                </Button>
              </div>
            </>
          )}

          {adminFormOpen && (
            <form onSubmit={handleAdminSubmit} noValidate style={{ marginTop: '16px' }}>
              <div className="form-grid form-grid--2">
                <Input
                  label="Username"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="e.g. acme-admin"
                />
                <Input
                  label={editingAdmin ? 'New password' : 'Password'}
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  helper={
                    editingAdmin
                      ? 'Saving sets this password for the selected administrator.'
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
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAdminFormOpen(false)
                    setEditingAdmin(null)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={saveAdminMutation.isPending}>
                  {editingAdmin ? 'Update administrator' : 'Create administrator'}
                </Button>
              </div>
            </form>
          )}

          {adminNotice && !adminFormOpen && (
            <p className="page-note" role="status">
              {adminNotice}
            </p>
          )}
        </Card>
      )}

      <section className="card card--table" aria-label="Organizations">
        {organizations.length === 0 ? (
          <EmptyState
            title="No organizations yet"
            message="Create an organization, add its tenant administrators, then set the organization to ACTIVE."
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
                      Tenant admins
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
        Organization lifecycle: create the organization, create at least one tenant administrator,
        then set the status to ACTIVE. Suspending or deleting an organization blocks tenant sign-in
        and removes its routes from the gateway.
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
        open={deleteAdminTarget !== null}
        title="Delete tenant administrator?"
        message={
          deleteAdminTarget
            ? `Delete tenant administrator "${deleteAdminTarget.username}"? That account will no longer be able to sign in.`
            : ''
        }
        confirmLabel="Delete tenant admin"
        onConfirm={() => {
          if (deleteAdminTarget && adminOrg) {
            deleteAdminMutation.mutate({ orgId: adminOrg.id, adminId: deleteAdminTarget.id })
          }
        }}
        onCancel={() => setDeleteAdminTarget(null)}
        busy={deleteAdminMutation.isPending}
      />
    </div>
  )
}