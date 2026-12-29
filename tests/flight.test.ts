import { expect, it } from 'vitest'
import { Vector3 } from 'three'
import { flightFrame, makeRoute, duration, recoverEnd, releaseAt, holdAt } from '../src/flight'
import { systems, systemIds } from '../src/sol'

it.each(systemIds)('approaches every local destination in %s, avoiding the star en route', (id) => {
  const points = systems[id].bodies
    .filter((body) => body.destination)
    .map(({ band, degrees }) => {
      const a = (degrees * Math.PI) / 180
      return new Vector3(band * Math.cos(a), 0, band * Math.sin(a))
    })
  let routes = 0
  for (const a of points)
    for (const b of points) {
      if (a === b) continue
      const route = makeRoute(a, b)
      let last = Infinity
      for (let i = 0; i <= 20; i++) {
        const remaining = route.advance(i / 20)
        expect(remaining).toBeLessThan(last)
        expect(route.project(b, new Vector3()).z).toBeCloseTo(-remaining)
        const solarDistance = route.project(new Vector3(), new Vector3()).length()
        if (a.length() && b.length()) expect(solarDistance).toBeGreaterThan(4)
        if (!b.length()) expect(solarDistance).toBeCloseTo(remaining)
        last = remaining
      }
      routes++
    }
  expect(routes).toBe(points.length * (points.length - 1))
})

it('starts at the saved view, hides the departure before loading and ends at full orbit size', () => {
  expect(flightFrame(recoverEnd).launch).toBe(0)
  expect(flightFrame(releaseAt).launch).toBe(1)
  expect(flightFrame(holdAt).size).toBeLessThan(0.03)
  expect(flightFrame(holdAt).detail).toBe(0)
  expect(flightFrame(duration)).toMatchObject({
    size: 1,
    detail: 1,
    approach: 1,
    turn: 0,
    cruise: 0,
    context: 0,
  })
  for (let ms = holdAt; ms < duration; ms += 10) {
    expect(flightFrame(ms + 10).size).toBeGreaterThanOrEqual(flightFrame(ms).size)
  }
})

it('puts the same temporary flyby in front, then to one side and behind on either heading', () => {
  const a = new Vector3(-30, 0, 0),
    b = new Vector3(30, 0, 0)
  // Temporary third body on the line of sight. Compare depths at equal
  // projected centers, then watch the curved route separate them.
  const third = new Vector3(0, 0, 0)
  for (const [start, end] of [
    [a, b],
    [b, a],
  ]) {
    const route = makeRoute(start, end)
    const p = route.project(third, new Vector3()),
      q = route.project(end, new Vector3())
    expect(p.x).toBeCloseTo(q.x)
    expect(p.y).toBeCloseTo(q.y)
    expect(p.z).toBeGreaterThan(q.z)
    expect(p.z).toBeLessThan(0)
    route.advance(0.3)
    route.project(third, p)
    expect(Math.abs(p.x / p.z)).toBeGreaterThan(0.15)
    route.project(end, q)
    expect(q.x).toBeCloseTo(0)
    expect(q.y).toBeCloseTo(0)
    route.advance(0.8)
    expect(route.project(third, p).z).toBeGreaterThan(0)
  }
})
