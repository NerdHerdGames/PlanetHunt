import { MathUtils, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadPlanet, textures } from './planet'
import { definition, type PlanetId } from './planets'
import { framing, zoom } from './logic'
import { makeSky } from './sky'
import { makeSystem } from './system'
import { makeTransit } from './transit'
import {
  duration as flightDuration,
  flightSpeed,
  holdAt,
  recoverEnd,
  releaseAt,
  type Flight,
} from './flight'
import { navigationFrame, type View } from './sol'

const params = new URLSearchParams(location.search)
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const sun = new Vector3(-0.84, 0.43, 0.46).normalize()
export async function createWorld(
  canvas: HTMLCanvasElement,
  caption: HTMLElement,
  onDrag: () => void,
  onSuccess: () => void,
  markers: Map<PlanetId, HTMLElement>,
  onView: (view: View, current?: PlanetId, failed?: PlanetId) => void,
) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'low-power',
  })
  if (!context)
    throw new Error('PlanetHunt needs WebGL 2. Please try a browser with 3D graphics enabled.')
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
  rig.enabled = false
  const { galaxy } = await textures({ galaxy: 'stars_milky_way.jpg' }, preferLow)
  const low = (galaxy.image as HTMLImageElement).width <= 1024
  const sky = makeSky(galaxy)
  scene.add(sky.sky, sky.stars)
  const system = makeSystem(scene, low, markers)
  const transit = makeTransit(scene, system, sky, low, sun)
  let flight: Flight | undefined
  let saved: { id: PlanetId; yaw: number; drift: number } | undefined
  let active: Awaited<ReturnType<typeof loadPlanet>> | undefined
  let disposed = false
  const transport = camera.clone()
  const veil = document.getElementById('veil')!
  let view: View = 'system'
  onView(view)
  let approach = 1000
  let elapsed = 0
  let dissolve = false
  let pointer: number | undefined
  let previousX = 0
  const stats = document.querySelector<HTMLOutputElement>('#stats')!
  stats.hidden = !params.has('debug')
  let pixelRatio = low ? Math.min(1, devicePixelRatio) : Math.min(1.6, devicePixelRatio)
  let radiusRatio = 1
  const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2))
  const ratio = (id = active?.id) => {
    const spec = id && definition(id)
    if (!spec?.framing || !spec.rings) return radiusRatio
    // Fit the wide axis in portrait as well as the tilted silhouette in landscape.
    return Math.min(radiusRatio * spec.framing, (tangent * camera.aspect * 0.86) / spec.rings.outer)
  }
  const distance = (z: number, id = active?.id) => Math.hypot(1, 1 / (ratio(id) * z))
  const currentZoom = () => 1 / (ratio() * Math.sqrt(camera.position.lengthSq() - 1))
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
    system.resize(width, height)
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
    if (!active) return
    active.reset()
    motion = active.spec.eye.clone()
    goalZoom = 1
    lastInput = performance.now()
    searching = false
    moved = false
    successTime = -10000
  }

  function nudge(x: number, y: number) {
    interact()
    moved = true
    rig.rotateLeft(x)
    rig.rotateUp(y)
  }
  function zoomBy(multiplier: number) {
    goalZoom = zoom((goalZoom ?? currentZoom()) * multiplier)
  }
  function guide() {
    if (!active) return
    const { globe, target } = active
    clearInertia()
    inverse.copy(globe.quaternion).invert()
    localEye.copy(camera.position).normalize().applyQuaternion(inverse)
    localSun.copy(sun).applyQuaternion(inverse)
    const site = target(localSun, localEye, true)
    if (!site) return
    motion = site.clone().applyQuaternion(globe.quaternion)
    moved = true
    goalZoom = 1
  }
  const searchOrigin = new Vector3()
  function placeInOrbit() {
    if (!active) return
    rig.minDistance = distance(zoom(10))
    rig.maxDistance = distance(zoom(0))
    reset()
    motion = goalZoom = undefined
    if (saved?.id === active.id) {
      active.globe.rotation.y = saved.yaw
      active.drift.value = saved.drift
    } else camera.position.copy(active.spec.eye).multiplyScalar(distance(1))
    rig.update()
    camera.updateMatrixWorld()
    saved = undefined
  }
  async function requestPlanet(id: PlanetId, trip?: Flight) {
    try {
      const next = await loadPlanet(id, sun, low)
      if (disposed || trip !== flight) {
        next.dispose()
        return
      }
      active?.dispose()
      active = next
      scene.add(next.globe, next.glow)
      if (!trip) placeInOrbit()
      return true
    } catch {
      if (!disposed && trip === flight) {
        transit.hide()
        flight = undefined
        view = 'system'
        onView(view, saved?.id, id)
      }
      return false
    }
  }
  async function navigate(destination?: PlanetId) {
    if (view !== 'orbit' && view !== 'system') return
    const leaving = view === 'orbit'
    const id = destination ?? saved?.id ?? active?.id
    if (!id) return
    pointer = undefined
    rig.enabled = false
    dissolve = reduced.matches
    if (leaving) {
      if (active) saved = { id: active.id, yaw: active.globe.rotation.y, drift: active.drift.value }
      // Freeze the orbit rig while the transport camera pulls back.
      const eye = camera.position.clone()
      clearInertia()
      camera.position.copy(eye)
      rig.update()
      motion = undefined
      goalZoom = undefined
      dragging = false
    } else if (id !== active?.id) {
      if (active && !dissolve) {
        flight = transit.start(active.id, id)
        view = 'flight'
        elapsed = 0
        onView(view, active.id)
        return
      }
      view = 'loading'
      onView(view, saved?.id)
      approach = saved?.id === id ? 1450 : 1000
      if (!(await requestPlanet(id))) return
    } else {
      saved = undefined
      approach = 1450
    }
    elapsed = 0
    view = leaving ? 'outbound' : 'inbound'
    onView(view, active?.id)
  }
  function down(event: PointerEvent) {
    if (view !== 'system' || pointer !== undefined) return
    canvas.setPointerCapture(event.pointerId)
    pointer = event.pointerId
    previousX = event.clientX
  }
  function move(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    system.orbits.rotation.y += ((event.clientX - previousX) * Math.PI) / canvas.clientWidth
    previousX = event.clientX
    onDrag()
  }
  function release(event: PointerEvent) {
    if (pointer === event.pointerId) pointer = undefined
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('lostpointercapture', release)

  function drawFlight(trip: Flight, now: number) {
    if (trip.skip || reduced.matches) elapsed = flightDuration
    if (elapsed >= releaseAt && !trip.loading) {
      trip.loading = true
      active?.dispose()
      active = undefined
      void requestPlanet(trip.to, trip)
    }
    // Never grow a thumbnail into a blurry full-screen planet. Hold the
    // distant approach while decoding, even if the player requested Skip.
    if (!active && elapsed > holdAt) elapsed = holdAt
    if (active?.id === trip.to) {
      const pending = active.uploads.pop()
      if (pending) renderer.initTexture(pending)
    }
    system.root.visible = false
    if (active) {
      active.globe.visible = elapsed < releaseAt || elapsed >= holdAt
      active.glow.visible = active.globe.visible && active.spec.atmosphere !== 'airless'
    }
    transit.draw(
      trip,
      Math.min(flightDuration, elapsed),
      camera,
      transport,
      distance(1, trip.to),
      canvas.clientHeight,
    )
    renderer.render(scene, transport)
    if (elapsed >= flightDuration) {
      transit.hide()
      flight = undefined
      placeInOrbit()
      rig.enabled = true
      lastInput = now
      view = 'orbit'
      onView(view, active?.id)
    }
  }
  function drawView(now: number) {
    if (flight && (elapsed >= recoverEnd || flight.skip || reduced.matches)) {
      drawFlight(flight, now)
      return
    }
    const { offset, sunScreen, overview } = sky.uniforms
    let progress = 0
    if (flight) progress = 1 - elapsed / recoverEnd
    else if (view !== 'orbit') {
      const outbound = view === 'outbound'
      const duration = dissolve ? 300 : outbound ? 2000 : approach
      if (view !== 'system' && view !== 'loading' && elapsed >= duration) {
        view = outbound ? 'system' : 'orbit'
        rig.enabled = !outbound
        lastInput = now
        onView(view, active?.id)
      }
      progress =
        view === 'system' || view === 'loading'
          ? 1
          : view === 'orbit'
            ? 0
            : outbound
              ? elapsed / duration
              : 1 - elapsed / duration
    }
    const frame = navigationFrame(progress, dissolve)
    system.root.visible = progress >= 0.5
    if (active) {
      active.globe.visible = progress < 0.5 && frame.departure < 1
      active.glow.visible = active.globe.visible && active.spec.atmosphere !== 'airless'
    }
    if (dissolve) veil.style.opacity = String(frame.cover)
    overview.value = dissolve ? Number(system.root.visible) : frame.skyTurn
    offset.value
      .set(camera.position.x, camera.position.y)
      .multiplyScalar((0.1 * (1 - overview.value)) / camera.position.length())
    offset.value.x += frame.skyTurn * 0.42
    offset.value.y -= frame.skyTurn * 0.24
    if (system.root.visible) {
      sunScreen.value.set(0, 0, 0)
      system.draw(frame.reveal, frame.lines, renderer.getPixelRatio(), reduced.matches ? 0 : now)
      renderer.render(scene, system.camera)
      return
    }
    if (active?.id === 'sun') sunScreen.value.set(0, 0, 0)
    else sky.orbitSun(camera, sun, 1 - frame.departure)
    if (progress > 0) {
      transport.copy(camera)
      transport.position.multiplyScalar(1 + frame.departure * 2 + frame.departure ** 4 * 180)
      transport.far = 4000
      transport.updateProjectionMatrix()
      renderer.render(scene, transport)
    } else renderer.render(scene, camera)
  }
  let last = 0,
    start = 0,
    frames = 0,
    slow = 0,
    worst = 0
  function render(now: number) {
    if (document.hidden || context!.isContextLost()) return
    const delta = last ? now - last : 0
    const dt = Math.min(delta / 1000, 0.05)
    if (last) worst = Math.max(worst, now - last)
    last = now
    if (view === 'orbit') updateOrbit(now, dt)
    else elapsed += flight ? delta * flightSpeed : delta
    drawView(now)
    measure(now)
  }
  function updateOrbit(now: number, dt: number) {
    if (!active) return
    const { globe, drift, celebration, spec, target } = active
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 6)
    if (
      !dragging &&
      !motion &&
      !searching &&
      !reduced.matches &&
      now - lastInput > 4500 &&
      now - successTime > 9000
    ) {
      globe.rotation.y += dt * spec.spin
    }
    if (!reduced.matches) drift.value -= dt * 0.00068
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
    if (searching && moved && !motion) {
      const site = target(localSun, localEye, false)
      if (site) {
        searching = false
        successTime = now
        onSuccess()
      }
    }
    celebration.value = Math.max(0, 1 - (now - successTime) / 4500)
  }
  function measure(now: number) {
    frames++
    if (now - start > 2000) {
      const fps = (frames * 1000) / (now - start)
      if (!stats.hidden)
        stats.textContent = [
          (active?.low ?? low) ? 'Low' : 'Standard',
          fps.toFixed(1) + ' fps',
          'max ' + Math.round(worst) + ' ms',
          canvas.width + ' × ' + canvas.height,
          renderer.info.memory.textures + ' textures',
          view === 'orbit' ? active?.spec.content.name : 'Sol',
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
    navigate,
    skip() {
      if (flight) flight.skip = true
    },
    reset,
    nudge,
    zoomBy,
    guide,
    startSearch() {
      searching = true
      moved = false
      if (active) {
        inverse.copy(active.globe.quaternion).invert()
        searchOrigin.copy(camera.position).normalize().applyQuaternion(inverse)
      }
      successTime = -10000
    },
    stopSearch() {
      searching = false
      motion = undefined
      successTime = -10000
    },
    dispose() {
      document.removeEventListener('visibilitychange', resume)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('lostpointercapture', release)
      disposed = true
      active?.dispose()
      transit.dispose()
      system.dispose()
      observer.disconnect()
      rig.dispose()
      renderer.setAnimationLoop(null)
      for (const object of [sky.sky, sky.stars]) {
        object.geometry.dispose()
        object.material.dispose()
      }
      galaxy.dispose()
      renderer.dispose()
    },
  }
}
