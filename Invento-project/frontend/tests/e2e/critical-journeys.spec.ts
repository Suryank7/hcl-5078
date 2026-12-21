import { test, expect } from '@playwright/test'
import { login } from './helpers'

test('login and dashboard', async ({ page }) => {
  await login(page)
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible()
})

test('navigate all main sections', async ({ page }) => {
  await login(page)
  for (const path of ['/products', '/categories', '/suppliers', '/warehouses', '/inventory', '/orders', '/notifications', '/reports']) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
  }
})

test('viewer cannot access admin pages', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel(/username or email/i).fill('viewer')
  await page.getByLabel(/password/i).fill('Viewer@12345')
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL('/')
  await page.goto('/users')
  await expect(page.getByText(/do not have access/i)).toBeVisible()
})