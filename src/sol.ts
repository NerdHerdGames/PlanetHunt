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

function planetarySystem(
  name: string,
  distance: number,
  first: PlanetId,
  color: string,
  planets: MapBody[],
) {
  const star = body(name, 0, 0, planets.length === 1 ? 15 : 9, color, 'star')
  return { name, distance, first, star, bodies: [star, ...planets] }
}

const redDwarf = body('Proxima', 0, 0, 15, '#ff5434', 'star')
export const systems = {
  sol: { name: 'Sol System', distance: 0, star: sun, bodies: sol, first: 'earth' },
  proxima: {
    name: 'Proxima Centauri',
    distance: 4.2,
    star: redDwarf,
    bodies: [
      redDwarf,
      body('Proxima d', 61, 145, 5.2, '#ffba64'),
      body('Proxima b', 102, 334, 7, '#69dded'),
    ],
    first: 'proximab',
  },
  'trappist-1': planetarySystem('TRAPPIST-1', 40, 'trappist-1e', '#ff4733', [
    body('TRAPPIST-1 b', 50, 205, 3.74, '#a85738'),
    body('TRAPPIST-1 c', 62, 337, 3.73, '#9b7a6a'),
    body('TRAPPIST-1 d', 74, 109, 3.56, '#b2664f'),
    body('TRAPPIST-1 e', 86, 256, 3.64, '#348e9e'),
    body('TRAPPIST-1 f', 96, 34, 3.71, '#44899e'),
    body('TRAPPIST-1 g', 105, 155, 3.75, '#8297cc'),
    body('TRAPPIST-1 h', 115, 298, 3.54, '#93c4d8'),
  ]),
  'kepler-90': planetarySystem('Kepler-90', 2540, 'kepler-90i', '#fff1ae', [
    body('Kepler-90 b', 48, 196, 3.84, '#8f444c'),
    body('Kepler-90 c', 58, 337, 3.78, '#bb7657'),
    body('Kepler-90 i', 68, 105, 3.84, '#826459'),
    body('Kepler-90 d', 78, 247, 4.43, '#f58064'),
    body('Kepler-90 e', 88, 23, 4.36, '#a797dc'),
    body('Kepler-90 f', 97, 155, 4.43, '#48a8c8'),
    body('Kepler-90 g', 106, 300, 5.65, '#c38e6e'),
    body('Kepler-90 h', 115, 68, 6.1, '#557ac3'),
  ]),
  'kepler-186': planetarySystem('Kepler-186', 580, 'kepler-186f', '#ff7042', [
    body('Kepler-186 b', 51, 200, 3.72, '#b34431'),
    body('Kepler-186 c', 65, 338, 3.81, '#8f6572'),
    body('Kepler-186 d', 79, 110, 3.88, '#627c8c'),
    body('Kepler-186 e', 93, 263, 3.82, '#a54c44'),
    body('Kepler-186 f', 115, 36, 3.77, '#3c6a86'),
  ]),
  'kepler-452': planetarySystem('Kepler-452', 1400, 'kepler-452b', '#ffd678', [
    body('Kepler-452 b', 90, 336, 3.98, '#4db0ab'),
  ]),
  '55cancri': planetarySystem('55 Cancri', 41, '55cancrie', '#ffab63', [
    body('55 Cancri e', 51, 204, 4.08, '#71332a'),
    body('55 Cancri b', 66, 330, 6.1, '#e17d59'),
    body('55 Cancri c', 82, 98, 5.46, '#9370ab'),
    body('55 Cancri f', 98, 260, 5.25, '#60b8b3'),
    body('55 Cancri d', 114, 25, 6.1, '#8077b7'),
  ]),
} as const
export type SystemId = keyof typeof systems
export const systemIds = Object.keys(systems) as SystemId[]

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
