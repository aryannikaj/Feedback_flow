import { test, before, after } from 'node:test'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
let browser
before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
})
after(async () => {
  await browser?.close()
})
const prediction = {
  category: 'Bug Report',
  urgency: 'Urgent',
  category_confidence: 0.89,
  urgency_confidence: 0.32,
  model_version: 'test',
  requires_manual_review: true,
}
const row = {
  ...prediction,
  id: 4,
  text: 'Payment was lost',
  source: 'Web',
  classification_status: 'Classified',
  status: 'New',
  classification_attempts: 1,
  created_at: '2026-05-20T12:00:00Z',
  updated_at: '2026-05-20T12:00:00Z',
  classified_at: '2026-05-20T12:00:00Z',
}
async function setup(t, path, handle) {
  const p = await browser.newPage({ baseURL: 'http://localhost:5173' })
  t.after(() => p.close())
  p.setDefaultTimeout(6000)
  await p.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const endpoint = url.pathname.slice(8)
    if (endpoint === 'analytics/summary')
      return route.fulfill({
        json: {
          total_feedback: 1,
          pending_classification: 1,
          failed_classification: 0,
          unresolved_urgent_feedback: 1,
        },
      })
    await handle(route, endpoint, req, url.searchParams)
  })
  await p.goto(path)
  return p
}
async function fill(p) {
  await p.locator('textarea').fill(row.text)
  await p.getByLabel('Feedback source').selectOption('Web')
  await p.locator('form button.primary').click()
}
for (const state of ['Classified', 'Pending', 'Failed']) {
  test('Submission ' + state, async (t) => {
    let posts = 0
    const p = await setup(t, '/feedback/new', (route, path, req) => {
      assert.equal(path, 'feedback')
      assert.deepEqual(req.postDataJSON(), { text: row.text, source: 'Web' })
      posts++
      return route.fulfill({
        status: 201,
        json:
          state === 'Classified'
            ? row
            : {
                ...row,
                classification_status: state,
                category: null,
                urgency: null,
                model_version: null,
                classified_at: null,
                category_confidence: null,
                urgency_confidence: null,
              },
      })
    })
    await fill(p)
    await p.getByText('Saved · View FB-0004').waitFor()
    await p
      .getByText(
        state === 'Classified'
          ? 'Manual review recommended'
          : state === 'Failed'
            ? /Classification failed/
            : /Pending classification/,
      )
      .waitFor()
    assert.equal(await p.locator('progress').count(), state === 'Classified' ? 2 : 0)
    assert.equal(posts, 1)
  })
}
test('Required fields, 422 and preserved message', async (t) => {
  const p = await setup(t, '/feedback/new', (r) =>
    r.fulfill({ status: 422, json: { message: 'private' } }),
  )
  await p.locator('form button.primary').click()
  await p.getByText(/Enter 5/).waitFor()
  await fill(p)
  await p.getByText(/Check the required fields/).waitFor()
  assert.equal(await p.locator('textarea').inputValue(), row.text)
})
test('Loading skeleton, safe API failure and retry', async (t) => {
  const gate = Promise.withResolvers()
  const p = await setup(t, '/models', async (r) => {
    await gate.promise
    await r.fulfill({ status: 500, json: { detail: 'private' } })
  })
  await p.locator('.skeleton').waitFor()
  gate.resolve()
  await p.getByText('Retry').waitFor()
  assert.doesNotMatch(await p.locator('body').innerText(), /private/)
})
test('Search and server filters', async (t) => {
  let filters
  const p = await setup(t, '/feedback', (r, path, req, q) => {
    filters = q
    return r.fulfill({ json: { items: [row], page: 1, total_pages: 1, total: 1, page_size: 10 } })
  })
  await p.getByLabel('Category', { exact: true }).selectOption('Bug Report')
  const result = p.waitForResponse((res) => res.url().includes('search=Payment'))
  await p.getByLabel('Search text or ID').fill('Payment')
  await result
  assert.equal(filters.get('page'), '1')
  assert.equal(filters.get('category'), 'Bug Report')
})
test('Persist review status and refetch', async (t) => {
  let saved = row
  const p = await setup(t, '/feedback/4', (r, path, req) => {
    if (req.method() === 'PATCH') {
      assert.equal(path, 'feedback/4/status')
      saved = { ...row, ...req.postDataJSON() }
    }
    return r.fulfill({ json: saved })
  })
  await p.getByLabel('Review status 4').selectOption('Resolved')
  await p.getByText('Status saved').waitFor()
  assert.equal(saved.status, 'Resolved')
})
test('Playground predicts only on request and clears stale scores', async (t) => {
  const requests = []
  const p = await setup(t, '/playground', (r, path) => {
    requests.push(path)
    return r.fulfill({ json: prediction })
  })
  await p.getByText('Payment failure').click()
  assert.equal(requests.length, 0)
  await p.getByText('Analyze Feedback').click()
  await p.getByText('32%').waitFor()
  await p.getByText('Praise', { exact: true }).click()
  assert.equal(await p.locator('progress').count(), 0)
  assert.deepEqual(requests, ['predict'])
})
test('Backend unreachable leaves dependent services unknown', async (t) => {
  const p = await setup(t, '/system-status', (r) => r.abort())
  await p.getByText('Unavailable', { exact: true }).waitFor()
  assert.equal(await p.getByText('Unknown', { exact: true }).count(), 3)
})
test('ML outage displays a safe prediction error', async (t) => {
  const p = await setup(t, '/playground', (r) =>
    r.fulfill({ status: 503, json: { detail: 'offline' } }),
  )
  await p.getByText('Payment failure').click()
  await p.getByText('Analyze Feedback').click()
  await p.getByText(/Classification is unavailable/).waitFor()
})

test('Bounded batch runs only on click and shows the server summary', async (t) => {
  const calls = []
  const p = await setup(t, '/feedback', (r, path, req) => {
    if (path === 'feedback/classify-pending') {
      calls.push(req.postDataJSON())
      return r.fulfill({ json: { processed: 1, classified: 1, failed: 0, skipped: 0 } })
    }
    return r.fulfill({ json: { items: [], page: 1, total_pages: 0, total: 0, page_size: 10 } })
  })
  await p.getByLabel('Batch size').selectOption('1')
  assert.equal(calls.length, 0)
  await p.getByText('Classify pending', { exact: true }).click()
  await p.getByText('1 processed · 1 classified · 0 failed · 0 skipped').waitFor()
  assert.deepEqual(calls, [{ limit: 1, include_failed: true }])
})

test('Feedback markup stays literal and a missing ID has a return link', async (t) => {
  const text = '<b data-probe="markup">example</b>'
  const p = await setup(t, '/feedback/4', (route, path) =>
    path === 'feedback/4'
      ? route.fulfill({ json: { ...row, text } })
      : route.fulfill({ status: 404, json: {} }),
  )
  await p.getByText(text, { exact: true }).waitFor()
  assert.equal(await p.locator('[data-probe]').count(), 0)
  await p.goto('/feedback/404')
  await p.getByText('Feedback not found').waitFor()
  assert.equal(await p.getByText('Back to Inbox').getAttribute('href'), '/feedback')
})

test('Keyboard theme selection persists after reload', async (t) => {
  const p = await setup(t, '/settings', (route) => route.abort())
  const theme = p.getByLabel('Theme', { exact: true })
  await theme.focus()
  await theme.press('d')
  await p.locator('html.dark').waitFor()
  await p.reload()
  await p.locator('html.dark').waitFor()
  assert.equal(await theme.inputValue(), 'Dark')
})
