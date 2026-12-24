// Run only against the loopback Compose demo. Adds one record on the first run.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL: 'http://127.0.0.1:8080' })
  const message = 'Money was deducted but the payment failed.'
  const health = await page.request.get('/api/v1/health/ml')
  assert.equal(health.status(), 200)
  let id = Number(process.argv[2])
  if (!id) {
    await page.goto('/feedback/new')
    await page.locator('textarea').fill(message)
    await page.getByLabel('Feedback source').selectOption('Web')
    const saved = page.waitForResponse(r => r.url().endsWith('/api/v1/feedback'))
    await page.locator('form button.primary').click()
    const response = await saved
    assert.equal(response.status(), 201)
    id = (await response.json()).id
    await page.getByText(/Saved · View/).click()
  }
  await page.goto('/feedback/' + id)
  await page.getByText(message, { exact: true }).waitFor()
  const row = await (await page.request.get('/api/v1/feedback/' + id)).json()
  assert.equal(row.urgency, 'Urgent')
  assert.equal(row.category, 'Bug Report')
  assert.equal(row.model_version, '1.0.0')
  console.log(id)
} finally {
  await browser.close()
}
