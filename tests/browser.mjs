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
