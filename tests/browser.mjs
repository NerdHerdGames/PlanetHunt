/* global HTMLMediaElement, document, setTimeout, console */
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import process from 'node:process'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const errors = []
let browser
try {
  await mkdir('.local', { recursive: true })
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  for (const low of [false, true]) {
    const page = await browser.newPage({
      viewport: low ? { width: 600, height: 960 } : { width: 1280, height: 800 },
      hasTouch: true,
      isMobile: true,
    })
    page.setDefaultTimeout(11000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('request', (req) => {
      if (!req.url().startsWith(url) && !req.url().startsWith('data:')) errors.push(req.url())
    })
    await page.addInitScript(() => {
      globalThis.played = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        globalThis.narration = this
        this.onplaying = () => globalThis.played.push(this.src.split('/').pop())
        return play.call(this)
      }
    })
    await page.goto(url + (low ? '?quality=low' : '?quality=standard'))
    await page.waitForSelector('#loading', { state: 'hidden' })
    await page.waitForTimeout(450)
    assert.equal(await page.evaluate(() => globalThis.played.length), 0)
    const tap = async (id) => page.locator('#' + id).tap()
    const shot = (name) =>
      page.screenshot({ path: '.local/' + (low ? 'low-' : 'standard-') + name + '.png' })
    const heard = async (file) =>
      page.waitForFunction((f) => globalThis.played.includes(f + '.wav'), file)
    await shot('open')
    await tap('facts')
    await heard('home')
    await tap('facts')
    assert.match(await page.textContent('#caption'), /third planet/)
    await tap('sound')
    await tap('facts')
    assert.match(await page.textContent('#caption'), /Oceans/)
    await tap('sound')
    await heard('ocean')
    await tap('dismiss')
    await tap('facts')
    await heard('day')
    await tap('reset')
    await tap('closer')
    await tap('farther')
    await tap('reset')
    await tap('hunt')
    await heard('find')
    await tap('hunt')
    await heard('found')
    await page.waitForTimeout(650)
    await shot('win')
    assert.match(await page.textContent('#caption'), /You found/)
    await tap('reset')
    await page.waitForTimeout(1200)
    await tap('hunt')
    const { width, height } = page.viewportSize()
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, pts) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: pts.map((x, id) => ({ x, y: height * 0.46, id })),
      })
    await touch('touchStart', [width * 0.65])
    for (let i = 1; i <= 7; i++) await touch('touchMove', [width * 0.65 - height * 0.03 * i])
    await touch('touchEnd', [])
    await page.waitForSelector('#hunt.won')
    await tap('reset')
    await touch('touchStart', [width * 0.4, width * 0.6])
    await touch('touchMove', [width * 0.32, width * 0.68])
    await touch('touchEnd', [])
    assert.equal(await page.isVisible('#message'), false)
    await tap('reset')
    const at = (view) => page.waitForSelector('main[data-view="' + view + '"]')
    await tap('facts')
    await page.waitForFunction(() => !globalThis.narration.paused)
    await tap('sol')
    await page.evaluate(() => document.querySelector('#sol').click())
    await at('system')
    assert.ok(await page.evaluate(() => globalThis.narration.paused))
    assert.equal(await page.isVisible('#message'), false)
    assert.equal(await page.locator('#map button').count(), 1)
    await page.waitForTimeout(350)
    await shot('sol')
    const marker = () => page.locator('#earth').boundingBox()
    const first = await marker()
    assert.ok(first.width >= 56 && first.height >= 56)
    const overEarth = { x: first.x + first.width / 2, y: first.y + 20, id: 0 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [overEarth] })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...overEarth, x: overEarth.x + 120 }],
    })
    await touch('touchEnd', [])
    assert.equal(await page.getAttribute('main', 'data-view'), 'system')
    await touch('touchStart', [width * 0.7])
    await touch('touchMove', [width * 0.39])
    await touch('touchEnd', [])
    const moved = await marker()
    assert.ok(Math.hypot(first.x - moved.x, first.y - moved.y) > 20)
    await page.locator('#earth .tag').tap()
    await at('earth')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await tap('sound')
    // Compare the rendered globe before and after Back at each zoom limit.
    const sample = async () => {
      const png = await page.screenshot()
      return page.evaluate(
        async (src) => {
          const img = document.createElement('img')
          img.src = src
          await img.decode()
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.drawImage(img, 0, 0, 64, 64)
          return Array.from(ctx.getImageData(16, 16, 32, 32).data)
        },
        'data:image/png;base64,' + png.toString('base64'),
      )
    }
    for (const key of ['closer', 'farther']) {
      await page.evaluate((id) => {
        for (let i = 0; i < 7; i++) document.getElementById(id).click()
      }, key)
      await touch('touchStart', [width * 0.8])
      await touch('touchMove', [width * 0.8 - height * 0.34])
      await touch('touchEnd', [])
      await page.waitForTimeout(800)
      const before = await sample()
      await tap('sol')
      await at('system')
      await tap('back')
      await at('earth')
      await page.waitForTimeout(400)
      const after = await sample()
      const mean = before.reduce((sum, c, i) => sum + Math.abs(c - after[i]), 0) / before.length
      assert.ok(mean < 4, 'Earth view changed during map visit by ' + mean)
      assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Unmute narration')
    }
    await tap('sound')
    await tap('reset')
    if (!low) {
      await page.setViewportSize({ width: 800, height: 480 })
      await page.waitForTimeout(400)
      await shot('compact')
      await tap('facts')
      await page.waitForTimeout(500)
      await shot('compact-fact')
      await page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const ext = gl.getExtension('WEBGL_lose_context')
        ext.loseContext()
        setTimeout(() => ext.restoreContext(), 500)
      })
      await page.waitForEvent('load')
      await page.waitForSelector('#loading', { state: 'hidden' })
    }
    await page.close()
    console.log((low ? 'Low' : 'Standard') + ' profile passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
