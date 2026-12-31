import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { RouteFormPage } from '../pages/routes/RouteFormPage'
import { routesApi } from '../api/routes.api'

vi.mock('../api/routes.api', () => ({
  routesApi: {
    create: vi.fn(),
    update: vi.fn(),
    get: vi.fn(),
    list: vi.fn(),
  },
}))

describe('RouteFormPage', () => {
  beforeEach(() => {
    vi.mocked(routesApi.create).mockReset()
  })

  function renderPage() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/routes/new']}>
          <Routes>
            <Route path="/routes/new" element={<RouteFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  test('renders create form fields', () => {
    renderPage()
    expect(screen.getByText('Create route')).toBeInTheDocument()
    expect(screen.getByText('Route ID')).toBeInTheDocument()
  })

  test('displays backend validation response message and field errors', async () => {
    vi.mocked(routesApi.create).mockRejectedValue({
      response: {
        status: 400,
        data: {
          status: 400,
          message: 'Request validation failed',
          errors: {
            allowedMethods: 'must not be empty',
            responseTimeoutMs: 'must be greater than or equal to 1',
          },
        },
      },
    })
    renderPage()
    const textboxes = screen.getAllByRole('textbox')
    fireEvent.change(textboxes[0]!, { target: { value: 'stage51-ui-route' } })
    fireEvent.change(textboxes[1]!, { target: { value: 'Stage 51 UI Route' } })
    fireEvent.change(textboxes[2]!, { target: { value: '/step8-docker/ui/**' } })
    fireEvent.change(textboxes[3]!, { target: { value: 'http://127.0.0.1:9000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(routesApi.create).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.getAllByText('Request validation failed').length).toBeGreaterThan(0),
    )
    expect(screen.getByText('must not be empty')).toBeInTheDocument()
    expect(screen.getByText('must be greater than or equal to 1')).toBeInTheDocument()
  })
})
