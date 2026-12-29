import { expect, it } from 'vitest'
import { jumpDuration, jumpFrame } from '../src/jump'
import { planets } from '../src/planets'
import { Vector3 } from 'three'

it('returns from the map to the parked orbit before launching into the tunnel', () => {
  const frame = (seconds: number) =>
    jumpFrame((seconds / 7) * jumpDuration, false, false, false, 'parked')
  expect(frame(0)).toMatchObject({ map: 1, recover: 0, cover: 0 })
  expect(frame(0.9)).toMatchObject({ map: 0, recover: 1, cover: 0 })
  expect(frame(0.9).launch).toBeCloseTo(0)
  expect(frame(1.6).launch).toBeGreaterThan(0)
  expect(frame(1.6).cover).toBe(0)
  expect(frame(2.2).cover).toBeGreaterThan(0)
  expect(frame(2.2).swap).toBe(false)
  expect(frame(2.85)).toMatchObject({ launch: 1, cover: 1, swap: false })
  expect(frame(3)).toMatchObject({ swap: true, cover: 1 })
  expect(jumpFrame(jumpDuration, true, false, false, 'parked').arrived).toBe(true)
})

it('launches directly from orbit and bypasses the departure for Skip or reduced motion', () => {
  expect(jumpFrame(0, false, false, false, 'orbit')).toMatchObject({
    map: 0,
    recover: 1,
    launch: 0,
    cover: 0,
  })
  expect(jumpFrame(jumpDuration / 10, false, false, false, 'orbit').launch).toBeGreaterThan(0)
  expect(jumpFrame(100, false, false, true, 'parked')).toMatchObject({ swap: true, cover: 1 })
  expect(jumpFrame(260, false, true, false, 'parked')).toEqual(jumpFrame(260, false, true, false))
})

it.each([false, true])(
  'hides a late system swap even with repeated skips (reduced %s)',
  (reduced) => {
    expect(jumpFrame(0, false, reduced, false)).toMatchObject({
      swap: false,
      cover: 0,
      arrived: false,
    })
    const blocked = jumpFrame(10000, false, reduced, false)
    expect(blocked).toMatchObject({ hold: true, cover: 1, arrived: false, swap: true })
    expect(jumpFrame(blocked.limit, true, reduced, false).cover).toBe(1)
    expect(jumpFrame(0, false, reduced, true)).toMatchObject({
      swap: true,
      cover: 1,
      arrived: false,
    })
    for (const [ms, skip] of [
      [jumpDuration, false],
      [0, true],
    ] as const) {
      expect(jumpFrame(ms, true, reduced, skip)).toMatchObject({
        cover: 0,
        arrived: true,
        zoom: 1,
        lines: 1,
      })
    }
  },
)

it('all Proxima discoveries require a turn and accept their guides', () => {
  const light = new Vector3(-0.84, 0.43, 0.46).normalize()
  for (const body of [planets.proxima, planets.proximab, planets.proximad]) {
    const target = body.discovery()
    expect(target(light, body.eye, false)).toBeUndefined()
    const guide = target(light, body.eye, true)!
    expect(target(light, guide, false)).toBeDefined()
  }
})
