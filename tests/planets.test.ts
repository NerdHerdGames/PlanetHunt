import { expect, it } from 'vitest'
import { Euler, Quaternion, Vector3 } from 'three'
import { existsSync } from 'node:fs'
import { planets, sunspots } from '../src/planets'
import { textureFile } from '../src/planet'
import { systems, mapLayout, systemIds } from '../src/sol'
import { mapLabels } from '../src/labels'
import queue from '../docs/voice-lines-to-generate.json'

it('guides to the nearest sunspot and accepts any of the three groups after a turn', () => {
  const { eye, discovery } = planets.sun
  const target = discovery()
  const light = new Vector3()
  expect(target(light, eye, false)).toBeUndefined()
  expect(target(light, eye, true)).toEqual(sunspots[0])
  expect(sunspots).toHaveLength(3)
  for (const site of sunspots) {
    expect(site.length()).toBeCloseTo(1)
    expect(target(light, site, false)).toEqual(site)
    expect(target(light, site, true)).toEqual(site)
  }
})

it('keeps the outer discoveries visible and requires a turn from the arrival pose', () => {
  for (const spec of [planets.jupiter, planets.saturn, planets.uranus, planets.neptune]) {
    const inverse = new Quaternion()
      .setFromEuler(
        new Euler(
          0,
          spec.yaw,
          (spec.tiltDirection * spec.content.axialTilt * Math.PI) / 180,
          'ZXY',
        ),
      )
      .invert()
    const eye = spec.eye.clone().applyQuaternion(inverse)
    const sun = new Vector3(-0.84, 0.43, 0.46).normalize().applyQuaternion(inverse)
    const target = spec.discovery()
    expect(target(sun, eye, false)).toBeUndefined()
    const guide = target(sun, eye, true)!
    expect(guide.dot(sun)).toBeGreaterThan(0.2)
    expect(guide.length()).toBeCloseTo(1)
    expect(target(sun, guide, false)).toBeDefined()
    expect(spec.rings.outer).toBeGreaterThan(spec.rings.inner)
  }
})

it('starts dwarf discoveries off target and guides to a reachable view', () => {
  for (const id of ['ceres', 'pluto', 'haumea', 'makemake', 'eris'] as const) {
    const spec = planets[id]
    const tilt = (spec.tiltDirection * spec.content.axialTilt * Math.PI) / 180
    const inverse = new Quaternion()
      .setFromEuler(
        new Euler(id === 'pluto' ? tilt : 0, spec.yaw, id === 'pluto' ? 0 : tilt, 'ZXY'),
      )
      .invert()
    const eye = spec.eye.clone().applyQuaternion(inverse)
    const sun = new Vector3(-0.84, 0.43, 0.46).normalize().applyQuaternion(inverse)
    const target = spec.discovery()
    expect(target(sun, eye, false), id).toBeUndefined()
    const guide = target(sun, eye, true)!
    expect(guide.length(), id).toBeCloseTo(1)
    expect(target(sun, guide, false), id).toBeDefined()
    if (id === 'pluto' || id === 'ceres') expect(guide.dot(sun)).toBeGreaterThan(0.3)
  }
})

for (const id of systemIds)
  it.each([
    [1280, 800],
    [800, 480],
    [600, 960],
    [420, 670],
    [360, 720],
  ])(id + ' keeps all destinations reachable through a full spin at %ix%i', (width, height) => {
    const { size, tilt, center, tall, sunRadius, sunRing } = mapLayout(width, height, id)
    const bodies = systems[id].bodies.filter((b) => b.destination)
    expect(bodies).toHaveLength(
      {
        sol: 14,
        proxima: 3,
        'trappist-1': 8,
        'kepler-90': 9,
        'kepler-186': 6,
        'kepler-452': 2,
        '55cancri': 6,
      }[id],
    )
    for (let angle = 0; angle < 360; angle++) {
      const markers = bodies.map(({ name, band, degrees, radius }) => {
        const a = ((degrees - angle) * Math.PI) / 180
        return {
          name,
          x: width / 2 + size * band * Math.cos(a) * (tall ? Math.sin(tilt) : 1),
          y: height * center + size * band * Math.sin(a) * (tall ? 1 : Math.sin(tilt)),
          radius:
            band === 0
              ? sunRing
              : Math.max(22, radius * size * Math.max(1, Math.sqrt(4 / size)) + 9),
        }
      })
      const labels = mapLabels(markers, width, height, height * center)
      const fits = labels.every(
        ({ x, y, w, h }, i) =>
          x >= w &&
          x + w <= width &&
          y >= h &&
          y + h <= height &&
          (Math.abs(x - width / 2) >= sunRadius + w ||
            Math.abs(y - height * center) >= sunRadius + h) &&
          labels.every(
            (other, j) =>
              i === j ||
              Math.abs(x - other.x) >= w + other.w ||
              Math.abs(y - other.y) >= h + other.h,
          ) &&
          markers.every(
            ({ x: cx, y: cy, radius }) =>
              Math.abs(x - cx) >= w + radius || Math.abs(y - cy) >= h + radius,
          ),
      )
      expect(fits, 'map angle ' + angle).toBe(true)
    }
  })

it('guides to a Venus crescent from either side and rejects full and dark views', () => {
  const target = planets.venus.discovery()
  const sun = new Vector3(-0.84, 0.43, 0.46).normalize()
  for (const eye of [sun, sun.clone().negate(), planets.venus.eye]) {
    expect(target(sun, eye, false)).toBeUndefined()
    const guide = target(sun, eye, true)!
    expect(guide.length()).toBeCloseTo(1)
    expect(guide.dot(sun)).toBeCloseTo(-0.5)
    expect(target(sun, guide, false)).toBeDefined()
  }
})

it('provides map, textures and unique local cues for every destination', () => {
  const used = new Set<string>()
  const bodies = Object.values(systems).flatMap((s) => s.bodies)
  expect(bodies.map((b) => b.destination).sort()).toEqual(Object.keys(planets).sort())
  expect(existsSync('public/textures/milky-way.webp')).toBe(true)
  for (const [id, spec] of Object.entries(planets)) {
    const { content, icons, maps } = spec
    const body = bodies.find((b) => b.destination === id)!
    expect(content.name.startsWith(body.name)).toBe(true)
    if (body.kind !== 'star')
      expect(existsSync('public/textures/' + id + '_preview.webp')).toBe(true)
    expect(content.facts).toHaveLength(3)
    expect(icons).toHaveLength(content.facts.length)
    expect(content.source).toMatch(/^https:/)
    for (const file of Object.values(maps)) {
      for (const low of [true, false]) {
        const path = 'public/textures/' + textureFile(file, low)
        expect(existsSync(path), path).toBe(true)
      }
    }
    for (const { cue, text } of [...content.facts, content.challenge, content.success]) {
      expect(used.has(cue), cue).toBe(false)
      used.add(cue)
      expect(text.trim()).not.toBe('')
      const pending = queue.some((line: { cue: string }) => line.cue === cue)
      if (id === 'earth' || id === 'mars') expect(pending).toBe(false)
      expect(existsSync('public/voice/' + cue + '.wav'), cue).toBe(!pending)
    }
  }
})

it('guides toward the north cap and accepts a broad view after turning', () => {
  const target = planets.mars.discovery()
  const north = new Vector3(0, 1, 0)
  const sun = new Vector3(-1, 0, 0)
  expect(target(sun, planets.mars.eye, false)).toBeUndefined()
  expect(target(sun, north.clone().negate(), false)).toBeUndefined()
  expect(target(sun, new Vector3(0.6, 0.8, 0), false)).toEqual(north)
  expect(target(sun, planets.mars.eye, true)).toEqual(north)
})
it('keeps a ray system reachable throughout Mercury’s spin', () => {
  const target = planets.mercury.discovery()
  for (let i = 0; i < 360; i++) {
    const a = (i * Math.PI) / 180
    const sun = new Vector3(Math.sin(a), 0.43, Math.cos(a)).normalize()
    const site = target(sun, planets.mercury.eye, true)!
    expect(site.dot(sun)).toBeGreaterThan(0.14)
    expect(target(sun, site, false)).toBeDefined()
  }
})
