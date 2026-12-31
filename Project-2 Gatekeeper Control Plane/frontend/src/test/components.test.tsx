import { render } from '@testing-library/react'
import { describe, test, expect } from 'vitest'

import { Button } from '../components/common/Button'

describe('Button', () => {
  test('renders primary variant', () => {
    const { container } = render(<Button variant="primary">Click me</Button>)
    expect(container.querySelector('button')).toHaveClass('btn-primary')
  })

  test('renders with loading state', () => {
    const { container } = render(<Button loading>Loading</Button>)
    const btn = container.querySelector('button')
    expect(btn).toHaveAttribute('aria-busy', 'true')
    expect(btn?.textContent).toContain('Loading...')
  })
})