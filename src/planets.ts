import {
  Earth,
  Waves,
  SunMoon,
  Ruler,
  Mountain,
  Moon,
  Orbit,
  CircleDot,
  Cloud,
  ThermometerSun,
  RotateCcw,
  Wind,
  Stars,
  Clock,
  Snowflake,
  Palette,
  Sun,
  type IconNode,
} from 'lucide'
import { Vector3, type Texture } from 'three'
import earth from './earth.json'
import mars from './mars.json'
import mercury from './mercury.json'
import venus from './venus.json'
import jupiter from './jupiter.json'
import saturn from './saturn.json'
import uranus from './uranus.json'
import neptune from './neptune.json'
import ceres from './ceres.json'
import pluto from './pluto.json'
import haumea from './haumea.json'
import makemake from './makemake.json'
import eris from './eris.json'
import sun from './sun.json'
import proxima from './proxima.json'
import proximab from './proximab.json'
import proximad from './proximad.json'
import trappist1 from './trappist-1.json'
import trappist1b from './trappist-1b.json'
import trappist1c from './trappist-1c.json'
import trappist1d from './trappist-1d.json'
import trappist1e from './trappist-1e.json'
import trappist1f from './trappist-1f.json'
import trappist1g from './trappist-1g.json'
import trappist1h from './trappist-1h.json'
import kepler90 from './kepler-90.json'
import kepler90b from './kepler-90b.json'
import kepler90c from './kepler-90c.json'
import kepler90i from './kepler-90i.json'
import kepler90d from './kepler-90d.json'
import kepler90e from './kepler-90e.json'
import kepler90f from './kepler-90f.json'
import kepler90g from './kepler-90g.json'
import kepler90h from './kepler-90h.json'
import kepler186 from './kepler-186.json'
import kepler186b from './kepler-186b.json'
import kepler186c from './kepler-186c.json'
import kepler186d from './kepler-186d.json'
import kepler186e from './kepler-186e.json'
import kepler186f from './kepler-186f.json'
import kepler452 from './kepler-452.json'
import kepler452b from './kepler-452b.json'
import cancri55 from './55cancri.json'
import cancri55e from './55cancrie.json'
import cancri55b from './55cancrib.json'
import cancri55c from './55cancric.json'
import cancri55f from './55cancrif.json'
import cancri55d from './55cancrid.json'
import solarSurface from './solar-surface.frag.glsl?raw'
import dwarf from './dwarf.frag.glsl?raw'
import giant from './giant.frag.glsl?raw'
import cloudDeck from './venus.frag.glsl?raw'
import { citySamples, findLights } from './logic'
import terrestrial from './planet.frag.glsl?raw'
import rocky from './rocky.frag.glsl?raw'

type Cue = { cue: string; text: string }
type Surface = {
  dayMap?: string
  terrain?: string
  nightMap?: string
  clouds?: string
  ocean?: string
  ringMap?: string
}
type Target = (sun: Vector3, eye: Vector3, guide: boolean) => Vector3 | undefined
type Planet = {
  content: {
    name: string
    arrival: string
    axialTilt: number
    source: string
    facts: Cue[]
    challenge: Cue
    success: Cue
  }
  icons: IconNode[]
  hunt: string
  shader: string
  atmosphere: 'blue' | 'dusty' | 'airless' | 'golden' | 'corona'
  maps: Surface
  rings?: { inner: number; outer: number }
  // Relative globe size at arrival. Reserve room for prominent rings.
  framing?: number
  storm?: Vector3
  shape?: [number, number, number]
  illustrated?: boolean
  stellar?: 'red' | 'ultracool' | 'white' | 'gold' | 'amber'
  surface?: 'wet' | 'rock' | 'frost' | 'lava' | 'gas'
  tiltDirection: 1 | -1
  tiltAxis?: 'x' | 'z'
  yaw: number
  eye: Vector3
  spin: number
  discovery: (maps: Record<string, Texture>) => Target
}

export function fixedSite(site: Vector3, threshold: number): Target {
  return (_, eye, guide) => (guide || site.dot(eye) >= threshold ? site : undefined)
}

// Centers in north-up 2:1 maps. Keep the shader accent and hunt in sync.
function mapSite(x: number, y: number, width = 512) {
  const a = (x * 2 * Math.PI) / width,
    b = (y * 2 * Math.PI) / width
  return new Vector3(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b))
}
const redSpot = mapSite(189, 157)
const darkSpot = mapSite(280, 152)

function dwarfSurface(id: string) {
  return {
    shader: dwarf,
    atmosphere: 'airless' as const,
    maps: { dayMap: id + '.jpg', terrain: id + '_normal.webp' },
  }
}

function phaseView(fraction: number, tolerance: number): Target {
  const aim = 2 * fraction - 1
  return (sun, eye, guide) => {
    const phase = sun.dot(eye)
    if (!guide) return Math.abs(phase - aim) < tolerance ? eye : undefined
    if (aim === 1) return sun
    const tangent = eye.clone().addScaledVector(sun, -phase)
    if (tangent.lengthSq() < 1e-6) tangent.crossVectors(sun, new Vector3(0, 1, 0))
    return tangent.setLength(Math.sqrt(1 - aim * aim)).addScaledVector(sun, aim)
  }
}

// A ring's apparent width depends on the viewing latitude in planet space.
function ringView(round: boolean): Target {
  return (sun, eye, guide) => {
    if (!guide) {
      const latitude = Math.abs(eye.y)
      return (round ? latitude > 0.85 : latitude < 0.15) ? eye : undefined
    }
    if (round) return new Vector3(0, Math.sign(sun.y) || 1, 0)
    const side = new Vector3(sun.x, 0, sun.z).normalize()
    side.y = 0.055
    return side.normalize()
  }
}

// Illustrative active regions, fixed to the same rotating surface in both views.
export const sunspots = [
  new Vector3(-0.58, 0.21, 0.79).normalize(),
  new Vector3(0.81, -0.32, 0.49).normalize(),
  new Vector3(0.12, 0.3, -0.95).normalize(),
]

function findRegion(): Target {
  return (_light, eye, guide) => {
    const closest = sunspots.reduce((best, site) => (site.dot(eye) > best.dot(eye) ? site : best))
    return guide || closest.dot(eye) > 0.93 ? closest : undefined
  }
}
function hostStar(content: Planet['content'], stellar: NonNullable<Planet['stellar']>): Planet {
  const red = stellar === 'red' || stellar === 'ultracool'
  return {
    content,
    stellar,
    icons: [Sun, Orbit, Stars],
    hunt: red ? 'Find sparks' : 'Find spots',
    shader: solarSurface,
    atmosphere: 'corona',
    maps: {},
    illustrated: true,
    tiltDirection: 1,
    yaw: 0,
    eye: new Vector3(0, 0, 1),
    spin: 0.018,
    discovery: findRegion,
  }
}

const phases = {
  day: { label: 'Find day', fraction: 1, tolerance: 0.12 },
  half: { label: 'Find half', fraction: 0.5, tolerance: 0.18 },
  crescent: { label: 'Crescent', fraction: 0.25, tolerance: 0.14 },
}

function exoplanet(
  content: Planet['content'],
  surface: NonNullable<Planet['surface']>,
  phase: keyof typeof phases,
): Planet {
  const id = content.name.toLowerCase().replaceAll(' ', '')
  const gas = surface === 'gas'
  const { label, fraction, tolerance } = phases[phase]
  return {
    content,
    surface,
    illustrated: true,
    icons: [Clock, Ruler, Orbit],
    hunt: label,
    shader: gas ? giant : rocky,
    atmosphere: gas || surface === 'wet' ? 'blue' : surface === 'lava' ? 'dusty' : 'airless',
    maps: { dayMap: id + '.jpg', ...(gas ? {} : { terrain: id + '_normal.webp' }) },
    tiltDirection: 1,
    yaw: 0,
    eye: new Vector3(-0.08, 0.08, 1).normalize(),
    spin: gas ? 0.044 : 0.015,
    discovery: () => phaseView(fraction, tolerance),
  }
}

export const planets = {
  'trappist-1': hostStar(trappist1, 'ultracool'),
  'trappist-1b': exoplanet(trappist1b, 'rock', 'half'),
  'trappist-1c': exoplanet(trappist1c, 'rock', 'crescent'),
  'trappist-1d': exoplanet(trappist1d, 'rock', 'day'),
  'trappist-1e': exoplanet(trappist1e, 'wet', 'half'),
  'trappist-1f': exoplanet(trappist1f, 'frost', 'crescent'),
  'trappist-1g': exoplanet(trappist1g, 'frost', 'day'),
  'trappist-1h': exoplanet(trappist1h, 'frost', 'half'),
  'kepler-90': hostStar(kepler90, 'white'),
  'kepler-90b': exoplanet(kepler90b, 'rock', 'crescent'),
  'kepler-90c': exoplanet(kepler90c, 'rock', 'day'),
  'kepler-90i': exoplanet(kepler90i, 'rock', 'half'),
  'kepler-90d': exoplanet(kepler90d, 'gas', 'crescent'),
  'kepler-90e': exoplanet(kepler90e, 'gas', 'day'),
  'kepler-90f': exoplanet(kepler90f, 'gas', 'half'),
  'kepler-90g': exoplanet(kepler90g, 'gas', 'crescent'),
  'kepler-90h': exoplanet(kepler90h, 'gas', 'day'),
  'kepler-186': hostStar(kepler186, 'red'),
  'kepler-186b': exoplanet(kepler186b, 'rock', 'day'),
  'kepler-186c': exoplanet(kepler186c, 'rock', 'half'),
  'kepler-186d': exoplanet(kepler186d, 'rock', 'crescent'),
  'kepler-186e': exoplanet(kepler186e, 'rock', 'day'),
  'kepler-186f': exoplanet(kepler186f, 'wet', 'half'),
  'kepler-452': hostStar(kepler452, 'gold'),
  'kepler-452b': exoplanet(kepler452b, 'wet', 'half'),
  '55cancri': hostStar(cancri55, 'amber'),
  '55cancrie': exoplanet(cancri55e, 'lava', 'crescent'),
  '55cancrib': exoplanet(cancri55b, 'gas', 'day'),
  '55cancric': exoplanet(cancri55c, 'gas', 'half'),
  '55cancrif': exoplanet(cancri55f, 'gas', 'crescent'),
  '55cancrid': exoplanet(cancri55d, 'gas', 'day'),
  proxima: {
    stellar: 'red',
    content: proxima,
    icons: [Clock, Sun, Stars],
    hunt: 'Find sparks',
    shader: solarSurface,
    atmosphere: 'corona',
    maps: {},
    illustrated: true,
    tiltDirection: -1,
    yaw: 0,
    eye: new Vector3(0, 0, 1),
    spin: 0.017,
    discovery: findRegion,
  },
  proximab: {
    content: proximab,
    icons: [Orbit, Sun, Palette],
    hunt: 'Find dusk',
    shader: rocky,
    atmosphere: 'dusty',
    maps: { dayMap: 'proximab.jpg', terrain: 'proximab_normal.webp' },
    illustrated: true,
    tiltDirection: 1,
    yaw: 0,
    eye: new Vector3(-0.17, 0.11, 1).normalize(),
    spin: 0.012,
    discovery: () => phaseView(0.5, 0.18),
  },
  proximad: {
    content: proximad,
    icons: [Clock, Orbit, Stars],
    hunt: 'Find day',
    shader: rocky,
    atmosphere: 'airless',
    maps: { dayMap: 'proximad.jpg', terrain: 'proximad_normal.webp' },
    illustrated: true,
    tiltDirection: 1,
    yaw: 0,
    eye: new Vector3(0.09, 0.06, 1).normalize(),
    spin: 0.024,
    discovery: () => phaseView(1, 0.12),
  },
  sun: {
    content: sun,
    icons: [Sun, Earth, RotateCcw],
    hunt: 'Find spots',
    shader: solarSurface,
    atmosphere: 'corona',
    maps: {},
    tiltDirection: 1,
    yaw: 0,
    eye: new Vector3(0, 0, 1),
    spin: 0.025,
    discovery: findRegion,
  },
  mercury: {
    content: mercury,
    icons: [Ruler, Orbit, CircleDot],
    hunt: 'Find rays',
    shader: rocky,
    atmosphere: 'airless',
    maps: { dayMap: 'mercury.jpg', terrain: 'mercury_normal.webp' },
    tiltDirection: 1,
    yaw: -2.4,
    eye: new Vector3(0, -0.08, 1).normalize(),
    spin: 0.004,
    discovery: () => {
      // Centers of bright ray systems in the 1024 x 512 surface map.
      const sites = [
        [425, 289],
        [548, 353],
        [863, 224],
        [694, 154],
        [157, 256],
      ].map(([x, y]) => {
        const a = (x * Math.PI) / 512,
          b = (y * Math.PI) / 512
        return new Vector3(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b))
      })
      return (sun: Vector3, eye: Vector3, guide: boolean) => {
        const lit = sites.filter((site) => site.dot(sun) > 0.14)
        if (guide) return lit.sort((a, b) => b.dot(sun) - a.dot(sun))[0]
        return lit.find((site) => site.dot(eye) > 0.9)
      }
    },
  },
  venus: {
    content: venus,
    icons: [Cloud, ThermometerSun, RotateCcw],
    hunt: 'Find crescent',
    shader: cloudDeck,
    atmosphere: 'golden',
    maps: { dayMap: 'venus.jpg' },
    tiltDirection: 1,
    yaw: 0.55,
    eye: new Vector3(-0.23, 0.09, 1).normalize(),
    // Small tilt from upright, with retrograde rotation encoded in the spin.
    spin: -0.008,
    discovery: () => phaseView(0.25, 0.23),
  },
  earth: {
    atmosphere: 'blue',
    content: earth,
    icons: [Earth, Waves, SunMoon],
    hunt: 'Find lights',
    shader: terrestrial,
    maps: {
      dayMap: 'earth_daymap.jpg',
      nightMap: 'earth_nightmap.jpg',
      clouds: 'earth_clouds.jpg',
      terrain: 'earth_normal_map.png',
      ocean: 'earth_specular_map.png',
    },
    tiltDirection: -1,
    yaw: -Math.PI / 2 - 0.19,
    eye: new Vector3(0, 0, 1),
    spin: 0.016,
    discovery: ({ nightMap }) => {
      const cities = citySamples(nightMap.image as HTMLImageElement)
      return (sun, eye, guide) => findLights(cities, sun, eye, guide ? -2 : 0.93)
    },
  },
  mars: {
    content: mars,
    icons: [Ruler, Mountain, Moon],
    hunt: 'Find ice',
    shader: rocky,
    atmosphere: 'dusty',
    maps: { dayMap: 'mars.jpg', terrain: 'mars_normal.webp' },
    tiltDirection: 1,
    yaw: 0.04,
    eye: new Vector3(0, 0.45, 1).normalize(),
    spin: 0.0156,
    discovery: () => fixedSite(new Vector3(0, 1, 0), 0.8),
  },
  jupiter: {
    content: jupiter,
    icons: [Ruler, Clock, Wind],
    hunt: 'Find red spot',
    shader: giant,
    atmosphere: 'dusty',
    maps: { dayMap: 'jupiter.jpg' },
    tiltDirection: 1,
    yaw: -1.24,
    eye: new Vector3(0, 0.08, 1).normalize(),
    spin: 0.035,
    rings: { inner: 1.41, outer: 1.84 },
    storm: redSpot,
    discovery: () => fixedSite(redSpot, 0.925),
  },
  saturn: {
    content: saturn,
    icons: [Snowflake, Ruler, Orbit],
    hunt: 'Thin rings',
    shader: giant,
    atmosphere: 'golden',
    maps: { dayMap: 'saturn.jpg', ringMap: 'saturn_ring.png' },
    tiltDirection: 1,
    yaw: 0.2,
    eye: new Vector3(-0.18, 0.39, 1).normalize(),
    spin: 0.032,
    rings: { inner: 1.1, outer: 2.35 },
    framing: 0.54,
    discovery: () => ringView(false),
  },
  uranus: {
    content: uranus,
    icons: [RotateCcw, Palette, Orbit],
    hunt: 'Find hoop',
    shader: giant,
    atmosphere: 'blue',
    maps: { dayMap: 'uranus.jpg' },
    tiltDirection: 1,
    yaw: -0.2,
    eye: new Vector3(-0.32, 0.04, 1).normalize(),
    spin: 0.021,
    rings: { inner: 1.5, outer: 2.04 },
    framing: 0.48,
    discovery: () => ringView(true),
  },
  neptune: {
    content: neptune,
    icons: [Wind, Orbit, Sun],
    hunt: 'Find storm',
    shader: giant,
    atmosphere: 'blue',
    maps: { dayMap: 'neptune.jpg' },
    tiltDirection: -1,
    yaw: -2.51,
    eye: new Vector3(0, -0.12, 1).normalize(),
    spin: 0.023,
    rings: { inner: 1.65, outer: 2.55 },
    storm: darkSpot,
    discovery: () => fixedSite(darkSpot, 0.925),
  },
  ceres: {
    ...dwarfSurface('ceres'),
    content: ceres,
    icons: [Orbit, Clock, Moon],
    hunt: 'Find salt',
    tiltDirection: 1,
    yaw: -3.14,
    eye: new Vector3(0, -0.09, 1).normalize(),
    spin: 0.025,
    discovery: () => fixedSite(mapSite(428, 124, 640), 0.935),
  },
  pluto: {
    ...dwarfSurface('pluto'),
    content: pluto,
    icons: [Moon, Orbit, RotateCcw],
    hunt: 'Find heart',
    // Tilt away from the viewer so the heart reads upright in orbit.
    tiltAxis: 'x',
    tiltDirection: -1,
    yaw: -1.75,
    eye: new Vector3(0, 1.12, 1).normalize(),
    spin: -0.009,
    discovery: () => fixedSite(mapSite(337, 128, 640), 0.93),
  },
  haumea: {
    ...dwarfSurface('haumea'),
    content: haumea,
    icons: [Clock, Orbit, Moon],
    hunt: 'Wide side',
    illustrated: true,
    shape: [1.48, 0.78, 1],
    rings: { inner: 2.81, outer: 2.91 },
    framing: 0.39,
    tiltDirection: 1,
    yaw: -0.78,
    eye: new Vector3(0, 0.28, 1).normalize(),
    spin: 0.065,
    discovery: () => (sun: Vector3, eye: Vector3, guide: boolean) => {
      if (!guide) return Math.abs(eye.z) > 0.88 ? eye : undefined
      return new Vector3(0, 0.2, Math.sign(sun.z) || 1).normalize()
    },
  },
  makemake: {
    ...dwarfSurface('makemake'),
    content: makemake,
    icons: [Snowflake, Orbit, Moon],
    hunt: 'Find half',
    illustrated: true,
    tiltDirection: 1,
    yaw: 0.4,
    eye: new Vector3(-0.25, 0.08, 1).normalize(),
    spin: 0.016,
    discovery: () => phaseView(0.5, 0.18),
  },
  eris: {
    ...dwarfSurface('eris'),
    content: eris,
    icons: [Ruler, Orbit, Moon],
    hunt: 'Full glow',
    illustrated: true,
    tiltDirection: 1,
    yaw: 1.1,
    eye: new Vector3(0.06, 0.12, 1).normalize(),
    spin: 0.012,
    discovery: () => phaseView(1, 0.095),
  },
} satisfies Record<string, Planet>

export type PlanetId = keyof typeof planets
export function isPlanet(id: string): id is PlanetId {
  return Object.hasOwn(planets, id)
}
export function definition(id: PlanetId): Planet {
  return planets[id]
}

export function isRedDwarf(id: PlanetId) {
  const { stellar } = definition(id)
  return stellar === 'red' || stellar === 'ultracool'
}

// Catalog names may begin with a digit or contain hyphens. Use the
// rendering family for new worlds instead of compiling one program per ID.
export function shaderDefines(id: PlanetId): Record<string, number> {
  const { stellar, surface } = definition(id)
  if (stellar) return { [stellar.toUpperCase() + '_STAR']: 1 }
  if (surface) return { EXOPLANET: 1, [surface.toUpperCase() + '_WORLD']: 1 }
  return { [id.toUpperCase()]: 1 }
}
