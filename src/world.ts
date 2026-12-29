import { MathUtils, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadPlanet, textures } from './planet'
import { definition, isRedDwarf, type PlanetId } from './planets'
import { framing, zoom } from './logic'
import { makeGalaxy } from './galaxy'
import { makeSky } from './sky'
import { loadPreviews, makeSystem } from './system'
import { makeTransit } from './transit'
import {
  duration as flightDuration,
  flightSpeed,
  holdAt,
  recoverEnd,
  releaseAt,
  type Flight,
} from './flight'
import { jumpFrame, makeTunnel, type Departure } from './jump'
import { navigationFrame, systems, type SystemId, type View } from './sol'

const params = new URLSearchParams(location.search)
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const sun = new Vector3(-0.84, 0.43, 0.46).normalize()
export async function createWorld(
  canvas: HTMLCanvasElement,
  caption: HTMLElement,
  onDrag: () => void,
  onSuccess: () => void,
  markers: Map<PlanetId, HTMLElement>,
  onView: (
    view: View,
    systemId: SystemId | undefined,
    current?: PlanetId,
    failed?: PlanetId,
    trip?: SystemId,
  ) => void,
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
  const tunnel = makeTunnel(galaxy)
  scene.add(tunnel.mesh)
  const atlas = document.getElementById('galaxy')!
  let overviewMap: ReturnType<typeof makeGalaxy> | undefined
  let galaxyYaw = 0
  let coreZoom = 0
  function closeGalaxy() {
    coreZoom = 0
    overviewMap?.dispose()
    overviewMap = undefined
  }
  function makeLocal(id: SystemId, previews?: Awaited<ReturnType<typeof loadPreviews>>) {
    const system = makeSystem(scene, low, markers, id, previews)
    const transit = makeTransit(scene, system, sky, low, sun)
    sky.uniforms.redDwarf.value = Number(isRedDwarf(system.starId))
    return { system, transit }
  }
  let local: ReturnType<typeof makeLocal> | undefined = makeLocal('sol')
  type Jump = {
    to: SystemId
    from: View
    departure?: Departure
    loading: boolean
    ready: boolean
    skip: boolean
    time: number
  }
  let jump: Jump | undefined
  function retire() {
    active?.dispose()
    active = undefined
    saved = undefined
    local?.transit.dispose()
    local?.system.dispose()
    local = undefined
    renderer.renderLists.dispose()
    sky.uniforms.redDwarf.value = 0
  }
  let flight: Flight | undefined
  let saved: { id: PlanetId; yaw: number; drift: number } | undefined
  let active: Awaited<ReturnType<typeof loadPlanet>> | undefined
  let disposed = false
  const transport = camera.clone()
  const veil = document.getElementById('veil')!
  let view: View = 'system'
  onView(view, local.system.id)
  let approach = 1000
  let elapsed = 0
  let dissolve = false
  let pointer: number | undefined
  let previousX = 0
  let previousY = 0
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
    local?.system.resize(width, height)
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
        local?.transit.hide()
        flight = undefined
        view = 'system'
        onView(view, local?.system.id, saved?.id, id)
      }
      return false
    }
  }
  async function navigate(destination?: PlanetId) {
    if (view !== 'orbit' && view !== 'system') return
    if (
      !local ||
      (destination && !systems[local.system.id].bodies.some((b) => b.destination === destination))
    )
      return
    const { system, transit } = local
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
        onView(view, system.id, active.id)
        return
      }
      view = 'loading'
      onView(view, system.id, saved?.id)
      approach = saved?.id === id ? 1450 : 1000
      if (!(await requestPlanet(id))) return
    } else {
      saved = undefined
      approach = 1450
    }
    elapsed = 0
    view = leaving ? 'outbound' : 'inbound'
    onView(view, local?.system.id, active?.id)
  }
  function down(event: PointerEvent) {
    if ((view !== 'system' && view !== 'galaxy' && view !== 'core') || pointer !== undefined) return
    canvas.setPointerCapture(event.pointerId)
    pointer = event.pointerId
    previousX = event.clientX
    previousY = event.clientY
  }
  function move(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    const delta = ((event.clientX - previousX) * Math.PI) / canvas.clientWidth
    if (view === 'galaxy') galaxyYaw += delta
    else if (view === 'core')
      overviewMap?.turnCore(delta, (event.clientY - previousY) / canvas.clientHeight)
    else if (view === 'system' && local) local.system.orbits.rotation.y += delta
    else return
    previousX = event.clientX
    previousY = event.clientY
    onDrag()
  }
  function release(event: PointerEvent) {
    if (pointer === event.pointerId) pointer = undefined
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('lostpointercapture', release)

  function drawFlight(trip: Flight, now: number) {
    const { system, transit } = local!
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
      onView(view, local?.system.id, active?.id)
    }
  }
  // Galaxy navigation retains the current system, including its saved orbit,
  // until the jump is opaque. Only then may another system start loading.
  function openGalaxy() {
    if (view !== 'system') return
    pointer = undefined
    overviewMap = makeGalaxy(scene)
    view = 'pullback'
    atlas.style.opacity = '0'
    elapsed = 0
    dissolve = reduced.matches
    onView(view, local?.system.id)
  }
  function focusCore(open: boolean) {
    if (view !== (open ? 'galaxy' : 'core')) return
    pointer = undefined
    view = open ? 'core' : 'galaxy'
    onView(view, local?.system.id, saved?.id ?? active?.id)
  }
  function visit(to: SystemId) {
    if (jump || !['galaxy', 'system', 'orbit'].includes(view)) return
    if (local?.system.id === to) {
      if (view !== 'galaxy') return
      view = 'return'
    } else {
      // Keep the original timeline even after retire() releases the globe.
      const departure =
        active && !reduced.matches ? (view === 'orbit' ? 'orbit' : 'parked') : undefined
      jump = { from: view, to, departure, loading: false, ready: false, skip: false, time: 0 }
      view = 'jump'
    }
    pointer = undefined
    rig.enabled = false
    dragging = false
    elapsed = 0
    dissolve = reduced.matches
    onView(view, local?.system.id, undefined, undefined, to)
  }
  async function replaceSystem(trip: Jump) {
    trip.loading = true
    retire()
    try {
      const previews = await loadPreviews(trip.to)
      if (disposed || trip !== jump) {
        previews.forEach((texture) => texture.dispose())
        return
      }
      local = makeLocal(trip.to, previews)
      resize()
    } catch {
      if (disposed || trip !== jump) return
      retire()
      jump = undefined
      tunnel.mesh.visible = false
      veil.style.opacity = '0'
      atlas.style.opacity = '1'
      view = 'galaxy'
      onView(view, undefined, undefined, undefined, trip.to)
    }
  }
  function drawMap(now: number, scale: number, lines: number, galaxyAmount = 0) {
    const { offset, overview, sunScreen } = sky.uniforms
    overview.value = 1
    offset.value.set(0.42, -0.24)
    sunScreen.value.set(0, 0, 0)
    if (active) active.globe.visible = active.glow.visible = false
    if (local) {
      const { system } = local
      system.root.visible = scale > 0
      if (system.root.visible)
        system.draw(scale, lines, renderer.getPixelRatio(), reduced.matches ? 0 : now)
    }
    if (galaxyAmount > 0) {
      overviewMap ??= makeGalaxy(scene)
      overviewMap.draw(
        canvas.clientWidth,
        canvas.clientHeight,
        galaxyYaw,
        reduced.matches ? 0 : now,
        galaxyAmount,
        MathUtils.smoothstep(coreZoom, 0, 1),
      )
      renderer.render(scene, overviewMap.camera)
    } else renderer.render(scene, local?.system.camera ?? camera)
  }
  function drawJump(now: number, trip: Jump) {
    const frame = jumpFrame(elapsed, trip.ready, dissolve, trip.skip, trip.departure)
    if (frame.hold) elapsed = frame.limit
    if (frame.swap && !trip.loading) {
      closeGalaxy()
      void replaceSystem(trip)
    }
    const map = trip.departure ? frame.map : 1 - frame.cover
    atlas.style.opacity = String(trip.from === 'galaxy' && !frame.swap && !coreZoom ? map : 0)
    veil.style.opacity = String(dissolve || trip.skip ? frame.cover : 0)
    tunnel.draw(trip.to, trip.time, dissolve || trip.skip ? 0 : frame.cover, camera.aspect)
    if (!frame.swap && trip.departure && !map && active && local) {
      if (overviewMap) closeGalaxy()
      local.system.root.visible = false
      active.globe.visible = true
      active.glow.visible = active.spec.atmosphere !== 'airless'
      local.transit.depart(active.id, camera, transport, trip.time, frame)
      renderer.render(scene, transport)
    } else if (!frame.swap && trip.from === 'orbit') renderer.render(scene, camera)
    else
      drawMap(
        now,
        frame.swap ? frame.zoom : trip.from === 'system' ? map : 0,
        frame.swap ? frame.lines : map,
        !frame.swap && trip.from === 'galaxy' ? (trip.departure ? map : 1) : 0,
      )
    if (trip.loading && local) trip.ready = true
    if (frame.arrived) {
      jump = undefined
      view = 'system'
      onView(view, trip.to)
    }
  }
  function drawView(now: number) {
    if (jump) return drawJump(now, jump)
    if (view === 'galaxy' || view === 'core' || view === 'pullback' || view === 'return') {
      const t = MathUtils.smoothstep(elapsed, 0, dissolve ? 300 : 1450)
      const amount = view === 'pullback' ? t : view === 'return' ? 1 - t : 1
      const reveal = dissolve ? Number(amount >= 0.5) : MathUtils.smoothstep(amount, 0.42, 1)
      atlas.style.opacity = String(
        MathUtils.smoothstep(reveal, 0.65, 1) * (1 - MathUtils.smoothstep(coreZoom, 0, 0.45)),
      )
      if (view === 'galaxy') atlas.inert = coreZoom > 0.2
      if (dissolve) veil.style.opacity = String(1 - Math.abs(amount * 2 - 1))
      if (!reveal && view === 'return') closeGalaxy()
      drawMap(
        now,
        dissolve ? 1 - reveal : 1 - MathUtils.smoothstep(amount, 0, 0.42),
        1 - MathUtils.smoothstep(amount, 0, 0.32),
        reveal,
      )
      if (t === 1 && (view === 'pullback' || view === 'return')) {
        view = view === 'pullback' ? 'galaxy' : 'system'
        onView(view, local?.system.id, saved?.id ?? active?.id)
      }
      return
    }
    const { system } = local!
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
        onView(view, local?.system.id, active?.id)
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
    if (active?.id === system.starId) sunScreen.value.set(0, 0, 0)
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
    if (jump) jump.time += delta
    if (view === 'core' || coreZoom > 0) {
      const step = reduced.matches ? 1 : delta / 850
      coreZoom = MathUtils.clamp(coreZoom + (view === 'core' ? step : -step), 0, 1)
    }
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
          renderer.info.memory.geometries + ' geometries',
          view === 'orbit' ? active?.spec.content.name : (local?.system.id ?? 'Galaxy'),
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
    openGalaxy,
    focusCore,
    visit,
    skip() {
      if (flight) flight.skip = true
      else if (jump) jump.skip = true
      else if (['inbound', 'outbound', 'return', 'pullback'].includes(view)) elapsed = 2500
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
      retire()
      closeGalaxy()
      tunnel.dispose()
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
