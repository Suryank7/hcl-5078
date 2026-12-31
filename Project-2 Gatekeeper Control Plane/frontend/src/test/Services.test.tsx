import { render } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { ServicesPage } from '../pages/services/ServicesPage'

describe('ServicesPage', () => {
  test('renders three service cards', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ServicesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(container.textContent).toContain('Smart Gateway')
    expect(container.textContent).toContain('API Management')
    expect(container.textContent).toContain('Analytics')
  })
})