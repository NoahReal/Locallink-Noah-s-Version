// Browser smoke test: drives the real app (FastAPI serving the built frontend) as a guest.
// Usage: BASE_URL=http://localhost:8000 node e2e/smoke.mjs
// Needs the `playwright` package and a Chromium (CHROMIUM_PATH overrides the browser binary).
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const BASE = (process.env.BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
// Emoji pictographs; the copyright, registered and trademark signs are ordinary text here.
const EMOJI = /(?![\u00a9\u00ae\u2122])\p{Extended_Pictographic}/u

let failures = 0
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`)
  if (!ok) failures++
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  // Landing
  await page.goto(BASE + '/')
  await page.getByRole('button', { name: /Continue as guest/ }).waitFor()
  const landing = await page.locator('body').innerText()
  check(landing.includes('by Sobeys'), 'landing shows "by Sobeys"')
  check(!EMOJI.test(landing), 'landing has no emoji')

  // Guest -> a ready-made week with every meal type
  await page.getByRole('button', { name: /Continue as guest/ }).click()
  await page.waitForURL(/\/plan/)
  await page.getByRole('heading', { name: /Your week/ }).waitFor()
  for (const h of ['Dinners', 'Breakfasts', 'Lunches', 'Snacks']) {
    check(await page.getByRole('heading', { name: h, exact: true }).count() > 0, `plan shows ${h}`)
  }
  check(!EMOJI.test(await page.locator('body').innerText()), 'plan has no emoji')

  // Assistant
  await page.getByRole('button', { name: 'Ask Family Table' }).click()
  const ask = async (q) => {
    const before = await page.locator('[data-role="assistant-msg"]').count()
    const box = page.getByPlaceholder('Ask anything about your week…')
    await box.fill(q)
    await box.press('Enter')
    await page.locator('[data-role="assistant-msg"]').nth(before).waitFor({ timeout: 15000 })
    return page.locator('[data-role="assistant-msg"]').nth(before).innerText()
  }
  check(/budget/i.test(await ask('Am I under budget?')), 'assistant answers a budget question')
  check(/^Done/.test(await ask('Swap Thursday')), 'assistant swaps a dinner')
  await page.keyboard.press('Escape')

  // Feedback
  await page.goto(BASE + '/plan')
  const up = page.getByRole('button', { name: 'More like this' }).first()
  await up.click()
  await page.waitForFunction(() => document.querySelector('button[aria-label="More like this"][aria-pressed="true"]') ||
    [...document.querySelectorAll('button')].some((b) => b.textContent.includes('More like this') && b.getAttribute('aria-pressed') === 'true'))
  check(true, 'thumbs up is recorded')

  // Voila preview
  await page.goto(BASE + '/voila')
  await page.getByRole('button', { name: /Send to Voil/ }).click()
  await page.getByText('no order was placed', { exact: false }).waitFor()
  check(true, 'Voila preview confirms without placing an order')

  // French
  await page.goto(BASE + '/plan')
  await page.getByRole('button', { name: 'Passer au français' }).click()
  await page.getByRole('heading', { name: /Votre semaine/ }).waitFor()
  check(true, 'French toggle translates the plan')
  await page.getByRole('button', { name: 'Switch to English' }).click()

  // Phone width: no sideways scrolling
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/plan', '/list', '/budget', '/recipes', '/voila', '/deals']) {
    await page.goto(BASE + path)
    await page.waitForLoadState('networkidle')
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check(extra <= 0, `no horizontal scroll at 390px on ${path}`)
  }

  // Store locator: the Empire directory loads, filters and opens a store
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(BASE + '/stores')
  await page.getByRole('heading', { name: /Every Empire store/ }).waitFor()
  check(await page.locator('.lc, .lp').count() > 0, 'store map shows clusters or pins')
  await page.getByRole('button', { name: /^Safeway/ }).click()
  await page.getByPlaceholder('Town, store or province').fill('Halifax')
  await page.locator('aside li button').first().click()
  await page.getByRole('link', { name: 'Directions' }).waitFor()
  check(true, 'store search and drawer work')

  // API docs still served
  const docs = await page.request.get(BASE + '/docs')
  check(docs.ok(), '/docs is served')

  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
} finally {
  await browser.close()
}
if (failures) {
  console.error(`\n${failures} check(s) failed`)
  process.exit(1)
}
console.log('\nAll smoke checks passed')
