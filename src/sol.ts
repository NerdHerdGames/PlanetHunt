import { isPlanet, type PlanetId } from './planets'
// Display units and illustrative phases only. The map is not an ephemeris.
export type MapBody = {
  id: string
  name: string
  kind: 'planet' | 'dwarf' | 'star'
  band: number
  degrees: number
  radius: number
  color: string
  destination?: PlanetId
}
function body(
  name: string,
  band: number,
  degrees: number,
  radius: number,
  color: string,
  kind: MapBody['kind'] = 'planet',
): MapBody {
  const id = name.toLowerCase().replaceAll(' ', '')
  return {
    id,
    name,
    kind,
    band,
    degrees,
    radius,
    color,
    destination: isPlanet(id) ? id : undefined,
  }
}

const sun = body('Sun', 0, 0, 7.25, '#ffbc48', 'star')
export const sol = [
  sun,
  body('Mercury', 27, 50, 2.1, '#d2bcb0'),
  body('Venus', 34, 274, 2.6, '#ffc57d'),
  body('Earth', 41, 165, 3.9, '#348eff'),
  body('Mars', 48, 339, 2.85, '#ef7952'),
  body('Ceres', 55, 105, 1.73, '#b2a8a2', 'dwarf'),
  body('Jupiter', 64, 220, 6.25, '#f5c9a1'),
  body('Saturn', 73, 26, 4.95, '#ffe1a1'),
  body('Uranus', 82, 141, 3.48, '#83ecf7'),
  body('Neptune', 94, 302, 3.57, '#537efa'),
  body('Pluto', 99, 179, 1.92, '#e1b797', 'dwarf'),
  body('Haumea', 104, 66, 1.76, '#d3dde6', 'dwarf'),
  body('Makemake', 110, 264, 1.73, '#d09066', 'dwarf'),
  body('Eris', 116, 102, 1.78, '#e0eaff', 'dwarf'),
]

const redDwarf = body('Proxima', 0, 0, 15, '#ff5434', 'star')
export const systems = {
  sol: { name: 'Sol System', star: sun, bodies: sol, first: 'earth' },
  proxima: {
    name: 'Proxima Centauri',
    star: redDwarf,
    bodies: [
      redDwarf,
      body('Proxima d', 61, 145, 5.2, '#ffba64'),
      body('Proxima b', 102, 334, 7, '#69dded'),
    ],
    first: 'proximab',
  },
} as const
export type SystemId = keyof typeof systems

export function mapLayout(width: number, height: number, id: SystemId = 'sol') {
  const portrait = width / height <= 0.9
  // Fit the outermost destination at every rotation, with room for its label.
  const horizontal = Math.max(1, Math.min((width - (width < 500 ? 68 : 96)) / 232, height * 0.009))
  const vertical = portrait
    ? height * 0.31
    : height * 0.5 - (height <= 540 ? 95 : Math.max(120, height * 0.16))
  // On tall screens incline the orbital plane across the width instead.
  const tall = vertical > horizontal * 116
  const size = tall ? vertical / 116 : horizontal
  const tilt = Math.asin(
    Math.min(0.9999, Math.max(0.1, (tall ? horizontal : vertical / 116) / size)),
  )
  // Leave room for Mercury's touch ring along the short axis of its orbit.
  const { star, bodies } = systems[id]
  const nearest =
    Math.min(...bodies.filter((body) => body.kind !== 'star').map((body) => body.band)) *
    size *
    Math.sin(tilt)
  const sunRadius = Math.max(10, Math.min(star.radius * size, nearest - 27))
  return { size, tilt, tall, sunRadius, sunRing: sunRadius + 5, center: portrait ? 0.56 : 0.523 }
}
export type View =
  | 'orbit'
  | 'loading'
  | 'outbound'
  | 'system'
  | 'inbound'
  | 'flight'
  | 'galaxy'
  | 'core'
  | 'pullback'
  | 'return'
  | 'jump'

// Reuse the same choreography in reverse, with a shorter journey home.
export function navigationFrame(progress: number, reduced: boolean) {
  const ease = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (progress - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  return {
    departure: reduced ? 0 : ease(0, 0.31),
    skyTurn: reduced ? 0 : ease(0.075, 0.82),
    reveal: reduced ? Number(progress >= 0.5) : ease(0.49, 0.91),
    lines: reduced ? 1 : ease(0.77, 0.99),
    cover: reduced ? ease(0, 0.5) - ease(0.5, 1) : 0,
  }
}
