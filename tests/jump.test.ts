import { expect, it } from 'vitest'
import { jumpDuration, jumpFrame } from '../src/jump'
import { planets } from '../src/planets'
import { Vector3 } from 'three'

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
