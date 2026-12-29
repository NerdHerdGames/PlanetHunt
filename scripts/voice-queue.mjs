import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { argv } from 'node:process'
import { log } from 'node:console'
import assert from 'node:assert/strict'

const queue = []
for (const file of readdirSync('src')
  .filter((name) => name.endsWith('.json'))
  .sort()) {
  const source = 'src/' + file
  const planet = JSON.parse(readFileSync(source, 'utf8'))
  if (!Array.isArray(planet.facts)) continue
  function add(field, { cue, text }) {
    const output = 'public/voice/' + cue + '.wav'
    if (!existsSync(output))
      queue.push({ planet: planet.name, cue, text, source, field: field + '.text', output })
  }
  planet.facts.forEach((fact, i) => add('facts[' + i + ']', fact))
  add('challenge', planet.challenge)
  add('success', planet.success)
}
const path = 'docs/voice-lines-to-generate.json'
if (argv.includes('--check')) {
  assert.deepEqual(
    JSON.parse(readFileSync(path, 'utf8')),
    queue,
    'Refresh missing lines with npm run voice:queue',
  )
} else {
  writeFileSync(path, JSON.stringify(queue, null, 2) + '\n')
}
log(queue.length + ' pending voice lines in ' + path)
