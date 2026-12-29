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
  type IconNode,
} from 'lucide'
import { Vector3, type Texture } from 'three'
import earth from './earth.json'
import mars from './mars.json'
import mercury from './mercury.json'
import venus from './venus.json'
import cloudDeck from './venus.frag.glsl?raw'
import { citySamples, findLights } from './logic'
import terrestrial from './planet.frag.glsl?raw'
import rocky from './rocky.frag.glsl?raw'

type Cue = { cue: string; text: string }
type Surface = {
  dayMap: string
  terrain?: string
  nightMap?: string
  clouds?: string
  ocean?: string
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
  atmosphere: 'blue' | 'dusty' | 'airless' | 'golden'
  maps: Surface
  tiltDirection: 1 | -1
  yaw: number
  eye: Vector3
  spin: number
  discovery: (maps: Record<string, Texture>) => Target
}

export function fixedSite(site: Vector3, threshold: number): Target {
  return (_, eye, guide) => (guide || site.dot(eye) >= threshold ? site : undefined)
}

export const planets = {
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
    discovery: () => (sun: Vector3, eye: Vector3, guide: boolean) => {
      const phase = sun.dot(eye)
      if (!guide) return phase < -0.27 && phase > -0.78 ? eye : undefined
      // Keep the current viewing plane and aim for a quarter-lit disk.
      const tangent = eye.clone().addScaledVector(sun, -phase)
      if (tangent.lengthSq() < 1e-6) tangent.crossVectors(sun, new Vector3(0, 1, 0))
      return tangent.setLength(Math.sqrt(0.75)).addScaledVector(sun, -0.5)
    },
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
} satisfies Record<string, Planet>

export type PlanetId = keyof typeof planets
export function isPlanet(id: string): id is PlanetId {
  return Object.hasOwn(planets, id)
}
export function definition(id: PlanetId): Planet {
  return planets[id]
}
