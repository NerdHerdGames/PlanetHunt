/* global document, requestAnimationFrame, Event, console, innerWidth, innerHeight */
import assert from 'node:assert/strict'
import { meanChange, sampleScene } from './scene-sample.mjs'
import queue from '../docs/voice-lines-to-generate.json' with { type: 'json' }

export async function verifyJumps(browser, url, low) {
  const page = await browser.newPage({
    viewport: low ? { width: 420, height: 670 } : { width: 880, height: 550 },
    hasTouch: true,
  })
  page.setDefaultTimeout(10000)
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (req) => {
    const path = req.url()
    if (!path.startsWith(url) && !path.startsWith('data:')) errors.push(path)
    requests.push(path)
  })
  const at = (view) => page.waitForSelector('main[data-view="' + view + '"]')
  const tap = (id) => page.locator('[id="' + id + '"]').tap()
  const click = (id) => page.evaluate((id) => document.getElementById(id).click(), id)
  const shot = (name) =>
    page.screenshot({ path: '.local/' + (low ? 'low-' : 'standard-') + name + '.png' })
  await page.addInitScript(() => {
    const raf = globalThis.requestAnimationFrame.bind(globalThis)
    globalThis.clock = 100
    globalThis.requestAnimationFrame = (fn) => raf(() => fn(globalThis.clock))
  })
  const advance = (ms) =>
    page.evaluate(
      (delta) =>
        new Promise((resolve) => {
          globalThis.clock += delta
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        }),
      ms,
    )
  async function arrive(view = 'system') {
    for (let i = 0; i < 12 && (await page.isVisible('#skip')); i++) await advance(2300)
    await at(view)
  }
  async function reveal() {
    await click('milky')
    await advance(1600)
    await at('galaxy')
  }
  async function checkMap(id) {
    await at('system')
    assert.equal(await page.getAttribute('main', 'data-system'), id)
    assert.equal(await page.locator('#map .destination').count(), id === 'sol' ? 14 : 3)
    assert.ok(await page.isHidden('#back'))
    await advance(2250)
    const stats = await page.textContent('#stats')
    return stats.match(/\d+ (?:textures|geometries)/g)
  }
  await page.goto(url + '?debug&quality=' + (low ? 'low' : 'standard'))
  await page.waitForSelector('#loading', { state: 'hidden' })
  await advance(50)
  await tap('earth')
  await at('inbound')
  await arrive('orbit')
  await click('closer')
  for (let i = 0; i < 12; i++) await advance(50)
  const earth = await sampleScene(page)
  await Promise.all([page.waitForRequest('**/voice/home.wav'), tap('facts')])
  assert.ok(requests.some((p) => p.endsWith('/voice/home.wav')))
  await tap('sol')
  await arrive()
  await reveal()
  await shot('galaxy')
  const targets = page.locator('#galaxy .destination')
  assert.equal(await targets.count(), 8)
  const core = page.locator('#sagittarius')
  const center = await core.boundingBox()
  const solStar = page.locator('#to-sol')
  const start = await solStar.boundingBox()
  const viewport = page.viewportSize()
  // Spin a full turn, checking both the ring and the name as touch targets.
  for (let step = 1; step <= 8; step++) {
    await page.mouse.move(6, viewport.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(6 + viewport.width / 4, viewport.height * 0.5)
    await page.mouse.up()
    await advance(16)
    const current = await solStar.boundingBox()
    const neighbor = await page.locator('#to-proxima').boundingBox()
    const gap =
      Math.hypot(
        neighbor.x + neighbor.width / 2 - current.x - current.width / 2,
        neighbor.y + neighbor.height / 2 - current.y - current.height / 2,
      ) -
      (current.width + neighbor.width) / 2
    assert.ok(
      gap > 0 && gap < 56,
      'The neighboring stars should stay close with separate tap targets',
    )
    const delta = Math.hypot(current.x - start.x, current.y - start.y)
    assert.ok(step === 8 ? delta < 2 : delta > 30, 'Star should move with the galaxy')
    assert.deepEqual(await core.boundingBox(), center)
    assert.ok(
      await targets.evaluateAll((buttons) =>
        buttons.every((button) => {
          const rect = button.getBoundingClientRect()
          return (
            rect.width >= 56 &&
            rect.height >= 56 &&
            ['.target', '.tag'].every((selector) => {
              const r = button.querySelector(selector).getBoundingClientRect()
              return (
                r.x >= 0 &&
                r.right <= innerWidth &&
                r.y >= 0 &&
                r.bottom <= innerHeight &&
                document
                  .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
                  ?.closest('button') === button
              )
            })
          )
        }),
      ),
    )
  }
  // Inspecting the core keeps the same galaxy orientation and parked orbit.
  await core.locator('.tag').tap()
  await at('core')
  await advance(1000)
  assert.equal(await page.textContent('#title'), 'Sagittarius A*')
  assert.match(await page.textContent('#coreNote'), /event horizon/)
  assert.ok(await page.isHidden('#galaxy'))
  await shot('sagittarius')
  await page.mouse.move(viewport.width / 2, viewport.height / 2)
  await page.mouse.down()
  await page.mouse.move(viewport.width * 0.8, viewport.height * 0.85)
  await page.mouse.up()
  await advance(100)
  await tap('back')
  await advance(1000)
  await at('galaxy')
  assert.deepEqual(await solStar.boundingBox(), start)
  assert.ok(await page.isHidden('#coreNote'))
  assert.equal(await page.getAttribute('#to-sol', 'aria-current'), 'true')
  assert.ok(!requests.some((p) => p.includes('proxima')))
  // A pinch beginning on a destination must never choose it on release.
  const touch = await page.context().newCDPSession(page)
  const rect = await page.locator('#to-proxima').boundingBox()
  const fingers = [
    { id: 1, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    { id: 2, x: 30, y: 130 },
  ]
  for (const [type, touchPoints] of [
    ['touchStart', fingers.slice(0, 1)],
    ['touchStart', fingers],
    ['touchEnd', []],
  ]) {
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  await touch.detach()
  assert.equal(await page.getAttribute('main', 'data-view'), 'galaxy')
  await page.locator('#to-sol .tag').tap()
  await arrive()
  assert.equal(await page.getAttribute('.destination.current', 'id'), 'earth')
  await reveal()
  // Hold the first target even after Skip. A broken preview should release
  // the departing scene and offer both Retry and Home on the galaxy.
  let release
  const wait = new Promise((resolve) => {
    release = resolve
  })
  const broken = '**/proximab_preview.webp'
  await page.route(broken, async (route) => {
    await wait
    await route.fulfill({ contentType: 'image/webp', body: 'missing' })
  })
  await page.locator('#to-proxima .target').tap()
  await advance(900)
  assert.ok(
    meanChange(earth, await sampleScene(page)) < 4,
    'Jump must restore the saved Earth view',
  )
  await advance(900)
  assert.ok(meanChange(earth, await sampleScene(page)) > 12, 'Earth should be receding')
  assert.ok(!requests.some((p) => p.includes('proximab_preview')))
  await shot('departure')
  await tap('skip')
  await click('skip')
  await click('to-sol')
  await advance(9000)
  assert.equal(await page.getAttribute('main', 'data-view'), 'jump')
  release()
  await page.waitForSelector('#retry')
  await at('galaxy')
  assert.ok(await page.isVisible('#home'))
  await page.unroute(broken)
  await tap('retry')
  await advance(2150)
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
    globalThis.clock += 60000
  })
  await advance(10)
  await at('jump')
  await advance(1000)
  await shot('tunnel')
  await arrive()
  await checkMap('proxima')
  assert.ok(!requests.some((p) => p.match(/[12]k_proxima[bd]/)))
  await shot('proxima-map')
  // Start at b, fly inward to d, then visit the red dwarf.
  for (const id of ['proximab', 'proximad', 'proxima']) {
    await page.locator('#' + id + ' .tag').tap()
    await at(id === 'proximab' ? 'inbound' : 'flight')
    await arrive('orbit')
    await shot(id)
    assert.match(await page.textContent('#worldKind'), /Artist’s impression/)
    const lines = queue.filter((line) => line.cue.startsWith(id + '-'))
    assert.equal(lines.length, 5)
    for (const line of lines.slice(0, 3)) {
      await click('facts')
      assert.equal(await page.textContent('#caption'), line.text)
      await click('dismiss')
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click('hunt')
    assert.equal(await page.textContent('#caption'), lines[3].text)
    await click('hunt')
    await page.waitForSelector('#hunt.won')
    assert.equal(await page.textContent('#caption'), lines[4].text)
    await click('reset')
    await advance(40)
    await click('hunt')
    const { width, height } = page.viewportSize()
    const cdp = await page.context().newCDPSession(page)
    const [dx, dy] = { proxima: [0.17, 0.09], proximab: [-0.21, 0], proximad: [0.29, 0.1] }[id]
    for (let i = 0; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [
          {
            id: 0,
            x: width * 0.53 + (height * dx * i) / 8,
            y: height * (0.43 + (dy * i) / 8),
          },
        ],
      })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    await page.waitForSelector('#hunt.won')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    if (id !== 'proxima') {
      await tap('sol')
      await arrive()
    }
    if (id === 'proximab') {
      await reveal()
      assert.equal(await page.getAttribute('#to-proxima', 'aria-current'), 'true')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await tap('sagittarius')
      await at('core')
      await advance(16)
      await page.keyboard.press('Escape')
      await advance(16)
      await at('galaxy')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await tap('back')
      await arrive()
      assert.equal(await page.getAttribute('#map .current', 'id'), 'proximab')
    }
  }
  await tap('home')
  await advance(700)
  await shot('home-departure')
  await advance(5100)
  await click('skip')
  await at('system')
  const sol = await checkMap('sol')
  let proxima
  for (let i = 0; i < 10; i++) {
    if (i === 1) await page.emulateMedia({ reducedMotion: 'reduce' })
    if (i === 2) await page.emulateMedia({ reducedMotion: 'no-preference' })
    await reveal()
    await click('to-proxima')
    await click('to-sol')
    if (i > 1) await click('skip')
    await arrive()
    const counts = await checkMap('proxima')
    proxima ??= counts
    assert.deepEqual(counts, proxima)
    if (i === 0) {
      await reveal()
      await click('to-sol')
    } else if (i === 1) {
      await reveal()
      await tap('sagittarius')
      await at('core')
      await advance(16)
      await tap('home')
    } else await click('home')
    if (i > 1) await click('skip')
    await arrive()
    assert.deepEqual(await checkMap('sol'), sol)
  }
  assert.equal(sol.length, 2)
  assert.equal(proxima.length, 2)
  assert.ok(parseInt(sol[0]) > parseInt(proxima[0]))
  assert.ok(!requests.some((p) => p.includes('/voice/proxima')))
  // Check the order from the star outwards, including the two systems
  // where discovery order and orbital order differ.
  const families = {
    'trappist-1': 'bcdefgh',
    'kepler-90': 'bcidefgh',
    'kepler-186': 'bcdef',
    'kepler-452': 'b',
    '55cancri': 'ebcfd',
  }
  for (const [host, letters] of Object.entries(families)) {
    await reveal()
    await tap('to-' + host)
    await arrive()
    assert.equal(await page.getAttribute('main', 'data-system'), host)
    const ids = [host, ...Array.from(letters, (letter) => host + letter)]
    assert.deepEqual(
      await page.locator('#map .destination').evaluateAll((buttons) => buttons.map((b) => b.id)),
      ids,
    )
    await shot(host + '-map')
    for (const [i, id] of ids.entries()) {
      if (i === 2) await page.emulateMedia({ reducedMotion: 'reduce' })
      await tap(id)
      await at(i === 1 ? 'flight' : 'inbound')
      await arrive('orbit')
      const lines = queue.filter((line) => line.cue.startsWith(id + '-'))
      assert.equal(lines.length, 5, id)
      assert.equal(await page.textContent('#title'), lines[0].planet)
      assert.match(await page.textContent('#worldKind'), /Artist’s impression/)
      if (i === 1) await shot(id)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const line of lines.slice(0, 3)) {
        await click('facts')
        assert.equal(await page.textContent('#caption'), line.text)
      }
      await click('hunt')
      assert.equal(await page.textContent('#caption'), lines[3].text)
      await click('hunt')
      await page.waitForSelector('#hunt.won')
      assert.equal(await page.textContent('#caption'), lines[4].text)
      await click('sol')
      await arrive()
      assert.equal(await page.getAttribute('#map .current', 'id'), id)
      if (i === 0) await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }
  await tap('home')
  await arrive()
  assert.deepEqual(await checkMap('sol'), sol)
  assert.deepEqual(errors, [])
  console.log(low ? 'Low' : 'Standard', '10 star round trips, stable maps', { sol, proxima })
  await page.close()
}
