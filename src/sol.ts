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
  body('Mercury', 24, 50, 2.1, '#d2bcb0'),
  body('Venus', 31, 233, 2.6, '#ffc57d'),
  body('Earth', 38, 143, 3.9, '#348eff'),
  body('Mars', 45, 318, 2.85, '#ef7952'),
  body('Ceres', 51, 78, 1.03, '#b2a8a2', 'dwarf'),
  body('Jupiter', 59, 188, 6.25, '#f5c9a1'),
  body('Saturn', 70, 7, 4.95, '#ffe1a1'),
  body('Uranus', 82, 98, 3.48, '#83ecf7'),
  body('Neptune', 95, 278, 3.57, '#537efa'),
  body('Pluto', 101, 193, 1.22, '#e1b797', 'dwarf'),
  body('Haumea', 106, 55, 1.06, '#d3dde6', 'dwarf'),
  body('Makemake', 110, 242, 1.03, '#d09066', 'dwarf'),
  body('Eris', 116, 114, 1.08, '#e0eaff', 'dwarf'),
]

export function mapLayout(width: number, height: number) {
  const portrait = width / height <= 0.9
  // Fit the outermost destination at every rotation, with room for its label.
  const size = Math.max(1, Math.min((width - (width < 420 ? 68 : 96)) / 190, height * 0.009))
  const vertical = portrait
    ? height * 0.29
    : height * 0.5 - (height <= 540 ? 103 : Math.max(120, height * 0.16))
  const tilt = Math.asin(Math.min(0.96, Math.max(0.1, vertical / (95 * size))))
  return { size, tilt, center: portrait ? 0.56 : 0.523 }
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
