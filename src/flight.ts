import { MathUtils, Vector3 } from 'three'
import type { PlanetId } from './planets'

// Planet-to-planet playback rate. 0.5 = 10 seconds, 1 = 5 seconds, 2 = 2.5 seconds.
export const flightSpeed = 0.5

// Cue times stay on the original five-second timeline at every speed.
export const recoverEnd = 550
export const releaseAt = 1380
export const holdAt = 2680
export const duration = 5000
const ease = MathUtils.smoothstep

// The departure eye and zoom stay on the orbit rig throughout the trip.
// This timeline drives a separate camera, using milliseconds of flight time.
export function flightFrame(ms: number) {
  const launch = ease(ms, recoverEnd, releaseAt)
  const cruise = ease(ms, 780, 1870) * (1 - ease(ms, 2790, 4350))
  const settle = ease(ms, 2980, duration)
  return {
    launch,
    cruise,
    path: ease(ms, 1050, 3890),
    approach: ease(ms, 2300, duration),
    detail: ease(ms, holdAt, 3030),
    // Screen diameter relative to the final orbit. The long ease out
    // makes the final metres feel like braking rather than a zoom cut.
    size: 0.018 + 0.982 * ease(ms, 2510, duration) ** 1.85,
    turn: 1 - settle,
    context: ease(ms, 950, 1490) * (1 - ease(ms, 3110, 3820)),
    target: ease(ms, 1950, 2500),
  }
}

export function makeRoute(from: Vector3, to: Vector3) {
  const heading = to.clone().sub(from)
  const hand = heading.x >= 0 ? 1 : -1
  const across = new Vector3(-heading.z, 0, heading.x).normalize()
  // Bow away from the Sun, even on a nearly diametric crossing.
  const side = Math.sign(from.dot(across)) || hand
  const bend = across.clone().multiplyScalar(side * 0.115)
  bend.y = -0.042
  bend.multiplyScalar(heading.length())
  const eye = new Vector3(),
    forward = new Vector3(),
    right = new Vector3(),
    up = new Vector3()
  const delta = new Vector3()
  function advance(t: number) {
    eye.lerpVectors(from, to, t).addScaledVector(bend, 4 * t * (1 - t))
    forward.copy(to).sub(eye)
    const remaining = forward.length()
    if (t === 1) forward.copy(heading).addScaledVector(bend, -4)
    forward.normalize()
    right.set(-forward.z, 0, forward.x).normalize()
    up.crossVectors(right, forward)
    return remaining
  }
  // Route space -> camera space, with the destination on the optical axis.
  function project(point: Vector3, out: Vector3) {
    delta.subVectors(point, eye)
    return out.set(delta.dot(right), delta.dot(up), -delta.dot(forward))
  }
  advance(0)
  return { advance, project, hand }
}

export type Route = ReturnType<typeof makeRoute>
export type Flight = {
  from: PlanetId
  to: PlanetId
  route: Route
  skip: boolean
  loading: boolean
}
