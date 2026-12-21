import { test, expect } from '@playwright/test'
import { login } from './helpers'

const routes = [
  '/login',
  '/',
  '/products',
  '/categories',
  '/suppliers',
  '/warehouses',
  '/inventory',
  '/inventory/movements',
  '/inventory/low-stock',
  '/reservations',
  '/orders',
  '/orders/history',
  '/notifications',
  '/users',
  '/admin/roles',
  '/reports',
  '/insights',
  '/insights/forecast',
  '/insights/allocation',
  '/reservations/expiry',
  '/insights/anomalies',
  '/profile',
]

for (const route of routes) {
  test(`visual: ${route}`, async ({ page }) => {
    if (route !== '/login') await login(page)
    await page.goto(route)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
    const name = route === '/' ? 'dashboard' : route.replace(/^\//, '').replace(/\//g, '-')
    await expect(page).toHaveScreenshot(`${name}.png`, {
      fullPage: true,
      maxDiffPixelRatio: 0.02,
      threshold: 0.2,
    })
  })
}

test('visual: product detail', async ({ page }) => {
  await login(page)
  await page.goto('/products')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/products/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('product-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: warehouse detail', async ({ page }) => {
  await login(page)
  await page.goto('/warehouses')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/warehouses/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('warehouse-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: inventory detail', async ({ page }) => {
  await login(page)
  await page.goto('/inventory')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/inventory/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('inventory-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: reservation detail', async ({ page }) => {
  await login(page)
  await page.goto('/reservations')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/reservations/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('reservation-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: order detail', async ({ page }) => {
  await login(page)
  await page.goto('/orders')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/orders/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('order-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: supplier detail', async ({ page }) => {
  await login(page)
  await page.goto('/suppliers')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  const link = page.locator('a[href^="/suppliers/"]').first()
  if (await link.count()) {
    await link.click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  await expect(page).toHaveScreenshot('supplier-detail.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: create order', async ({ page }) => {
  await login(page)
  await page.goto('/orders/new')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  await expect(page).toHaveScreenshot('create-order.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: receipts', async ({ page }) => {
  await login(page)
  await page.goto('/inventory/receipts')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  await expect(page).toHaveScreenshot('receipts.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})

test('visual: adjustments', async ({ page }) => {
  await login(page)
  await page.goto('/inventory/adjustments')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  await expect(page).toHaveScreenshot('adjustments.png', { fullPage: true, maxDiffPixelRatio: 0.02, threshold: 0.2 })
})
