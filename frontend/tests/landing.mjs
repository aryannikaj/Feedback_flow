import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL: process.argv[2] || 'http://localhost:5173' })
  page.setDefaultTimeout(7000)
  const writes = []
  page.on('request', r => {
    if (r.method() === 'POST' && !r.url().endsWith('/predict')) writes.push(r.url())
  })
  await page.goto('/')
  for (const name of ['Payment issue', 'Feature idea', 'Praise']) {
    await page.getByRole('button', { name }).click()
    await page.getByText('Live result').waitFor()
    assert.equal(await page.locator('meter').count(), 2)
  }
  for (const hash of ['demo', 'workflow', 'faq']) {
    await page.locator('nav a[href="#' + hash + '"]').click()
    await page.waitForURL('**/#' + hash)
  }
  for (const item of await page.locator('details').all()) {
    await item.locator('summary').click()
    assert(await item.locator('p').isVisible())
  }
  for (const width of [320,390,768,1024,1440]) {
    await page.setViewportSize({width,height:860})
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  for (const link of ['.ff-bar .ff-pill', '.ff-actions a:first-child', '.glass-button',
    '.ff-features a:first-child', '.ff-features a:nth-child(2)', '.ff-features a:last-child',
    '.ff-faq a', 'footer a[href="/feedback"]', 'footer a[href="/system-status"]']) {
    const a = page.locator(link)
    const url = await a.getAttribute('href')
    await a.click()
    await page.waitForURL('**' + url)
    await page.locator('main h1').first().waitFor()
    await page.getByTitle('FeedbackFlow home').click()
    await page.locator('.ff-intro').waitFor()
  }
  assert.deepEqual(writes, [])
  console.log('Landing checks passed',page.url())
} finally {
  await browser.close()
}
