import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const OUT = path.resolve('docs/design-reconstruction/actual')

const browser = await chromium.launch({
  executablePath: fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : undefined,
  headless: true,
})
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
const page = await context.newPage()

await page.goto(BASE + '/sign-in')
await page.getByRole('link', { name: 'Sign up' }).click()
await page.waitForURL('**/sign-up')
await page.getByRole('heading', { name: /Create your account/i }).waitFor()
await page.screenshot({ path: path.join(OUT, 'sign-up.png') })

await page.setViewportSize({ width: 390, height: 844 })
await page.getByRole('heading', { name: /Create your account/i }).waitFor()
await page.screenshot({ path: path.join(OUT, 'sign-up-390.png') })

await page.getByRole('link', { name: 'Back to sign in' }).click()
await page.waitForURL('**/sign-in')
await page.getByRole('heading', { name: /Welcome back/i }).waitFor()

await browser.close()
console.log('captured sign-up.png and sign-up-390.png; sign-up <-> sign-in navigation verified')
