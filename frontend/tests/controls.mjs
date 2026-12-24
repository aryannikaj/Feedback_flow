// Run against a populated local demo. Only Playground may POST.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch()
const origin = process.argv[2] || 'http://localhost:5173'
const p = await browser.newPage({ baseURL: origin, viewport: { width: 1366, height: 900 } })
p.setDefaultTimeout(6500)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().split('?')[0])
})
await p.route('**/api/v1/**', (r) => {
  const q = r.request()
  if (['GET', 'OPTIONS'].includes(q.method()) || q.url().endsWith('/predict')) return r.continue()
  errors.push('Unexpected mutation')
  return r.abort()
})
const el = (s) => p.locator(s)
const btn = (name) => p.getByRole('button', { name, exact: true })
const field = (name) => p.getByLabel(name, { exact: true })
const idle = () => p.waitForLoadState('networkidle')
async function go(path) {
  await p.goto(path)
  await idle()
  await el('main h1').first().waitFor()
}
async function link(l) {
  const href = await l.getAttribute('href')
  await l.click()
  await p.waitForURL(new URL(href, origin).href)
  await el('main h1').first().waitFor()
}
async function cycle(name) {
  const l = field(name)
  for (const v of await l.locator('option').evaluateAll((os) => os.map((o) => o.value))) {
    await l.selectOption(v)
    assert.equal(await l.inputValue(), v)
    await p.waitForTimeout(110)
  }
}
async function check(label, fn) {
  try {
    await fn()
    console.log('PASS', label)
  } catch (e) {
    console.error('FAIL', label, e.message.slice(0, 360))
    errors.push(label)
  }
}
try {
  await check('Workspace links', async () => {
    await go('/dashboard')
    for (const path of [
      '/feedback',
      '/feedback/new',
      '/urgent',
      '/analytics',
      '/playground',
      '/models',
      '/settings',
      '/dashboard',
    ])
      await link(el('.dock a[href="' + path + '"]'))
    for (const selector of [
      '.tools a[title="Settings"]',
      '.monogram',
      '.chips a:first-child',
      '.chips a:last-child',
    ])
      await link(el(selector))
  })
  await check('Theme, notifications and search', async () => {
    await go('/dashboard')
    await el('[title="Use dark theme"]').click()
    await el('html.dark').waitFor()
    await el('[title="Use light theme"]').click()
    await btn('Urgent notifications').click()
    await btn('Close').click()
    await btn('Urgent notifications').click()
    await link(el('dialog a.link'))
    await field('Search').fill('payment')
    await link(el('.popup a').first())
    await link(el('main a[href="/feedback"]').first())
  })
  await check('Overview', async () => {
    await go('/dashboard')
    await cycle('Date range')
    await idle()
    await cycle('Filter recent by urgency')
    await field('Filter recent by urgency').selectOption('Urgent')
    const n = await el('.recent tbody tr').count()
    assert(n > 0)
    assert.equal(await el('.recent .Urgent').count(), n)
    const d = p.waitForEvent('download')
    await btn('Export CSV').click()
    const f = await d
    const csv = await readFile(await f.path(), 'utf8')
    assert(csv.includes('"Urgent"') && !csv.includes('"Normal"'))
    await link(el('.recent a[href="/feedback"]'))
    for (const selector of [
      '.triptych a[href="/analytics"]',
      '.inset a',
      '.issue',
      '.charts a[href="/urgent"]',
      '.recent tbody a[aria-label]',
      '.recent tbody td:nth-child(2) a',
    ]) {
      await go('/dashboard')
      await link(el(selector).first())
    }
  })
  await check('Inbox and queue filters', async () => {
    for (const path of ['/feedback', '/urgent']) {
      await go(path)
      for (const name of [
        'Category',
        'Source',
        'Review status',
        'Sorting',
        'Date range',
        ...(path === '/feedback' ? ['Urgency', 'Classification status'] : []),
      ]) {
        await cycle(name)
        await btn('Clear filters').click()
      }
      await field('Search text or ID').fill('payment')
      await p.waitForTimeout(500)
      await el('tbody tr').first().waitFor()
      await btn('Clear filters').click()
      assert.equal(await field('Search text or ID').inputValue(), '')
      if (path === '/feedback') {
        await cycle('Batch size')
        await field('Include failed').uncheck()
        await field('Include failed').check()
        if (await btn('Next page').isEnabled()) {
          await btn('Next page').click()
          await btn('Previous page').click()
        }
      } else {
        await link(el('main a[href="/feedback"]'))
        await go(path)
      }
      await link(el('main a[href="/feedback/new"]'))
    }
  })
  await check('Submit validation and clear', async () => {
    await go('/feedback/new')
    await btn('Submit Feedback').click()
    await el('form [role=alert]').waitFor()
    await el('textarea').fill('test message')
    await cycle('Feedback source')
    await btn('Clear').click()
    assert.equal(await el('textarea').inputValue(), '')
  })
  await check('Playground presets and predictions', async () => {
    await go('/playground')
    const presets = el('form button[type=button]').filter({ hasNotText: 'Clear' })
    assert((await presets.count()) > 0)
    for (const example of await presets.all()) {
      await example.click()
      const res = p.waitForResponse((r) => r.url().endsWith('/predict'))
      await btn('Analyze Feedback').click()
      const data = await (await res).json()
      await field('Classification results').getByText(data.urgency, { exact: true }).waitFor()
      await btn('Clear').click()
      assert.equal(await el('textarea').inputValue(), '')
    }
  })
  await check('Analytics', async () => {
    await go('/analytics')
    await cycle('Date range')
    await cycle('Granularity')
    await idle()
    assert((await el('.recharts-wrapper').count()) >= 5)
  })
  await check('Settings persistence', async () => {
    await go('/settings')
    for (const n of ['Theme', 'Default sorting', 'Rows per page']) await cycle(n)
    await p.reload()
    assert.equal(await field('Rows per page').inputValue(), '50')
    await link(el('.dock a[href="/feedback"]'))
    assert.equal(await field('Sorting').inputValue(), 'Urgent first')
  })
  await check('Refresh and Swagger links', async () => {
    for (const [path, name, endpoint] of [
      ['/models', 'Refresh', 'models/info'],
      ['/system-status', 'Refresh Status', 'health/ml'],
    ]) {
      await go(path)
      const response = p.waitForResponse((r) => r.url().endsWith(endpoint))
      await btn(name).click()
      assert.equal((await response).status(), 200)
    }
    for (const a of await el('a[href$="/docs"]').all()) {
      const tab = p.waitForEvent('popup')
      await a.click()
      const docs = await tab
      await docs.waitForLoadState('domcontentloaded')
      assert.match(await docs.title(), /Swagger/)
      await docs.close()
    }
  })
  await check('Mobile drawer and navigation', async () => {
    await p.setViewportSize({ width: 390, height: 844 })
    await go('/dashboard')
    await btn('Open navigation').click()
    await btn('Close navigation').click()
    for (const path of [
      '/analytics',
      '/playground',
      '/settings',
      '/feedback',
      '/urgent',
      '/models',
      '/system-status',
      '/feedback/new',
      '/dashboard',
    ]) {
      await btn('Open navigation').click()
      await link(el('dialog nav a[href="' + path + '"]'))
      await el('dialog').waitFor({ state: 'hidden' })
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

