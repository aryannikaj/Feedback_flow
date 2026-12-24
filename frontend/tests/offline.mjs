import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const port = Number(process.argv[2])
assert(port > 0 && port !== 8000)
let browser
try {
  const base = 'http://127.0.0.1:' + port
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
  const p = await browser.newPage({ baseURL: 'http://localhost:5173' })
  p.setDefaultTimeout(8000)
  const recover = process.argv[3] === 'recover'
  assert.equal((await fetch(base + '/api/v1/health/ml')).status, recover ? 200 : 503)
  await p.route('**/api/v1/**', async (route) => {
    const u = new URL(route.request().url())
    const res = await route.fetch({ url: base + u.pathname + u.search })
    await route.fulfill({ response: res })
  })
  if (recover) {
    await p.goto('/feedback')
    await p.getByText('Classify pending', { exact: true }).click()
    await p.getByText(/1 processed · 1 classified/).waitFor()
    const summary = await (await fetch(base + '/api/v1/analytics/summary')).json()
    assert.equal(summary.classified_feedback, 1)
    await p.goto('/analytics')
    for (const n of [summary.model_category_confidence, summary.model_urgency_confidence]) {
      assert.equal(typeof n, 'number')
      await p
        .getByText(Number((n * 100).toFixed(2)) + '%', { exact: true })
        .first()
        .waitFor()
    }
    console.log('Real batch recovery and analytics passed')
  } else {
    await p.goto('/feedback/new')
    await p.locator('textarea').fill('Feedback during model outage')
    await p.getByLabel('Feedback source').selectOption('Web')
    await p.locator('form button.primary').click()
    await p.getByText(/Pending classification/).waitFor()
    assert.equal((await (await fetch(base + '/api/v1/feedback')).json()).total, 1)
    await p.goto('/feedback')
    await p.getByText('Classify pending', { exact: true }).click()
    await p.getByText(/Classification is unavailable/).waitFor()
    await p.goto('/models')
    await p.getByText(/Models unavailable/).waitFor()
    await p.goto('/system-status')
    await p.getByText(/Classification unavailable/).waitFor()
    console.log('Isolated offline ML workflow passed')
  }
} finally {
  await browser?.close()
}
