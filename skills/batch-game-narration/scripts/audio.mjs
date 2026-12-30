// Run from the game root. The game supplies playwright-core and Chrome.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function inspect(wav) {
  assert(
    wav.length > 44 &&
      wav.toString('ascii', 0, 4) === 'RIFF' &&
      wav.toString('ascii', 8, 12) === 'WAVE' &&
      wav.readUInt32LE(4) === wav.length - 8,
    'Invalid or truncated RIFF/WAVE',
  )
  let format, data
  for (let i = 12; i + 8 <= wav.length;) {
    const id = wav.toString('ascii', i, i + 4)
    const len = wav.readUInt32LE(i + 4)
    i += 8
    assert(i + len <= wav.length, 'Truncated chunk')
    if (id === 'fmt ') format = wav.subarray(i, i + len)
    if (id === 'data') data = wav.subarray(i, i + len)
    i += len + (len % 2)
  }
  assert.equal(
    format?.subarray(0, 16).toString('hex'),
    '01000100c05d000080bb000002001000',
    'Expected 24 kHz mono PCM16',
  )
  assert(data?.length >= 4800 && data.length % 2 === 0, 'Missing or short PCM')
  let peak = 0,
    sum = 0
  for (let i = 0; i < data.length; i += 2) {
    const x = data.readInt16LE(i)
    peak = Math.max(peak, Math.abs(x))
    sum += x * x
  }
  assert(peak > 0 && peak < 32767, 'Silence or full-scale samples. Review before import.')
  return {
    seconds: data.length / 48000,
    peak,
    rmsDb: Number((10 * Math.log10(sum / (data.length / 2) / 32768 ** 2)).toFixed(2)),
  }
}

export async function convert(input, output) {
  const { chromium } = createRequire(resolve('package.json'))('playwright-core')
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--mute-audio'],
  })
  try {
    const page = await browser.newPage()
    const samples = await page.evaluate(async (encoded) => {
      const bytes = Uint8Array.from(atob(encoded), (x) => x.charCodeAt(0))
      const clip = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(bytes.buffer)
      if (clip.numberOfChannels > 2) throw Error('Unexpected channel count')
      const a = clip.getChannelData(0),
        b = clip.numberOfChannels === 2 ? clip.getChannelData(1) : a
      return Array.from(a, (x, i) =>
        Math.max(-32768, Math.min(32767, Math.round((x + b[i]) * 16384))),
      )
    }, readFileSync(input).toString('base64'))
    const wav = Buffer.alloc(44 + 2 * samples.length)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.write('01000100c05d000080bb000002001000', 20, 'hex')
    wav.write('data', 36)
    wav.writeUInt32LE(wav.length - 44, 40)
    samples.forEach((x, i) => wav.writeInt16LE(x, 44 + i * 2))
    const metrics = inspect(wav)
    writeFileSync(output, wav, { flag: 'wx' })
    return metrics
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [input, output] = process.argv.slice(2)
  console.log(JSON.stringify(output ? await convert(input, output) : inspect(readFileSync(input))))
}
