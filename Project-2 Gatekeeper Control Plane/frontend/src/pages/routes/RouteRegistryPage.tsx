import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { DataTable } from '../../components/common/DataTable'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { StatusPill } from '../../components/common/StatusPill'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { ConfirmationDialog } from '../../components/common/ConfirmationDialog'
import { useToast } from '../../components/common/Toast'
import { routesApi } from '../../api/routes.api'
import type { RouteResponse } from '../../types/api'

function formatUpstream(route: RouteResponse) {
  const base = route.targetBaseUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  const prefix = route.targetPathPrefix === '/' ? '' : route.targetPathPrefix
  return `${base}${prefix}`
}

function routeErrorMessage(error: unknown, fallback: string) {
  const ax = error as { response?: { data?: { message?: string } }; message?: string } | null
  return ax?.response?.data?.message ?? ax?.message ?? fallback
}

export function RouteRegistryPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['routes'],
    queryFn: routesApi.list,
  })

  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [method, setMethod] = useState('')
  const [status, setStatus] = useState('')
  const [openMenuId, setOpenMenuId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RouteResponse | null>(null)
  const menuAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearch(q)
  }, [searchParams])

  useEffect(() => {
    if (openMenuId === null) return
    const onPointerDown = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return
      if (!menuAreaRef.current?.contains(event.target)) setOpenMenuId(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [openMenuId])

  const methods = useMemo(() => {
    const set = new Set<string>()
    data?.forEach((r) => r.allowedMethods.forEach((m) => set.add(m)))
    return Array.from(set).sort()
  }, [data])

  const filtered = useMemo(() => {
    if (!data) return []
    return data.filter((r) => {
      const q = search.trim().toLowerCase()
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !r.routeId.toLowerCase().includes(q) &&
        !r.pathPattern.toLowerCase().includes(q)
      ) {
        return false
      }
      if (method && !r.allowedMethods.includes(method)) return false
      if (status === 'active' && !r.active) return false
      if (status === 'inactive' && r.active) return false
      return true
    })
  }, [data, search, method, status])

  const deleteMutation = useMutation({
    mutationFn: (id: number) => routesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routes'] })
      setDeleteTarget(null)
      showToast('Route deleted.', 'success')
    },
    onError: (err) => {
      setDeleteTarget(null)
      showToast(routeErrorMessage(err, 'Failed to delete route.'), 'error')
    },
  })

  const statusMutation = useMutation({
    mutationFn: (route: RouteResponse) =>
      routesApi.changeStatus(route.id, { active: !route.active }),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['routes'] })
      qc.invalidateQueries({ queryKey: ['route', String(updated.id)] })
      showToast(updated.active ? 'Route activated.' : 'Route deactivated.', 'success')
    },
    onError: (err) => {
      showToast(routeErrorMessage(err, 'Failed to update route status.'), 'error')
    },
  })

  const clearFilters = () => {
    setSearch('')
    setMethod('')
    setStatus('')
  }

  const breadcrumb = <Breadcrumb items={[{ label: 'Workspace' }, { label: 'API Routes' }]} />
  const badge = (
    <StatusPill tone="warning" caps className="page-badge">
      Route registry
    </StatusPill>
  )
  const title = 'API Routes'
  const subtitle = 'Browse and inspect route definitions managed through the control plane.'

  if (isLoading) {
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={badge} />
        <div className="card">
          <LoadingSkeleton rows={6} height={34} />
        </div>
      </div>
    )
  }

  if (isError) {
    const ax = error as { response?: { status?: number } } | null
    const statusCode = ax?.response?.status
    const message =
      statusCode === 403
        ? 'You do not have permission to view routes.'
        : 'Failed to load routes'
    return (
      <div className="page">
        <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={badge} />
        <ErrorAlert
          error={{
            status: statusCode ?? 0,
            message,
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
      </div>
    )
  }

  const hasRoutes = !!data && data.length > 0

  return (
    <div className="page">
      <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} actions={badge} />

      <div className="filter-strip registry-filter">
        <div className="filter-strip__search">
          <Search size={20} aria-hidden="true" />
          <Input
            label="Search"
            showLabel={false}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search routes"
            aria-label="Search routes"
          />
        </div>
        <Select
          label="Method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          options={[
            { value: '', label: 'All methods' },
            ...methods.map((m) => ({ value: m, label: m })),
          ]}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: '', label: 'All states' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
        <Button variant="ghost" className="filter-strip__clear" onClick={clearFilters}>
          Clear filters
        </Button>
        <div className="filter-strip__spacer" />
        <Button onClick={() => navigate('/routes/new')}>
          <Plus size={19} aria-hidden="true" />
          New route
        </Button>
      </div>

      <section className="card card--table registry-card" aria-label="Registered routes">
        {!hasRoutes ? (
          <EmptyState
            title="No routes registered"
            message="Create your first route to get started."
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matching routes" message="Try adjusting your filters." />
        ) : (
          <div ref={menuAreaRef}>
            <DataTable<RouteResponse>
              rows={filtered}
              keyField="id"
              caption="Registered API routes"
              onRowClick={(row) => navigate(`/routes/${row.id}`)}
              columns={[
                {
                  key: 'name',
                  header: 'Route',
                  render: (r) => (
                    <>
                      <div className="cell-primary">{r.name}</div>
                      <span className="cell-sub mono">{r.routeId}</span>
                    </>
                  ),
                },
                {
                  key: 'pathPattern',
                  header: 'Public path',
                  render: (r) => <span className="path-link">{r.pathPattern}</span>,
                },
                {
                  key: 'allowedMethods',
                  header: 'Methods',
                  render: (r) => <span className="cell-methods">{r.allowedMethods.join(', ')}</span>,
                },
                {
                  key: 'upstream',
                  header: 'Upstream',
                  render: (r) => (
                    <span className="cell-mono" title={`${r.targetBaseUrl}${r.targetPathPrefix}`}>
                      {formatUpstream(r)}
                    </span>
                  ),
                },
                {
                  key: 'active',
                  header: 'State',
                  render: (r) => (
                    <StatusPill
                      tone={r.active ? 'success' : 'neutral'}
                      caps
                      small
                      className="registry-state-pill"
                    >
                      {r.active ? 'Active' : 'Inactive'}
                    </StatusPill>
                  ),
                },
                {
                  key: 'actions',
                  header: '',
                  className: 'col-actions',
                  render: (r) => (
                    <div className="row-menu">
                      <button
                        type="button"
                        className="row-menu__trigger"
                        aria-label={`Actions for ${r.name}`}
                        aria-haspopup="menu"
                        aria-expanded={openMenuId === r.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenMenuId((current) => (current === r.id ? null : r.id))
                        }}
                      >
                        <MoreHorizontal size={20} aria-hidden="true" />
                      </button>
                      {openMenuId === r.id && (
                        <div className="row-menu__list" role="menu" aria-label={`Actions for ${r.name}`}>
                          <button
                            type="button"
                            role="menuitem"
                            className="row-menu__item"
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuId(null)
                              navigate(`/routes/${r.id}`)
                            }}
                          >
                            <Eye size={15} aria-hidden="true" />
                            View details
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="row-menu__item"
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuId(null)
                              navigate(`/routes/${r.id}/edit`)
                            }}
                          >
                            <Pencil size={15} aria-hidden="true" />
                            Edit route
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="row-menu__item"
                            disabled={statusMutation.isPending}
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuId(null)
                              statusMutation.mutate(r)
                            }}
                          >
                            <Power size={15} aria-hidden="true" />
                            {r.active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="row-menu__item row-menu__item--danger"
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuId(null)
                              setDeleteTarget(r)
                            }}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            Delete route
                          </button>
                        </div>
                      )}
                    </div>
                  ),
                },
              ]}
            />
            <div className="table-footer">
              <span>
                {filtered.length} {filtered.length === 1 ? 'route' : 'routes'}
              </span>
              <span>
                Rows 1–{filtered.length}
              </span>
            </div>
          </div>
        )}
      </section>

      <p className="page-note">
        Route definitions are loaded from the API management service. Filtering is applied to the
        route records currently returned for your workspace.
      </p>

      <ConfirmationDialog
        open={deleteTarget !== null}
        title="Delete route?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? This removes the route definition from the control plane and cannot be undone.`
            : ''
        }
        confirmLabel="Delete route"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
        busy={deleteMutation.isPending}
      />
    </div>
  )
}
