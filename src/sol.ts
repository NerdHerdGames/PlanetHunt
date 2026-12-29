import { isPlanet, type PlanetId } from './planets'
// Display units and illustrative phases only. The map is not an ephemeris.
export type MapBody = {
  id: string
  name: string
  kind: 'planet' | 'dwarf'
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
  const id = name.toLowerCase()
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

export const sol = [
  body('Mercury', 13, 50, 2.1, '#d2bcb0'),
  body('Venus', 19, 237, 2.25, '#ffc57d'),
  body('Earth', 29, 143, 3.9, '#348eff'),
  body('Mars', 39, 318, 2.85, '#ef7952'),
  body('Ceres', 47, 78, 1.03, '#b2a8a2', 'dwarf'),
  body('Jupiter', 56, 221, 6.25, '#f5c9a1'),
  body('Saturn', 69, 21, 4.95, '#ffe1a1'),
  body('Uranus', 82, 150, 3.48, '#83ecf7'),
  body('Neptune', 95, 314, 3.57, '#537efa'),
  body('Pluto', 101, 193, 1.22, '#e1b797', 'dwarf'),
  body('Haumea', 106, 55, 1.06, '#d3dde6', 'dwarf'),
  body('Makemake', 110, 242, 1.03, '#d09066', 'dwarf'),
  body('Eris', 116, 114, 1.08, '#e0eaff', 'dwarf'),
]

export function mapLayout(width: number, height: number) {
  const portrait = width / height <= 0.9
  const size = Math.min(Math.max(width / 218, Math.min(width / 114, 3.8)), height * 0.011)
  const halfHeight = height / size / 2
  // A steeper angle on tall screens preserves the space between the inner orbits.
  const tilt = Math.asin(Math.min(0.93, Math.max(Math.min(0.56, 2.65 / size), halfHeight * 0.0067)))
  return { size, tilt, center: portrait ? 0.546 : 0.538 }
}
export type View = 'orbit' | 'loading' | 'outbound' | 'system' | 'inbound' | 'flight'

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
