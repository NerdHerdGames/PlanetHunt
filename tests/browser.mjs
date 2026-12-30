/* global HTMLMediaElement, document, setTimeout, console */
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import process from 'node:process'
import queue from '../docs/voice-lines-to-generate.json' with { type: 'json' }
import { verifyFlights } from './flights.mjs'
import { verifyJumps } from './jumps.mjs'
import { meanChange, sampleScene } from './scene-sample.mjs'

// A rotating plane used to go edge-on, then vanish for half a turn. Sample
// the rendered light across the disk, including after a half turn.
async function verifyMapSun(page) {
  const { width, height } = page.viewportSize()
  const centerY = Math.round(height * (width < height ? 0.56 : 0.523))
  const earth = () => page.locator('#earth').boundingBox()
  const initial = await earth()
  let previous
  for (let i = 1; i <= 4; i++) {
    await page.mouse.move(9, height * 0.35)
    await page.mouse.down()
    await page.mouse.move(9 + width / 2, height * 0.35)
    await page.mouse.up()
    const png = await page.screenshot({
      clip: { x: width / 2 - 10, y: centerY - 10, width: 20, height: 20 },
    })
    const { lit, green } = await page.evaluate(
      async (src) => {
        const image = document.createElement('img')
        image.src = src
        await image.decode()
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, 20, 20).data
        let count = 0
        for (let j = 0; j < data.length; j += 4)
          if (data[j] > 220 && data[j + 1] > 95 && data[j + 2] < 235) count++
        return { lit: count, green: Array.from(data.filter((_, i) => i % 4 === 1)) }
      },
      'data:image/png;base64,' + png.toString('base64'),
    )
    assert.ok(lit > 265, `Sun missing or squashed at ${i * 90} degrees: ${lit} warm pixels`)
    if (previous) {
      const change = green.reduce((sum, g, j) => sum + Math.abs(g - previous[j]), 0) / green.length
      assert.ok(change > 10, `Sun surface did not turn at ${i * 90} degrees: ${change}`)
    }
    previous = green
    const current = await earth()
    const moved = Math.hypot(initial.x - current.x, initial.y - current.y)
    assert.ok(i === 4 ? moved < 2 : moved > 20, 'Map must actually turn around the Sun')
  }
}

const server = await preview({ base: '/PlanetHunt/', preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const selectionEnabled = server.config.env.VITE_NARRATOR_SELECTION === 'true'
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
    const downloads = []
    page.on('request', (req) => {
      if (!selectionEnabled && req.url().includes('/voice/male/')) errors.push(req.url())
      if (queue.some(({ output }) => req.url().endsWith(output.slice('public'.length))))
        errors.push(req.url())
      if (req.url().includes('/textures/')) downloads.push(req.url().split('/').pop())
      if (!req.url().startsWith(url) && !req.url().startsWith('data:')) errors.push(req.url())
    })
    await page.addInitScript((enabled) => {
      if (!enabled) globalThis.localStorage.setItem('planetHunt.narrator', 'male')
      globalThis.played = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        globalThis.narration = this
        this.onplaying = () => globalThis.played.push(this.src.split('/').pop())
        return play.call(this)
      }
    }, selectionEnabled)
    await page.goto(url + (low ? '?quality=low' : '?quality=standard'))
    await page.waitForSelector('#loading', { state: 'hidden' })
    await page.waitForTimeout(450)
    assert.equal(await page.evaluate(() => globalThis.played.length), 0)
    const tap = async (id) => page.locator('#' + id).tap()
    const shot = (name) =>
      page.screenshot({ path: '.local/' + (low ? 'low-' : 'standard-') + name + '.png' })
    const heard = async (file) =>
      page.waitForFunction((f) => globalThis.played.includes(f + '.wav'), file)
    const at = (view) => page.waitForSelector('main[data-view="' + view + '"]')
    await at('system')
    assert.equal(await page.isVisible('#back'), false)
    assert.equal(await page.getAttribute('.destination.current', 'id'), 'earth')
    assert.equal(await page.locator('#map button.destination').count(), 14)
    assert.equal(await page.locator('#map .destination.dwarf').count(), 5)
    for (const button of await page.locator('#map button.destination').all()) {
      const rect = await button.boundingBox()
      assert.ok(rect.width >= 56 && rect.height >= 56)
      for (const part of ['.tag', '.target']) {
        assert.ok(
          await button.locator(part).evaluate((el) => {
            const rect = el.getBoundingClientRect()
            return (
              document
                .elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
                ?.closest('button') === el.closest('button')
            )
          }),
        )
      }
    }
    const marsBox = await page.locator('#mars').boundingBox()
    assert.ok(marsBox.width >= 56 && marsBox.height >= 56)
    await shot('landing')
    await verifyMapSun(page)
    assert.ok(!downloads.some((name) => /^[12]k_(?!stars_milky_way)/.test(name)))
    await tap('earth')
    await at('orbit')
    await page.waitForTimeout(350)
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
    await tap('facts')
    await page.waitForFunction(() => !globalThis.narration.paused)
    await tap('sol')
    await page.evaluate(() => document.querySelector('#sol').click())
    await at('system')
    assert.ok(await page.evaluate(() => globalThis.narration.paused))
    assert.equal(await page.isVisible('#message'), false)
    assert.equal(await page.getAttribute('.destination.current', 'id'), 'earth')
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
    // Swipe clear of the new outer destinations.
    await touch('touchStart', [width * 0.94])
    await touch('touchMove', [width * 0.63])
    await touch('touchEnd', [])
    const moved = await marker()
    assert.ok(Math.hypot(first.x - moved.x, first.y - moved.y) > 20)
    await page.locator('#earth .tag').tap()
    await at('orbit')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await tap('sound')
    // Compare the rendered globe before and after Back at each zoom limit.
    for (const key of ['closer', 'farther']) {
      await page.evaluate((id) => {
        for (let i = 0; i < 7; i++) document.getElementById(id).click()
      }, key)
      await touch('touchStart', [width * 0.8])
      await touch('touchMove', [width * 0.8 - height * 0.34])
      await touch('touchEnd', [])
      await page.waitForTimeout(800)
      const before = await sampleScene(page)
      await tap('sol')
      await at('system')
      await tap('back')
      await at('orbit')
      await page.waitForTimeout(400)
      const mean = meanChange(before, await sampleScene(page))
      assert.ok(mean < 4, 'Earth view changed during map visit by ' + mean)
      assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Unmute narration')
    }
    await tap('sound')
    await tap('reset')
    await tap('sol')
    await at('system')
    // A valid HTTP response with broken image data exercises the decoder and
    // the fallback path without suppressing unrelated console errors.
    const surface = /\/(1k_mars\.webp|2k_mars\.jpg)$/
    let failures = 0
    await page.route(surface, (route) => {
      failures++
      return route.fulfill({ contentType: 'image/jpeg', body: 'invalid' })
    })
    await tap('mars')
    await page.waitForSelector('#retry')
    assert.equal(failures, low ? 1 : 2)
    assert.equal(await page.getAttribute('.destination.current', 'id'), 'earth')
    assert.equal(await page.isVisible('#back'), true)
    await page.unroute(surface)
    // The browser can reuse the good relief image from the failed attempt.
    assert.ok(downloads.includes((low ? '1' : '2') + 'k_mars_normal.webp'))
    downloads.length = 0
    await tap('retry')
    await at('orbit')
    assert.ok(downloads.includes(low ? '1k_mars.webp' : '2k_mars.jpg'))
    assert.ok(!downloads.some((name) => name.includes('earth')))
    assert.equal(await page.textContent('#title'), 'Mars')
    assert.equal(await page.isVisible('#narrator'), selectionEnabled)
    assert.match(await page.textContent('#hunt'), /Find ice/)
    await page.waitForTimeout(350)
    await shot('mars')
    const checkMarsAudio = async (cue) => {
      if (!queue.some((line) => line.cue === cue)) await heard(cue)
    }
    for (const [cue, words] of [
      ['mars-size', /half as wide/],
      ['mars-dust', /rusty iron/],
      ['mars-moons', /Phobos and Deimos/],
    ]) {
      await tap('facts')
      await checkMarsAudio(cue)
      assert.match(await page.textContent('#caption'), words)
      if (cue === 'mars-dust') {
        const playing = (path) =>
          page.waitForFunction((suffix) => {
            const audio = globalThis.narration
            return (
              audio.currentSrc.endsWith('/voice/' + suffix) &&
              !audio.paused &&
              audio.currentTime > 0
            )
          }, path)
        await playing('mars-dust.wav')
        if (selectionEnabled) {
          await tap('narrator')
          assert.equal(await page.getAttribute('#female', 'aria-pressed'), 'true')
          await shot('narrator')
          await tap('male')
          await playing('male/mars-dust.wav')
          await tap('sound')
          await tap('narrator')
          await tap('female')
          assert.ok(await page.evaluate(() => globalThis.narration.paused))
          await tap('sound')
          await playing('mars-dust.wav')
        } else {
          assert.equal(
            await page.evaluate(() => globalThis.localStorage.getItem('planetHunt.narrator')),
            'male',
          )
        }
      }
      if (!queue.some((line) => line.cue === cue)) await tap('dismiss')
    }
    await tap('sound')
    await tap('hunt')
    assert.match(await page.textContent('#caption'), /white ice/)
    assert.ok(await page.evaluate(() => globalThis.narration.paused))
    await tap('sound')
    await checkMarsAudio('mars-find')
    await tap('hunt')
    await checkMarsAudio('mars-found')
    await page.waitForSelector('#hunt.won')
    assert.equal(await page.textContent('#caption'), 'You found it! The icy north pole of Mars.')
    await page.waitForTimeout(650)
    await shot('pole')
    await tap('hunt')
    await page.waitForTimeout(350)
    assert.match(await page.textContent('#hunt'), /Show me/)
    const dragDown = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: [{ x: width * 0.5, y: height * y, id: 0 }],
      })
    await dragDown('touchStart', 0.32)
    for (let i = 1; i <= 6; i++) await dragDown('touchMove', 0.32 + i * 0.04)
    await touch('touchEnd', [])
    await page.waitForSelector('#hunt.won')
    await tap('reset')
    await page.waitForTimeout(300)
    assert.equal(await page.isVisible('#message'), false)
    await touch('touchStart', [width * 0.85])
    await touch('touchMove', [width * 0.85 - height * 0.5])
    await touch('touchEnd', [])
    await page.waitForTimeout(400)
    await shot('night')
    await tap('sol')
    await at('system')
    assert.equal(await page.getAttribute('.destination.current', 'id'), 'mars')
    await page.keyboard.press('Escape')
    await at('orbit')
    assert.equal(await page.textContent('#title'), 'Mars')
    for (const id of ['earth', 'mars', 'earth']) {
      await tap('sol')
      await at('system')
      await page.locator('#' + id + ' .tag').tap()
      await at('orbit')
      assert.equal((await page.textContent('#title')).toLowerCase(), id)
      assert.match(await page.textContent('#hunt'), id === 'earth' ? /Find lights/ : /Find ice/)
    }
    await tap('facts')
    assert.match(await page.textContent('#caption'), /third planet/)
    await tap('dismiss')
    await tap('sol')
    await at('system')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await tap('mercury')
    await at('flight')
    await page.waitForSelector('main[data-view="orbit"]', { timeout: 20000 })
    assert.equal(await page.textContent('#title'), 'Mercury')
    await page.waitForTimeout(400)
    await shot('mercury')
    for (const words of [/smallest planet/, /88 Earth days/, /craters/]) {
      await tap('facts')
      assert.match(await page.textContent('#caption'), words)
      await tap('dismiss')
    }
    await tap('hunt')
    await tap('hunt')
    await page.waitForSelector('#hunt.won')
    await page.waitForTimeout(500)
    await shot('rays')
    await tap('reset')
    await tap('sol')
    await at('system')
    await tap('venus')
    await at('flight')
    await page.waitForSelector('main[data-view="orbit"]', { timeout: 20000 })
    assert.equal(await page.textContent('#title'), 'Venus')
    await shot('venus')
    for (const words of [/clouds/, /hottest/, /243 Earth days/]) {
      await tap('facts')
      assert.match(await page.textContent('#caption'), words)
      await tap('dismiss')
    }
    await tap('hunt')
    await tap('hunt')
    await page.waitForSelector('#hunt.won')
    await shot('crescent')
    await tap('reset')
    await tap('sol')
    await at('system')
    await tap('mars')
    await at('flight')
    await tap('skip')
    await at('orbit')
    assert.equal(await page.textContent('#title'), 'Mars')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [id, dx, dy] of [
      ['jupiter', 0.135, -0.135],
      ['saturn', 0, -0.13],
      ['uranus', 0.3, 0],
      ['neptune', 0.19, 0.04],
      ['ceres', 0.15, 0.12],
      ['pluto', 0, 0.14],
      ['haumea', 0.23, -0.06],
      ['makemake', -0.21, 0],
      ['eris', 0.31, 0.09],
      ['sun', 0.18, 0.04],
    ]) {
      await tap('sol')
      await at('system')
      await page.locator('#' + id + ' .tag').tap()
      await at('orbit')
      assert.equal((await page.textContent('#title')).toLowerCase(), id)
      await page.waitForTimeout(250)
      await shot(id)
      assert.equal(
        await page.isVisible('#worldKind'),
        ['ceres', 'pluto', 'haumea', 'makemake', 'eris', 'sun'].includes(id),
      )
      if (['haumea', 'makemake', 'eris', 'sun'].includes(id))
        assert.match(await page.textContent('#worldKind'), /Artist’s impression/)
      const checkLine = async (suffix) => {
        const cue = queue.find((line) => line.cue === id + '-' + suffix)
        if (cue) assert.equal(await page.textContent('#caption'), cue.text)
      }
      for (const line of queue.filter((line) => line.cue.startsWith(id + '-')).slice(0, 3)) {
        await tap('facts')
        assert.equal(await page.textContent('#caption'), line.text)
        await tap('dismiss')
      }
      await tap('hunt')
      await checkLine('find')
      await tap('hunt')
      await page.waitForSelector('#hunt.won')
      await checkLine('found')
      await shot(id + '-win')
      await tap('hunt')
      await page.waitForTimeout(200)
      assert.equal(await page.isVisible('#hunt.won'), false)
      for (let i = 0; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [
            { id: 0, x: width * 0.36 + (height * dx * i) / 8, y: height * (0.45 + (dy * i) / 8) },
          ],
        })
      }
      await touch('touchEnd', [])
      await page.waitForSelector('#hunt.won')
      await tap('reset')
      await page.waitForSelector('#message', { state: 'hidden' })
    }
    await tap('sol')
    await at('system')
    await tap('earth')
    await at('orbit')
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
    await verifyFlights(browser, url, low)
    await verifyJumps(browser, url, low)
    console.log((low ? 'Low' : 'Standard') + ' profile passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
