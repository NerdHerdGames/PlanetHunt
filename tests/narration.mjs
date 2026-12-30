/* global HTMLMediaElement */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import queue from '../docs/voice-lines-to-generate.json' with { type: 'json' }

const pending = new Set(queue.map(({ cue }) => cue))

export async function monitorNarration(page, errors) {
  page.on('request', (request) => {
    const cue = request.url().match(/\/voice\/(?:male\/)?([^/]+)\.wav$/)?.[1]
    if (pending.has(cue)) errors.push(request.url())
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
}

// The queue stops listing a line once it has a recording. Read the original
// captions so the same checks cover partially and fully recorded destinations.
export async function checkNarration(page, id, press) {
  const content = JSON.parse(readFileSync('src/' + id + '.json', 'utf8'))
  assert.equal(await page.textContent('#title'), content.name)
  const check = async ({ cue, text }) => {
    assert.equal(await page.textContent('#caption'), text)
    if (!pending.has(cue))
      await page.waitForFunction((file) => globalThis.played.at(-1) === file, cue + '.wav')
  }
  for (const fact of content.facts) {
    await press('facts')
    await check(fact)
    await press('dismiss')
  }
  await press('hunt')
  await check(content.challenge)
  await press('hunt')
  await page.waitForSelector('#hunt.won')
  await check(content.success)
}
