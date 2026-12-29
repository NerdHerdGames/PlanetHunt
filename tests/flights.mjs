/* global document, requestAnimationFrame, console, Event */
import assert from 'node:assert/strict'
import { flightSpeed } from '../src/flight.ts'

// Advance the app's animation clock between rendered frames. Image decoding,
// shader compilation, GPU draws and input still run in the real browser.
export async function verifyFlights(browser, url, low) {
  const page = await browser.newPage({
    viewport: low ? { width: 420, height: 670 } : { width: 784, height: 490 },
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.setDefaultTimeout(10000)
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
  const advanceFlight = (ms) => advance(ms / flightSpeed)
  const click = (id) => page.evaluate((name) => document.getElementById(name).click(), id)
  const at = (view) => page.waitForSelector('[data-view="' + view + '"]')
  const snap = (name) =>
    page.screenshot({ path: '.local/' + (low ? 'low' : 'standard') + '-flight-' + name + '.png' })
  await page.goto(url + '?debug&quality=' + (low ? 'low' : 'standard'))
  await page.waitForSelector('#loading', { state: 'hidden' })
  await advance(100)
  await click('earth')
  await at('inbound')
  await advance(1100)
  await at('orbit')
  // Leave a saved orbit, lose the destination and reload the old world.
  await click('sol')
  await advance(2100)
  const bad = /\/(1k_mars\.webp|2k_mars\.jpg)$/
  await page.route(bad, (r) => r.fulfill({ contentType: 'image/jpeg', body: 'broken' }))
  await click('mars')
  await at('flight')
  await advanceFlight(1600)
  await page.waitForSelector('#retry')
  assert.equal(await page.getAttribute('.current', 'id'), 'earth')
  await page.unroute(bad)
  await click('back')
  await at('inbound')
  await advance(1600)
  await at('orbit')
  assert.equal(await page.textContent('#title'), 'Earth')
  const counts = {}
  for (let n = 0; n < 20; n++) {
    const dest = n % 2 ? 'earth' : 'mars',
      from = n % 2 ? 'mars' : 'earth'
    if (n < 2) {
      await page.keyboard.press(n ? 'ArrowRight' : 'ArrowLeft')
      await page.evaluate(
        (key) => {
          for (let i = 0; i < 8; i++) document.getElementById(key).click()
        },
        n ? 'farther' : 'closer',
      )
      for (let frame = 0; frame < 20; frame++) await advance(50)
    }
    await click('sol')
    await advance(2100)
    await at('system')
    const memory = (await page.textContent('#stats')).match(/\d+ textures/)[0]
    counts[from] ??= memory
    assert.equal(memory, counts[from])
    await click(dest)
    await at('flight')
    assert.ok(await page.isHidden('#map'))
    assert.ok(await page.isVisible('#skip'))
    await click(from)
    if (n === 2) {
      // Early Skip must wait for the blocked surface, even under repeated taps.
      let resume
      const held = new Promise((resolve) => {
        resume = resolve
      })
      await page.route(bad, async (r) => {
        await held
        await r.continue()
      })
      await click('skip')
      await click('skip')
      await advance(90)
      assert.equal(await page.getAttribute('main', 'data-view'), 'flight')
      resume()
      await at('orbit')
      await page.unroute(bad)
    } else if (n >= 4 && n % 3 === 0) {
      await click('skip')
      await at('orbit')
    } else {
      if (n < 2) {
        await advanceFlight(800)
        await snap(dest + '-depart')
        await advanceFlight(850)
        await snap(dest + '-sun')
        // Resume and jump the clock in one task so no intermediate frame
        // can consume the visibility reset before the simulated time gap.
        await page.evaluate(() => {
          globalThis.clock += 30000
          document.dispatchEvent(new Event('visibilitychange'))
        })
        await advance(0)
        assert.equal(await page.getAttribute('main', 'data-view'), 'flight')
      } else await advanceFlight(1650)
      await advanceFlight(950)
      if (n < 2) await snap(dest + '-cruise')
      // On a slow decode the clock pauses at the distant dot.
      await advanceFlight(1500)
      assert.equal(await page.getAttribute('main', 'data-view'), 'flight')
      if (n < 2) await snap(dest + '-approach')
      if (n === 3) await page.keyboard.press('Escape')
      for (let step = 0; step < 6 && (await page.isVisible('#skip')); step++)
        await advanceFlight(950)
      await at('orbit')
    }
    assert.equal((await page.textContent('#title')).toLowerCase(), dest)
    assert.ok(await page.isVisible('#arrival'))
    assert.ok(await page.isHidden('#skip'))
    if (n < 2) {
      await page.waitForTimeout(300)
      await snap(dest + '-arrival')
      await page.locator('#facts').tap()
      assert.ok(await page.isVisible('#message'))
      await click('dismiss')
    }
  }
  // Check both directions through each ringed arrival and back to the
  // original texture count after all outer detail resources have been freed.
  for (const id of [
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'ceres',
    'pluto',
    'haumea',
    'makemake',
    'eris',
    'sun',
    'earth',
  ]) {
    await click('sol')
    await advance(2100)
    await at('system')
    await click(id)
    await at('flight')
    await advanceFlight(1600)
    await advanceFlight(1050)
    await advanceFlight(1400)
    if (id === 'saturn' || id === 'uranus' || id === 'haumea' || id === 'sun')
      await snap(id + '-approach')
    for (let step = 0; step < 6 && (await page.isVisible('#skip')); step++) await advanceFlight(950)
    await at('orbit')
    assert.equal((await page.textContent('#title')).toLowerCase(), id)
    await advance(2200)
    await snap(id + '-arrival')
  }
  await click('sol')
  await advance(2100)
  await at('system')
  assert.ok((await page.textContent('#stats')).includes(counts.earth))
  assert.deepEqual(errors, [])
  console.log(low ? 'Low' : 'Standard', '10 round trips, stable map counts', counts)
  await page.close()
}
