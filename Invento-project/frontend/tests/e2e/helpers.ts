import { Page } from '@playwright/test'

export async function login(page: Page, username = 'admin', password = 'Admin@12345') {
  await page.goto('/login')
  await page.getByLabel(/username or email/i).fill(username)
  await page.getByLabel(/password/i).fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL('/')
}