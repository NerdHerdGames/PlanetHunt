import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import { argv, exit } from 'node:process'
import { log } from 'node:console'
import assert from 'node:assert/strict'

const planet = argv[2] ?? 'mars'
assert.match(planet, /^[a-z0-9-]+$/)
const cues = (id) => {
  const { facts, challenge, success } = JSON.parse(readFileSync('src/' + id + '.json', 'utf8'))
  return [...facts, challenge, success].map((line) => line.cue)
}

// Read PCM chunks, including exports that carry extra metadata.
function audio(cue) {
  const wav = readFileSync('public/voice/' + cue + '.wav')
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE', cue)
  let samples, format
  for (let i = 12; i + 8 <= wav.length;) {
    const label = wav.toString('ascii', i, i + 4)
    const length = wav.readUInt32LE(i + 4)
    const start = i + 8
    assert.ok(start + length <= wav.length, cue + ' is truncated')
    if (label === 'fmt ') format = wav.subarray(start, start + 16)
    if (label === 'data') samples = wav.subarray(start, start + length)
    i = start + length + (length % 2)
  }
  assert.ok(samples?.length && format?.length === 16, cue)
  assert.deepEqual(
    [
      format.readUInt16LE(),
      format.readUInt16LE(2),
      format.readUInt32LE(4),
      format.readUInt16LE(14),
    ],
    [1, 1, 24000, 16],
    cue + ' must be mono 24 kHz PCM16',
  )
  return { samples, format }
}

const earth = cues('earth')
const other = cues(planet)
const pending = JSON.parse(readFileSync('docs/voice-lines-to-generate.json', 'utf8'))
if (pending.some(({ cue }) => other.includes(cue))) {
  log(
    'Comparison deferred until all recordings are available. See docs/voice-lines-to-generate.json.',
  )
  exit(0)
}
assert.equal(other.length, earth.length)
const clips = earth.flatMap((cue, i) => [audio(cue), audio(other[i])])
const gap = Buffer.alloc(48000 * 0.3)
const pcm = Buffer.concat(clips.flatMap(({ samples }) => [samples, gap]))
const header = Buffer.alloc(44)
header.write('RIFF')
header.writeUInt32LE(pcm.length + 36, 4)
header.write('WAVEfmt ', 8)
header.writeUInt32LE(16, 16)
clips[0].format.copy(header, 20)
header.write('data', 36)
header.writeUInt32LE(pcm.length, 40)
mkdirSync('.local', { recursive: true })
const output = '.local/compare-earth-' + planet + '.wav'
writeFileSync(output, Buffer.concat([header, pcm]))
log('Earth plays first in each pair. Saved ' + output)
