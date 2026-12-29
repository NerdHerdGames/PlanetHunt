import {
  AdditiveBlending,
  BackSide,
  MathUtils,
  Mesh,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  type Texture,
  Vector3,
} from 'three'
import { makeRings } from './rings'
import { definition, shaderDefines, sunspots, type PlanetId } from './planets'
import vertexShader from './sphere.vert.glsl?raw'
import atmosphere from './glow.frag.glsl?raw'

export function textureFile(file: string, low: boolean) {
  return low ? '1k_' + file.split('.')[0] + '.webp' : '2k_' + file
}

export async function textures(files: Record<string, string>, low: boolean) {
  const loader = new TextureLoader().setPath(import.meta.env.BASE_URL + 'textures/')
  const maps: Record<string, Texture> = {}
  const results = await Promise.allSettled(
    Object.entries(files).map(async ([name, file]) => {
      const map = await loader.loadAsync(textureFile(file, low))
      if (name !== 'ringMap') map.wrapS = RepeatWrapping
      maps[name] = map
    }),
  )
  if (results.some((r) => r.status === 'rejected')) {
    Object.values(maps).forEach((t) => t.dispose())
    if (!low) return textures(files, true)
    throw new Error('Could not load the textures. Check your connection and try again.')
  }
  return maps
}

export async function loadPlanet(id: PlanetId, sun: Vector3, low: boolean) {
  const spec = definition(id)
  const maps = await textures(spec.maps, low)
  const tilt = spec.tiltDirection * MathUtils.degToRad(spec.content.axialTilt)
  const drift = { value: 0 },
    celebration = { value: 0 }
  const uniforms = {
    ...Object.fromEntries(Object.entries(maps).map(([key, value]) => [key, { value }])),
    sun: { value: sun },
    spots: { value: sunspots },
    axis: { value: new Vector3(-Math.sin(tilt), Math.cos(tilt), 0) },
    storm: { value: spec.storm },
    limits: { value: spec.rings && [spec.rings.inner, spec.rings.outer] },
    drift,
    celebration,
  }
  // Stretch only the surface. Its equatorial ring must stay circular.
  const geometry = new SphereGeometry(1, 128, 80)
  if (spec.shape) geometry.scale(...spec.shape)
  const globe = new Mesh(
    geometry,
    new ShaderMaterial({
      vertexShader,
      fragmentShader: spec.shader,
      uniforms,
      defines: {
        ...shaderDefines(id),
        ...(spec.atmosphere === 'airless' ? { AIRLESS: 1 } : {}),
        ...(low ? { LOW: 1 } : {}),
      },
    }),
  )
  globe.rotation.order = 'ZXY'
  globe.rotation[spec.tiltAxis ?? 'z'] = tilt
  const rings = makeRings(id, { sun, celebration, ringMap: maps.ringMap })
  if (rings) globe.add(rings)
  const glow = new Mesh(
    new SphereGeometry(1.28, 80, 48),
    new ShaderMaterial({
      vertexShader,
      fragmentShader: atmosphere,
      uniforms,
      defines:
        spec.atmosphere === 'corona'
          ? { CORONA: 1, ...shaderDefines(id) }
          : spec.atmosphere === 'dusty'
            ? { DUSTY: 1 }
            : spec.atmosphere === 'golden'
              ? { GOLDEN: 1 }
              : {},
      side: BackSide,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
    }),
  )
  function reset() {
    globe.rotation.y = spec.yaw
    drift.value = celebration.value = 0
  }
  function dispose() {
    rings?.geometry.dispose()
    rings?.material.dispose()
    for (const object of [globe, glow]) {
      object.removeFromParent()
      object.geometry.dispose()
      object.material.dispose()
    }
    Object.values(maps).forEach((t) => t.dispose())
  }
  reset()
  return {
    id,
    spec,
    globe,
    glow,
    drift,
    celebration,
    uploads: Object.values(maps),
    target: spec.discovery(maps),
    reset,
    dispose,
    low: maps.dayMap ? (maps.dayMap.image as HTMLImageElement).width <= 1024 : low,
  }
}
