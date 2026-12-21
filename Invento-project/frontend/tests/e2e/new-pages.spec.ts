import { test, expect } from '@playwright/test'
import { login } from './helpers'

test.describe('new pages', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
  })

  test('demand forecasting loads', async ({ page }) => {
    await page.goto('/insights/forecast')
    await expect(page.getByRole('heading', { name: /demand forecasting/i })).toBeVisible()
    await expect(page.getByText(/horizon/i)).toBeVisible()
  })

  test('warehouse allocation loads', async ({ page }) => {
    await page.goto('/insights/allocation')
    await expect(page.getByRole('heading', { name: /warehouse allocation/i })).toBeVisible()
  })

  test('reservation expiry loads', async ({ page }) => {
    await page.goto('/reservations/expiry')
    await expect(page.getByRole('heading', { name: /reservation expiry/i })).toBeVisible()
  })

  test('inventory anomalies loads', async ({ page }) => {
    await page.goto('/insights/anomalies')
    await expect(page.getByRole('heading', { name: /inventory anomalies/i })).toBeVisible()
  })

  test('reservation detail loads', async ({ page }) => {
    // fetch an expired reservation id
    const id = await page.evaluate(async () => {
      const token = JSON.parse(localStorage.getItem('invento.auth')!).accessToken
      const res = await fetch('/api/v1/reservations?status=EXPIRED&size=1', { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      return data.content?.[0]?.reservationId
    })
    if (!id) test.skip()
    await page.goto(`/reservations/${id}`)
    await expect(page.getByRole('heading', { name: /reservation/i })).toBeVisible()
  })
})