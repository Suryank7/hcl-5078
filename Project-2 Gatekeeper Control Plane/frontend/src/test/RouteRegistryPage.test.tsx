import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { RouteRegistryPage } from '../pages/routes/RouteRegistryPage'
import { routesApi } from '../api/routes.api'

vi.mock('../api/routes.api', () => ({
  routesApi: {
    list: vi.fn(),
  },
}))

const sampleRoutes = [
  {
    id: 1,
    organizationId: 1,
    routeId: 'r1',
    name: 'Route One',
    pathPattern: '/api/one',
    targetBaseUrl: 'http://svc',
    targetPathPrefix: '/one',
    requestsPerMinute: 10,
    responseTimeoutMs: 5000,
    idempotencyEnabled: false,
    active: true,
    configurationVersion: 1,
    allowedMethods: ['GET', 'POST'],
    headerRules: [],
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
  },
  {
    id: 2,
    organizationId: 1,
    routeId: 'r2',
    name: 'Route Two',
    pathPattern: '/api/two',
    targetBaseUrl: 'http://svc2',
    targetPathPrefix: '/two',
    requestsPerMinute: null,
    responseTimeoutMs: 3000,
    idempotencyEnabled: true,
    active: false,
    configurationVersion: 2,
    allowedMethods: ['DELETE'],
    headerRules: [],
    createdAt: '2026-01-02T00:00:00',
    updatedAt: '2026-01-02T00:00:00',
  },
]

describe('RouteRegistryPage', () => {
  beforeEach(() => {
    vi.mocked(routesApi.list).mockReset()
  })

  function renderPage() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <RouteRegistryPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  test('retrieves and displays routes with RouteResponse fields', async () => {
    vi.mocked(routesApi.list).mockResolvedValue(sampleRoutes as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('Route One')).toBeInTheDocument())
    expect(screen.getByText('Route Two')).toBeInTheDocument()
    expect(screen.getByText('/api/one')).toBeInTheDocument()
    expect(screen.getByText('GET, POST')).toBeInTheDocument()
  })

  test('client-side search filters', async () => {
    vi.mocked(routesApi.list).mockResolvedValue(sampleRoutes as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('Route One')).toBeInTheDocument())
    const search = screen.getByPlaceholderText('Search routes')
    fireEvent.change(search, { target: { value: 'Two' } })
    expect(screen.queryByText('Route One')).not.toBeInTheDocument()
    expect(screen.getByText('Route Two')).toBeInTheDocument()
  })

  test('http method filter', async () => {
    vi.mocked(routesApi.list).mockResolvedValue(sampleRoutes as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('Route One')).toBeInTheDocument())
    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0]!, { target: { value: 'DELETE' } })
    expect(screen.queryByText('Route One')).not.toBeInTheDocument()
    expect(screen.getByText('Route Two')).toBeInTheDocument()
  })

  test('status filter', async () => {
    vi.mocked(routesApi.list).mockResolvedValue(sampleRoutes as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('Route One')).toBeInTheDocument())
    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[1]!, { target: { value: 'inactive' } })
    expect(screen.queryByText('Route One')).not.toBeInTheDocument()
    expect(screen.getByText('Route Two')).toBeInTheDocument()
  })

  test('clear filters', async () => {
    vi.mocked(routesApi.list).mockResolvedValue(sampleRoutes as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('Route One')).toBeInTheDocument())
    const search = screen.getByPlaceholderText('Search routes')
    fireEvent.change(search, { target: { value: 'Two' } })
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }))
    expect(screen.getByText('Route One')).toBeInTheDocument()
    expect(screen.getByText('Route Two')).toBeInTheDocument()
  })

  test('empty state', async () => {
    vi.mocked(routesApi.list).mockResolvedValue([])
    renderPage()
    await waitFor(() => expect(screen.getByText('No routes registered')).toBeInTheDocument())
  })

  test('error state', async () => {
    vi.mocked(routesApi.list).mockRejectedValue({ response: { status: 500, data: { message: 'Server error' } } })
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Failed to load routes' })).toBeInTheDocument())
  })

  test('forbidden state', async () => {
    vi.mocked(routesApi.list).mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } } })
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'You do not have permission to view routes.' })).toBeInTheDocument())
  })
})