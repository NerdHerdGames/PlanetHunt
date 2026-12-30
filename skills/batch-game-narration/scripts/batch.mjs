// All paths are relative to the current game. No synthesis or billing calls.
import assert from 'node:assert/strict'
import {
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  constants,
} from 'node:fs'
import { parseArgs, isDeepStrictEqual } from 'node:util'
import { convert, inspect } from './audio.mjs'

const {
  values: opt,
  positionals: [action = 'plan', cue, ...args],
} = parseArgs({
  allowPositionals: true,
  options: {
    planet: { type: 'string' },
    male: { type: 'boolean' },
    voice: { type: 'string' },
    model: { type: 'string', default: 'eleven_v4' },
    limit: { type: 'string' },
  },
})
const json = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const emit = (data) => console.log(JSON.stringify(data))
const voice =
  opt.voice || (opt.male ? process.env.PLANETHUNT_MALE_VOICE_ID : 'DODLEQrClDo8wCz460ld')
const role = opt.male ? 'male' : 'female'
const rows = [],
  missing = [],
  seen = new Set()
const output = (key) => 'public/voice/' + (opt.male ? 'male/' : '') + key + '.wav'
for (const file of readdirSync('src')
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const source = 'src/' + file,
    content = json(source)
  if (!Array.isArray(content.facts)) continue
  const id = file.slice(0, -5)
  for (const [field, line] of [
    ...content.facts.map((f, i) => ['facts[' + i + ']', f]),
    ['challenge', content.challenge],
    ['success', content.success],
  ]) {
    const { cue: key, text } = line
    assert(
      /^[a-z0-9_-]+$/.test(key) && !seen.has(key) && typeof text === 'string' && text.trim(),
      'Invalid or duplicate cue ' + key,
    )
    seen.add(key)
    const base = 'public/voice/' + key + '.wav'
    const row = {
      planet: content.name,
      cue: key,
      text,
      source,
      field: field + '.text',
      output: base,
    }
    const hasDefault = existsSync(base)
    if (!hasDefault) missing.push(row)
    if (opt.planet && opt.planet !== id) continue
    if (cue && cue !== key) continue
    rows.push({ ...row, output: output(key), hasDefault })
  }
}
assert(rows.length, 'Unknown planet ID or cue')
const fresh = isDeepStrictEqual(missing, json('docs/voice-lines-to-generate.json'))
const dir = '.local/narration/' + role + '/'
const save = (p, data) => writeFileSync(p, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
function state(row) {
  const p = dir + row.cue
  if (existsSync(row.output)) return 'installed'
  if (opt.male && !row.hasDefault) return 'needs-female'
  if (!existsSync(p + '.claim.json')) return 'ready'
  const claim = json(p + '.claim.json')
  if (row.text !== claim.text || voice !== claim.voice || opt.model !== claim.model)
    return 'conflict'
  if (!existsSync(p + '.job.json')) return 'reconcile'
  return existsSync(p + '.wav') ? 'review' : existsSync(p + '.mp3') ? 'convert' : 'poll'
}

if (action === 'plan' || action === 'list') {
  const counts = {},
    work = []
  for (const row of rows) {
    const status = state(row)
    counts[status] = (counts[status] || 0) + 1
    if (!['installed', 'needs-female'].includes(status)) work.push({ ...row, status })
  }
  const ready = work.filter((r) => r.status === 'ready')
  const limit = Number(opt.limit ?? work.length)
  assert(Number.isSafeInteger(limit) && limit >= 0)
  // Historical cost from the five Mars takes. Round per cue.
  const estimate =
    opt.model === 'eleven_v4'
      ? ready.reduce((n, r) => n + Math.ceil([...r.text].length / 2), 0)
      : null
  emit({
    role,
    voice: voice || null,
    model: opt.model,
    queueCurrent: fresh,
    counts,
    readyCharacters: ready.reduce((n, r) => n + [...r.text].length, 0),
    approxReadyCredits: estimate,
    ...(action === 'list' ? { work: work.slice(0, limit) } : {}),
  })
} else if (action === 'verify') {
  emit(rows.map((r) => ({ cue: r.cue, ...inspect(readFileSync(r.output)) })))
} else {
  assert(cue && rows.length === 1, 'Specify exactly one cue')
  const row = rows[0],
    p = dir + cue,
    status = state(row)
  const valid = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id)
  assert(valid(voice) && valid(opt.model), 'Set the intended voice ID and model')
  const [flow, session, generation, credits] = args
  if (action === 'claim') {
    assert(fresh, 'Refresh the recording queue before new orders')
    assert.equal(status, 'ready', 'Existing work or missing default. Inspect list before ordering.')
    assert(valid(flow), 'Pass the flow ID')
    mkdirSync(dir, { recursive: true })
    save(p + '.claim.json', { ...row, voice, model: opt.model, flow })
    emit({
      flow_id: flow,
      voice_id: voice,
      model_id: opt.model,
      generations_count: 1,
      prompt: row.text,
    })
  } else if (action === 'track') {
    assert.equal(status, 'reconcile')
    assert([flow, session, generation].every(valid) && flow === json(p + '.claim.json').flow)
    if (credits !== undefined) assert(Number.isFinite(Number(credits)) && Number(credits) >= 0)
    const job = {
      flow_id: flow,
      session_id: session,
      generation_id: generation,
      credits: credits === undefined ? null : Number(credits),
    }
    save(p + '.job.json', job)
    emit(job)
  } else if (action === 'prepare') {
    assert(
      ['poll', 'convert', 'review'].includes(status),
      'Check list for unresolved or conflicting work',
    )
    const job = json(p + '.job.json')
    if (status === 'poll') {
      // Accept a single media record on stdin. Never persist the signed URL.
      const media = json(0)
      assert.equal(media.generation_id, job.generation_id)
      assert.equal(media.voice?.voice_id, voice)
      assert.equal(media.model_id, opt.model)
      assert.equal(media.prompt, row.text)
      const url = new URL(media.url)
      assert(
        url.protocol === 'https:' &&
          ['elevenlabsusercontent.com', 'storage.googleapis.com'].includes(url.hostname),
        'Expected ElevenLabs download host',
      )
      const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' })
      assert(
        response.ok && response.headers.get('content-type')?.startsWith('audio/'),
        'Refresh the download link from the recorded run',
      )
      const data = Buffer.from(await response.arrayBuffer())
      assert(data.length > 100)
      writeFileSync(p + '.mp3', data, { flag: 'wx' })
    }
    const metrics =
      status === 'review'
        ? inspect(readFileSync(p + '.wav'))
        : await convert(p + '.mp3', p + '.wav')
    emit({ file: p + '.wav', ...metrics })
  } else if (action === 'install') {
    assert.equal(status, 'review', 'Prepare and review this cue first')
    const audio = readFileSync(p + '.wav')
    const metrics = inspect(audio)
    mkdirSync('public/voice/' + (opt.male ? 'male/' : ''), { recursive: true })
    copyFileSync(p + '.wav', row.output, constants.COPYFILE_EXCL)
    assert(audio.equals(readFileSync(row.output)))
    emit({ installed: row.output, ...metrics })
  } else throw Error('Expected plan, list, verify, claim, track, prepare or install')
}
