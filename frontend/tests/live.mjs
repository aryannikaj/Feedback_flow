import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const port = Number(process.argv[2])
assert(port > 0 && port !== 8000, 'Use the temporary database launcher')
const base = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
const page = await browser.newPage({
  baseURL: 'http://localhost:5173',
  viewport: { width: 1440, height: 940 },
})
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
await page.route('**/api/v1/**', async (route) => {
  const u = new URL(route.request().url())
  const response = await route.fetch({ url: base + u.pathname + u.search })
  await route.fulfill({ response })
})
page.on('requestfailed', (r) => console.log(r.url(), r.failure()))
const text = (s) => page.getByText(s, { exact: true }).first().waitFor()
const button = (name) => page.getByRole('button', { name, exact: true })
const api = async (path) => (await page.request.get(base + '/api/v1/' + path)).json()
const summary = () => api('analytics/summary')
const msg = 'Money was deducted but the payment failed.'
const response = (path) =>
  page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/' + path) && r.request().method() === 'POST',
  )
try {
  const before = await summary()
  let id
  if (!id) {
    await page.goto('/feedback/new')
    await page.locator('textarea').fill(msg)
    await page.getByLabel('Feedback source').selectOption('Mobile Application')
    const saved = response('feedback')
    await button('Submit Feedback').click()
    const result = await saved
    assert.equal(result.status(), 201)
    const row = await result.json()
    console.log('saved', row)
    id = row.id
    await text('Classified')
    await page.getByText(/Saved · View/).click()
    await page.waitForURL('**/feedback/' + id)
    await text(msg)
    assert.equal(row.urgency, 'Urgent')
    assert.equal(
      (await summary()).unresolved_urgent_feedback,
      before.unresolved_urgent_feedback + 1,
    )
  }
  const record = await api('feedback/' + id)
  assert.equal(record.text, msg)
  const label = 'FB-' + String(id).padStart(4, '0')
  await page.goto('/feedback/' + id)
  await text(msg)
  await page.goto('/feedback')
  await text(label)
  await button('Next page').click()
  await page
    .getByText(/2 \/ \d+/)
    .first()
    .waitFor()
  await page.getByLabel('Sorting').selectOption('Oldest first')
  const oldest = (await api('feedback?sort_order=asc&page_size=1')).items[0]
  await text('FB-' + String(oldest.id).padStart(4, '0'))
  await page.getByLabel('Category', { exact: true }).selectOption('Bug Report')
  await page.getByLabel('Urgency', { exact: true }).selectOption('Urgent')
  await page.getByLabel('Search text or ID').fill(label)
  await text('1 result')
  await text(label)
  console.log('Filters, paging and sorting passed')
  await page.goto('/urgent')
  await text(label)
  await page.getByText(label, { exact: true }).click()
  const select = page.getByLabel('Review status ' + id, { exact: true })
  const reviews = (await summary()).in_review_feedback
  await select.selectOption('In Review')
  await text('Status saved')
  await page.reload()
  assert.equal(await select.inputValue(), 'In Review')
  assert.equal(
    (await summary()).in_review_feedback,
    reviews + Number(record.status !== 'In Review'),
  )
  await button('Reclassify').click()
  await text('Classification updated')
  const after = await api('feedback/' + id)
  assert.equal(after.status, 'In Review')
  assert.equal(after.classification_attempts, record.classification_attempts + 1)
  console.log('Status, reclassification', after.classified_at, after.classification_attempts)
  const count = (await summary()).total_feedback
  await page.goto('/playground')
  await button('Payment failure').click()
  const pred = response('predict')
  await button('Analyze Feedback').click()
  console.log('prediction', await (await pred).json())
  await text('Urgent')
  assert.equal((await summary()).total_feedback, count)
  await page.goto('/models')
  const info = await api('models/info')
  await text(info.category_algorithm)
  await text(info.urgency_algorithm)
  await text(info.urgent_recall * 100 + '%')
  await text((info.synthetic_test_metrics.category.accuracy * 100).toFixed(2) + '%')
  await page.goto('/analytics')
  await page.getByLabel('Granularity').selectOption('week')
  await page.getByLabel('Date range').selectOption('All time')
  await text('Average prediction confidence')
  await page.goto('/system-status')
  await text('All systems operational')
  await page.goto('/dashboard')
  await text('Recent feedback')
  await page.screenshot({ path: '../docs/overview.png', fullPage: true })
  await page.goto('/settings')
  await page.getByLabel('Theme', { exact: true }).selectOption('Dark')
  await page.reload()
  await page.locator('html.dark').waitFor()
  for (const width of [1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of [
      '/dashboard',
      '/playground',
      '/feedback',
      '/models',
      '/system-status',
      '/analytics',
      '/settings',
      '/urgent',
      '/feedback/new',
      '/feedback/' + id,
    ]) {
      await page.goto(path)
      await page.locator('h1').first().waitFor()
      await page.locator('.skeleton').first().waitFor({ state: 'hidden' })
      await page.waitForLoadState('networkidle')
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        path + width,
      )
    }
    console.log('Checked all routes at', width)
  }
  assert.deepEqual(errors, [])
  await page.route('**/api/v1/feedback?**', (route) => route.abort())
  await page.goto('/feedback')
  await page
    .getByText(/Cannot reach FeedbackFlow/)
    .first()
    .waitFor()
  await page.unroute('**/api/v1/feedback?**')
  await page.goto('/urgent')
  const queueStatus = page.getByLabel('Review status ' + id, { exact: true })
  await queueStatus.selectOption('Resolved')
  await text('Status saved')
  await page.reload()
  await page.getByLabel('Search text or ID').fill(label)
  assert.equal(await queueStatus.inputValue(), 'Resolved')
  assert.equal((await summary()).unresolved_urgent_feedback, before.unresolved_urgent_feedback)
  await page.goto('/feedback')
  await page.getByLabel('Batch size').selectOption('1')
  await page.getByLabel('Include failed').uncheck()
  await button('Classify pending').click()
  await page.getByText(/1 processed · 1 classified/).waitFor()
  assert.equal((await summary()).pending_classification, before.pending_classification - 1)
  console.log('Live workflow passed', count)
} catch (e) {
  console.error((await page.locator('body').innerText()).slice(0, 950))
  throw e
} finally {
  await browser.close()
}

