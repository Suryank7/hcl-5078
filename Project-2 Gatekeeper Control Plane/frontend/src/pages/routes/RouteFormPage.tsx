import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useFieldArray, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { StatusPill } from '../../components/common/StatusPill'
import { ConfirmationDialog } from '../../components/common/ConfirmationDialog'
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import { routesApi } from '../../api/routes.api'
import type { ErrorResponse, RouteRequest, RouteResponse } from '../../types/api'

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

const schema = z.object({
  routeId: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  pathPattern: z.string().min(1).max(500),
  targetBaseUrl: z.string().url().max(1000),
  targetPathPrefix: z.string().min(1).max(500).startsWith('/'),
  requestsPerMinute: z.preprocess(
    (v) =>
      v === '' || v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v))
        ? null
        : v,
    z.coerce.number().int().min(1).nullable().optional(),
  ),
  responseTimeoutMs: z.coerce.number().int().min(1),
  idempotencyEnabled: z.boolean(),
  apiKeyRequired: z.boolean(),
  active: z.boolean(),
  allowedMethods: z.array(z.string()).min(1),
  headerRules: z.array(
    z.object({
      direction: z.enum(['REQUEST', 'RESPONSE']),
      action: z.enum(['ADD', 'REMOVE']),
      headerName: z.string().min(1).max(200),
      headerValue: z.string().max(2000).optional(),
    }),
  ),
})

type FormValues = z.infer<typeof schema>

function isValidHttpUrl(value: string) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function RouteFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isEdit = !!id
  const routeIdNum = id ? Number(id) : NaN

  const routeQuery = useQuery({
    queryKey: ['route', id],
    queryFn: () => routesApi.get(routeIdNum),
    enabled: isEdit && !Number.isNaN(routeIdNum),
  })

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting },
    setError,
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      routeId: '',
      name: '',
      pathPattern: '',
      targetBaseUrl: '',
      targetPathPrefix: '/',
      requestsPerMinute: null,
      responseTimeoutMs: 5000,
      idempotencyEnabled: false,
      apiKeyRequired: false,
      active: true,
      allowedMethods: ['GET'],
      headerRules: [],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'headerRules' })

  useEffect(() => {
    if (routeQuery.data) {
      const r: RouteResponse = routeQuery.data
      reset({
        routeId: r.routeId,
        name: r.name,
        pathPattern: r.pathPattern,
        targetBaseUrl: r.targetBaseUrl,
        targetPathPrefix: r.targetPathPrefix,
        requestsPerMinute: r.requestsPerMinute,
        responseTimeoutMs: r.responseTimeoutMs,
        idempotencyEnabled: r.idempotencyEnabled,
        apiKeyRequired: r.apiKeyRequired,
        active: r.active,
        allowedMethods: r.allowedMethods,
        headerRules: r.headerRules.map((h) => ({
          direction: h.direction as 'REQUEST' | 'RESPONSE',
          action: h.action as 'ADD' | 'REMOVE',
          headerName: h.headerName,
          headerValue: h.headerValue ?? '',
        })),
      })
    }
  }, [routeQuery.data, reset])

  const [serverError, setServerError] = useState<ErrorResponse | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const body: RouteRequest = {
        routeId: values.routeId,
        name: values.name,
        pathPattern: values.pathPattern,
        targetBaseUrl: values.targetBaseUrl,
        targetPathPrefix: values.targetPathPrefix,
        requestsPerMinute: values.requestsPerMinute ?? null,
        responseTimeoutMs: values.responseTimeoutMs,
        idempotencyEnabled: values.idempotencyEnabled,
        apiKeyRequired: values.apiKeyRequired,
        active: values.active,
        allowedMethods: values.allowedMethods,
        headerRules: values.headerRules.map((h) => ({
          direction: h.direction,
          action: h.action,
          headerName: h.headerName,
          headerValue: h.headerValue,
        })),
      }
      return isEdit ? routesApi.update(routeIdNum, body) : routesApi.create(body)
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['routes'] })
      if (isEdit) qc.invalidateQueries({ queryKey: ['route', id] })
      navigate(`/routes/${created.id}`)
    },
    onError: (err: unknown) => {
      const ax = err as {
        response?: {
          status?: number
          data?: { message?: string; errors?: Record<string, string>; timestamp?: string }
        }
      }
      const data = ax.response?.data
      setServerError({
        status: ax.response?.status ?? 0,
        message: data?.message ?? 'Request failed',
        errors: data?.errors ?? null,
        timestamp: data?.timestamp ?? new Date().toISOString(),
      })
      if (data?.errors) {
        Object.entries(data.errors).forEach(([field, msg]) => {
          setError(field as keyof FormValues, { message: msg })
        })
      }
    },
  })

  const onSubmit = (values: FormValues) => {
    setServerError(null)
    mutation.mutate(values)
  }

  const handleCancel = () => {
    if (isDirty) setConfirmCancel(true)
    else navigate('/routes')
  }

  const breadcrumb = (
    <Breadcrumb
      items={[
        { label: 'Workspace' },
        { label: 'API Routes', href: '/routes' },
        { label: isEdit ? 'Edit route' : 'New route' },
      ]}
    />
  )

  if (isEdit && routeQuery.isLoading) {
    return (
      <div className="page">
        <PageHeader
          title="Edit route"
          subtitle="Define the public entry path and the upstream destination."
          breadcrumb={breadcrumb}
        />
        <div className="card">
          <LoadingSkeleton rows={6} height={26} />
        </div>
      </div>
    )
  }

  if (isEdit && routeQuery.isError) {
    return (
      <div className="page">
        <PageHeader
          title="Edit route"
          subtitle="Define the public entry path and the upstream destination."
          breadcrumb={breadcrumb}
        />
        <ErrorAlert
          error={{
            status: 0,
            message: 'Failed to load route configuration.',
            errors: null,
            timestamp: new Date().toISOString(),
          }}
        />
        <Button variant="secondary" onClick={() => navigate('/routes')}>
          Back to routes
        </Button>
      </div>
    )
  }

  const values = watch()
  const checklist = [
    { label: 'Route identity is complete', done: !!values.routeId?.trim() && !!values.name?.trim() },
    { label: 'Public path starts with /', done: !!values.pathPattern?.startsWith('/') },
    { label: 'Upstream target is a valid URL', done: isValidHttpUrl(values.targetBaseUrl ?? '') },
    {
      label: 'At least one HTTP method is selected',
      done: Array.isArray(values.allowedMethods) && values.allowedMethods.length > 0,
    },
    {
      label: 'Response timeout is at least 1 ms',
      done: Number(values.responseTimeoutMs) >= 1,
    },
  ]

  return (
    <div className="page">
      <span className="sr-only">{isEdit ? 'Edit route' : 'Create route'}</span>
      <PageHeader
        title={isEdit ? 'Edit route' : 'New route'}
        subtitle="Define the public entry path and the upstream destination."
        breadcrumb={breadcrumb}
        actions={
          <StatusPill tone="warning" caps className="page-badge">
            Route configuration
          </StatusPill>
        }
      />

      <form className="route-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="route-form-layout">
          <Card
            title="Basic configuration"
            subtitle="Fields map directly to the route definition stored by the management service."
          >
            <div className="form-grid form-grid--2">
              <Input
                label="Route ID"
                helper="Unique route key within your organization. It cannot be changed after creation."
                disabled={isEdit}
                error={errors.routeId?.message}
                {...register('routeId')}
              />
              <Input
                label="Route display name"
                placeholder="e.g. Resource lookup"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>

            <div className="form-stack">
              <Input
                label="Public path"
                placeholder="/v1/resources"
                helper="Path syntax and collision validation are handled by the management service."
                error={errors.pathPattern?.message}
                {...register('pathPattern')}
              />

              <div className="form-grid form-grid--2">
                <Input
                  label="Upstream target"
                  placeholder="http://resource-service:8083"
                  helper="Base URL of the upstream service."
                  error={errors.targetBaseUrl?.message}
                  {...register('targetBaseUrl')}
                />
                <Input
                  label="Target path prefix"
                  placeholder="/resources"
                  helper="Must start with /."
                  error={errors.targetPathPrefix?.message}
                  {...register('targetPathPrefix')}
                />
              </div>

              <div className="form-grid form-grid--2">
                <Input
                  label="Requests per minute"
                  type="number"
                  placeholder="Unlimited"
                  helper="Leave blank for no route-level limit."
                  error={errors.requestsPerMinute?.message}
                  {...register('requestsPerMinute')}
                />
                <Input
                  label="Response timeout (ms)"
                  type="number"
                  helper="Maximum time to wait for the upstream response."
                  error={errors.responseTimeoutMs?.message}
                  {...register('responseTimeoutMs')}
                />
              </div>

              <div className="form-field">
                <span className="form-field__label" id="allowed-methods-label">
                  Allowed HTTP methods
                </span>
                <div
                  className="method-toggle-group"
                  role="group"
                  aria-labelledby="allowed-methods-label"
                >
                  {HTTP_METHODS.map((m) => (
                    <label key={m} className="method-toggle">
                      <input
                        type="checkbox"
                        value={m}
                        className="sr-only"
                        {...register('allowedMethods')}
                      />
                      <span>{m}</span>
                    </label>
                  ))}
                </div>
                {errors.allowedMethods && (
                  <p className="form-field__error" role="alert">
                    {errors.allowedMethods.message}
                  </p>
                )}
              </div>

              <div className="form-grid form-grid--2">
                <label className="switch-row">
                  <span className="switch-row__text">
                    <span className="switch-row__title">Idempotency enabled</span>
                    <span className="switch-row__hint">
                      Preserve the idempotency behavior defined for this route.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    className="switch-row__input"
                    {...register('idempotencyEnabled')}
                  />
                  <span className="switch-row__track" aria-hidden="true">
                    <span className="switch-row__thumb" />
                  </span>
                </label>

                <label className="switch-row">
                  <span className="switch-row__text">
                    <span className="switch-row__title">Require API key</span>
                    <span className="switch-row__hint">
                      Callers must send a valid X-API-Key header.
                    </span>
                  </span>
                  <input type="checkbox" className="switch-row__input" {...register('apiKeyRequired')} />
                  <span className="switch-row__track" aria-hidden="true">
                    <span className="switch-row__thumb" />
                  </span>
                </label>

                <label className="switch-row">
                  <span className="switch-row__text">
                    <span className="switch-row__title">Active</span>
                    <span className="switch-row__hint">
                      Inactive routes remain stored but are not served.
                    </span>
                  </span>
                  <input type="checkbox" className="switch-row__input" {...register('active')} />
                  <span className="switch-row__track" aria-hidden="true">
                    <span className="switch-row__thumb" />
                  </span>
                </label>
              </div>
            </div>

            <div className="header-rules-editor">
              <div className="header-rules-editor__head">
                <h3 className="header-rules-editor__title">Header rules</h3>
                <Button
                  variant="secondary"
                  className="btn-sm"
                  onClick={() =>
                    append({
                      direction: 'REQUEST',
                      action: 'ADD',
                      headerName: '',
                      headerValue: '',
                    })
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Add header rule
                </Button>
              </div>
              {fields.length === 0 && (
                <p className="header-rules-empty">
                  No request or response header rules are configured for this route.
                </p>
              )}
              {fields.map((field, idx) => (
                <div key={field.id} className="header-rule-row">
                  <Select
                    label="Direction"
                    {...register(`headerRules.${idx}.direction`)}
                    options={[
                      { value: 'REQUEST', label: 'REQUEST' },
                      { value: 'RESPONSE', label: 'RESPONSE' },
                    ]}
                  />
                  <Select
                    label="Action"
                    {...register(`headerRules.${idx}.action`)}
                    options={[
                      { value: 'ADD', label: 'ADD' },
                      { value: 'REMOVE', label: 'REMOVE' },
                    ]}
                  />
                  <Input label="Header name" {...register(`headerRules.${idx}.headerName`)} />
                  <Input label="Header value" {...register(`headerRules.${idx}.headerValue`)} />
                  <Button
                    variant="ghost"
                    className="header-rule-row__remove"
                    onClick={() => remove(idx)}
                    aria-label={`Remove header rule ${idx + 1}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Before saving" className="before-saving-card">
            <ul className="before-saving-list">
              {checklist.map((item) => (
                <li key={item.label} className={item.done ? 'is-complete' : ''}>
                  {item.done ? (
                    <CheckCircle2 size={18} aria-hidden="true" />
                  ) : (
                    <Circle size={18} aria-hidden="true" />
                  )}
                  <span>
                    {item.label}
                    <span className="sr-only">{item.done ? ' — complete' : ' — incomplete'}</span>
                  </span>
                </li>
              ))}
            </ul>

            <p className="before-saving-note">
              {isEdit
                ? 'Saving updates creates a new configuration version for this route.'
                : 'Saving registers the route with the management service and records its first configuration version.'}
            </p>

            <ErrorAlert error={serverError} canDismiss onDismiss={() => setServerError(null)} />

            <div className="before-saving-actions">
              <Button variant="secondary" onClick={handleCancel}>
                Cancel
              </Button>
              <Button
                type="submit"
                aria-label="Save"
                loading={isSubmitting || mutation.isPending}
                disabled={mutation.isPending}
              >
                Save route
              </Button>
            </div>
          </Card>
        </div>
      </form>

      <p className="page-note">
        Route definitions are persisted by the API management service. Validation messages returned
        by the backend appear inline beside the affected fields.
      </p>

      <ConfirmationDialog
        open={confirmCancel}
        title="Discard changes?"
        message="You have unsaved changes. Discard them?"
        confirmLabel="Discard"
        onConfirm={() => navigate('/routes')}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  )
}
