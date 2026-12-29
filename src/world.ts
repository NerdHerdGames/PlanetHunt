import {
  AdditiveBlending,
  BackSide,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import vertexShader from './sphere.vert.glsl?raw'
import fragmentShader from './planet.frag.glsl?raw'
import atmosphere from './glow.frag.glsl?raw'
import earth from './earth.json'
import { citySamples, findLights, framing, zoom } from './logic'
import { makeSky } from './sky'

const params = new URLSearchParams(location.search)
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const initial = new Vector3(0, 0, 1)
const sun = new Vector3(-0.84, 0.43, 0.46).normalize()
const assetFiles = [
  'earth_daymap.jpg',
  'earth_nightmap.jpg',
  'earth_clouds.jpg',
  'earth_normal_map.png',
  'earth_specular_map.png',
  'stars_milky_way.jpg',
]
async function textures(low: boolean) {
  const loader = new TextureLoader().setPath(import.meta.env.BASE_URL + 'textures/')
  const results = await Promise.allSettled(
    assetFiles.map((file) =>
      loader.loadAsync(low ? '1k_' + file.split('.')[0] + '.webp' : '2k_' + file),
    ),
  )
  const maps = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  if (maps.length !== results.length) {
    maps.forEach((m) => m.dispose())
    if (!low) return textures(true)
    throw new Error('The Earth maps could not load. Check your connection to the local server.')
  }
  for (const map of maps) map.wrapS = RepeatWrapping
  return maps
}

export async function createWorld(
  canvas: HTMLCanvasElement,
  caption: HTMLElement,
  onDrag: () => void,
  onSuccess: () => void,
) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'low-power',
  })
  if (!context)
    throw new Error('Earth needs WebGL 2. Please try a browser with 3D graphics enabled.')
  const renderer = new WebGLRenderer({ canvas, context })
  const scene = new Scene(),
    camera = new PerspectiveCamera(40, 1, 0.03, 60)
  camera.position.set(0, 0, 4)
  const rig = new OrbitControls(camera, canvas)
  rig.enablePan = false
  rig.enableDamping = true
  rig.dampingFactor = 0.105
  rig.rotateSpeed = 0.55
  rig.zoomSpeed = 0.8
  rig.minPolarAngle = 0.25
  rig.maxPolarAngle = Math.PI - 0.25
  const preferLow =
    params.get('quality') === 'low' ||
    (!params.has('quality') &&
      (/Silk|Kindle/i.test(navigator.userAgent) || navigator.hardwareConcurrency <= 4))
  const maps = await textures(preferLow)
  const [day, night, clouds, terrain, ocean, galaxy] = maps
  const low = (day.image as HTMLImageElement).width <= 1024
  const cities = citySamples(night.image as HTMLImageElement)
  const sky = makeSky(galaxy)
  const uniforms = {
    dayMap: { value: day },
    nightMap: { value: night },
    clouds: { value: clouds },
    terrain: { value: terrain },
    ocean: { value: ocean },
    sun: { value: sun },
    drift: { value: 0 },
    celebration: { value: 0 },
  }
  const globe = new Mesh(
    new SphereGeometry(1, 128, 80),
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  globe.rotation.order = 'ZXY'
  globe.rotation.z = -MathUtils.degToRad(earth.axialTilt)
  const startRotation = -Math.PI / 2 - 0.19
  globe.rotation.y = startRotation
  const glow = new Mesh(
    new SphereGeometry(1.28, 80, 48),
    new ShaderMaterial({
      vertexShader,
      fragmentShader: atmosphere,
      uniforms,
      side: BackSide,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
    }),
  )
  scene.add(sky.sky, sky.stars, globe, glow)
  const stats = document.querySelector<HTMLOutputElement>('#stats')!
  stats.hidden = !params.has('debug')
  let pixelRatio = low ? Math.min(1, devicePixelRatio) : Math.min(1.6, devicePixelRatio)
  let radiusRatio = 1
  const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2))
  const distance = (z: number) => Math.hypot(1, 1 / (radiusRatio * z))
  const currentZoom = () => 1 / (radiusRatio * Math.sqrt(camera.position.lengthSq() - 1))
  let goalZoom: number | undefined
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    const z = zoom(currentZoom())
    const layout = framing(width, height)
    // Keep the bottom edge above the active caption without losing the user's zoom level.
    const bottom = caption.hidden ? height : caption.getBoundingClientRect().top - 10
    const shift = Math.max(0, layout.center * height + layout.diameter / 2 - bottom)
    const rise = Math.min(
      shift * 0.5,
      Math.max(0, layout.center * height - layout.diameter / 2 - 70),
    )
    radiusRatio = (Math.max(75, layout.diameter - 2 * (shift - rise)) / height) * tangent
    camera.setViewOffset(width, height, 0, height * (0.5 - layout.center) + rise, width, height)
    camera.position.setLength(distance(z))
    rig.minDistance = distance(zoom(10))
    rig.maxDistance = distance(zoom(0))
    const ratio = Math.min(pixelRatio, Math.sqrt((low ? 1000000 : 2400000) / (width * height)))
    renderer.setDrawingBufferSize(width, height, ratio)
    sky.uniforms.scale.value.set(width, height).divideScalar(Math.max(height, width / 2.4))
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(caption)
  resize()
  const localEye = new Vector3(),
    localSun = new Vector3(),
    inverse = new Quaternion()
  let motion: Vector3 | undefined,
    dragging = false,
    lastInput = 0,
    searching = false,
    moved = false,
    successTime = -10000
  function interact() {
    motion = undefined
    goalZoom = undefined
    lastInput = performance.now()
    onDrag()
  }
  rig.addEventListener('start', () => {
    interact()
    dragging = true
  })
  rig.addEventListener('end', () => {
    dragging = false
    lastInput = performance.now()
  })
  function clearInertia() {
    rig.enableDamping = false
    rig.update()
    rig.enableDamping = !reduced.matches
  }
  function reset() {
    clearInertia()
    globe.rotation.y = startRotation
    uniforms.drift.value = 0
    motion = initial.clone()
    goalZoom = 1
    lastInput = performance.now()
    searching = false
    moved = false
    successTime = -10000
  }
  reset()
  camera.position.copy(initial).multiplyScalar(distance(1))
  function nudge(x: number, y: number) {
    interact()
    moved = true
    rig.rotateLeft(x)
    rig.rotateUp(y)
  }
  function zoomBy(multiplier: number) {
    goalZoom = zoom((goalZoom ?? currentZoom()) * multiplier)
  }
  function pointToLights() {
    clearInertia()
    inverse.copy(globe.quaternion).invert()
    localEye.copy(camera.position).normalize().applyQuaternion(inverse)
    localSun.copy(sun).applyQuaternion(inverse)
    const site = findLights(cities, localSun, localEye, -2)
    if (!site) return
    motion = site.clone().applyQuaternion(globe.quaternion)
    moved = true
    goalZoom = 1
  }
  const searchOrigin = new Vector3()
  let last = 0,
    start = 0,
    frames = 0,
    slow = 0,
    worst = 0
  function render(now: number) {
    if (document.hidden || context!.isContextLost()) return
    const dt = Math.min((now - last) / 1000, 0.05)
    if (last) worst = Math.max(worst, now - last)
    last = now
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 6)
    if (
      !dragging &&
      !motion &&
      !searching &&
      !reduced.matches &&
      now - lastInput > 4500 &&
      now - successTime > 9000
    ) {
      globe.rotation.y += dt * 0.016
    }
    if (!reduced.matches) uniforms.drift.value -= dt * 0.00068
    if (goalZoom !== undefined) {
      const next = MathUtils.lerp(currentZoom(), goalZoom, smooth)
      camera.position.setLength(distance(next))
      if (Math.abs(next - goalZoom) < 0.001) goalZoom = undefined
    }
    if (motion) {
      // Interpolate azimuth separately so going home never crosses a pole.
      const theta = rig.getAzimuthalAngle(),
        phi = rig.getPolarAngle()
      const angle = Math.atan2(motion.x, motion.z) - theta
      const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
      const tilt = Math.acos(MathUtils.clamp(motion.y, -0.96, 0.96)) - phi
      camera.position.setFromSphericalCoords(
        camera.position.length(),
        phi + tilt * smooth,
        theta + delta * smooth,
      )
      if (Math.abs(delta) + Math.abs(tilt) < 0.001) motion = undefined
    }
    rig.update()
    camera.updateMatrixWorld()
    inverse.copy(globe.quaternion).invert()
    localEye.copy(camera.position).normalize().applyQuaternion(inverse)
    localSun.copy(sun).applyQuaternion(inverse)
    if (searching && !motion && localEye.dot(searchOrigin) < 0.999) moved = true
    if (searching && moved) {
      const site = findLights(cities, localSun, localEye, 0.93)
      if (site) {
        searching = false
        successTime = now
        onSuccess()
      }
    }
    uniforms.celebration.value = Math.max(0, 1 - (now - successTime) / 4500)
    const { scale, offset, sunScreen } = sky.uniforms
    offset.value
      .set(camera.position.x, camera.position.y)
      .divideScalar(camera.position.length())
      .multiplyScalar(0.1)
    const disk = sunScreen.value.copy(sun).multiplyScalar(48).project(camera)
    disk.set(
      disk.x * 0.5 * scale.value.x,
      disk.y * 0.5 * scale.value.y,
      Number(disk.z < 1 && disk.z > 0),
    )
    renderer.render(scene, camera)
    frames++
    if (now - start > 2000) {
      const fps = (frames * 1000) / (now - start)
      if (!stats.hidden)
        stats.textContent = [
          low ? 'Low' : 'Standard',
          fps.toFixed(1) + ' fps',
          'max ' + Math.round(worst) + ' ms',
          canvas.width + ' × ' + canvas.height,
          renderer.info.memory.textures + ' textures',
          cities.length + ' lights',
        ].join('\n')
      slow = fps < 27 ? slow + 1 : 0
      if (slow >= 2 && pixelRatio > 0.65) {
        pixelRatio = Math.max(0.65, pixelRatio * 0.8)
        resize()
        slow = 0
      }
      frames = 0
      start = now
      worst = 0
    }
  }
  const resume = () => {
    last = 0
    start = performance.now()
    frames = 0
    dragging = false
  }
  document.addEventListener('visibilitychange', resume)
  renderer.setAnimationLoop(render)
  return {
    reset,
    nudge,
    zoomBy,
    pointToLights,
    startSearch() {
      searching = true
      moved = false
      searchOrigin.copy(localEye)
      successTime = -10000
    },
    stopSearch() {
      searching = false
      motion = undefined
      successTime = -10000
    },
    dispose() {
      document.removeEventListener('visibilitychange', resume)
      observer.disconnect()
      rig.dispose()
      renderer.setAnimationLoop(null)
      for (const object of [sky.sky, sky.stars, glow, globe]) {
        object.geometry.dispose()
        object.material.dispose()
      }
      maps.forEach((t) => t.dispose())
      renderer.dispose()
    },
  }
}
