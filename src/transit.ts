import {
  AdditiveBlending,
  Color,
  Group,
  MathUtils,
  Mesh,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import { makeDust } from './dust'
import { flightFrame, makeRoute, releaseAt, type Flight } from './flight'
import type { jumpFrame } from './jump'
import { definition, planets, type PlanetId } from './planets'
import type { makeSystem } from './system'
import type { makeSky } from './sky'

type System = ReturnType<typeof makeSystem>
const origin = new Vector3(),
  axis = new Vector3(0, 1, 0)

export function makeTransit(
  scene: Scene,
  system: System,
  sky: ReturnType<typeof makeSky>,
  low: boolean,
  sun: Vector3,
) {
  // A camera-relative group lets distant flybys use the same depth buffer
  // as a unit-radius detailed globe, without huge world coordinates.
  const group = new Group()
  group.visible = false
  scene.add(group)
  const dust = makeDust(low)
  dust.visible = false
  scene.add(dust)
  // Only the distant disk and glare are needed in the flight camera.
  const star = system.corona.clone()
  star.material = system.corona.material.clone()
  star.material.uniforms.radius.value = 0.085
  star.quaternion.identity()
  // Keep the approaching dot distinguishable from the star field through
  // the thumbnail handoff. The halo fades as the terrain becomes readable.
  const glint = new Mesh(
    star.geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { tint: { value: new Color() }, strength: { value: 0 } },
      vertexShader: star.material.vertexShader,
      fragmentShader: `varying vec2 tex;
      uniform vec3 tint;
      uniform float strength;
      void main(){
        vec2 p=abs(tex-.5)*2.;
        float d=length(p);
        float halo=exp(-5.*d)+.35*exp(-32.*p.y-3.*p.x);
        gl_FragColor=vec4(tint,halo*strength*(1.-smoothstep(.7,1.,d)));
      }`,
    }),
  )
  glint.renderOrder = 3
  group.add(star, glint)
  const bodies = system.planets.map(({ body, mesh }) => {
    const proxy = mesh.clone()
    // Borrow geometry, ring children and preview textures from the map.
    // Keep projection, light and fade independent of the map's uniforms.
    proxy.material = mesh.material.clone()
    proxy.material.uniforms.day = mesh.material.uniforms.day
    proxy.material.uniforms.style = mesh.material.uniforms.style
    proxy.material.transparent = true
    const ring = proxy.children[0]
    if (ring instanceof Mesh) {
      ring.material = ring.material.clone()
      ring.material.uniforms.fade = proxy.material.uniforms.fade
    }
    proxy.renderOrder = 1
    group.add(proxy)
    return { body, mesh, orientation: mesh.quaternion.clone(), proxy, position: new Vector3() }
  })
  function start(from: PlanetId, to: PlanetId): Flight {
    for (const planet of bodies)
      planet.position.copy(planet.mesh.position).applyQuaternion(system.orbits.quaternion)
    const position = (id: PlanetId) =>
      id === system.starId ? origin : bodies.find((p) => p.body.destination === id)!.position
    glint.material.uniforms.tint.value
      .set(
        to === system.starId
          ? '#ffffff'
          : bodies.find((p) => p.body.destination === to)!.body.color,
      )
      .convertLinearToSRGB()
    return { from, to, route: makeRoute(position(from), position(to)), skip: false, loading: false }
  }
  const departure = new Vector3(),
    solar = new Vector3(),
    light = new Vector3()
  function prepareCamera(
    rig: PerspectiveCamera,
    camera: PerspectiveCamera,
    cruise: number,
    ms: number,
  ) {
    camera.copy(rig)
    camera.fov += 14 * cruise
    camera.far = 4000
    camera.updateProjectionMatrix()
    const uniforms = dust.material.uniforms
    uniforms.energy.value = cruise
    uniforms.time.value = ms * 0.001
    uniforms.aspect.value = camera.aspect
    dust.visible = cruise > 0
    return Math.tan((camera.fov * Math.PI) / 360)
  }
  // Translate across the saved silhouette, allowing for zoom and rings.
  function sweepPast(
    camera: PerspectiveCamera,
    from: PlanetId,
    tan: number,
    launch: number,
    hand: number,
  ) {
    const halfWidth = tan * camera.aspect
    const span =
      camera.position.length() * halfWidth +
      (definition(from).rings?.outer ?? 1) * Math.hypot(1, halfWidth)
    camera.translateX(hand * launch * span * 1.05)
    camera.translateY(launch * 0.65)
  }
  function depart(
    from: PlanetId,
    rig: PerspectiveCamera,
    camera: PerspectiveCamera,
    ms: number,
    { recover, launch, cruise }: ReturnType<typeof jumpFrame>,
  ) {
    const tan = prepareCamera(rig, camera, cruise, ms)
    // Ease into the exact parked orbit, then accelerate backwards and
    // sideways to clear the center for the oncoming tunnel.
    camera.position.multiplyScalar(1 + 85 * (1 - recover) ** 5 + launch)
    sweepPast(camera, from, tan, launch, 1)
    camera.updateMatrixWorld()
    const { offset, overview, sunScreen } = sky.uniforms
    const map = 1 - MathUtils.smoothstep(recover, 0, 1)
    overview.value = map
    departure.copy(rig.position).normalize()
    offset.value.set(
      MathUtils.lerp(0.1 * departure.x, 0.42, map) + 0.36 * launch + 0.11 * cruise,
      MathUtils.lerp(0.1 * departure.y, -0.24, map) + 0.12 * cruise,
    )
    if (from !== system.starId) sky.orbitSun(camera, sun, (1 - map) * (1 - launch))
    else sunScreen.value.set(0, 0, 0)
  }
  function draw(
    trip: Flight,
    ms: number,
    rig: PerspectiveCamera,
    camera: PerspectiveCamera,
    home: number,
    height: number,
  ) {
    const { route, from, to } = trip
    const f = flightFrame(ms)
    const spec = planets[to]
    const tan = prepareCamera(rig, camera, f.cruise, ms)
    const aspect = camera.aspect
    const departing = ms < releaseAt
    const distance = Math.hypot(1, Math.sqrt(home * home - 1) / f.size)
    if (departing) {
      sweepPast(camera, from, tan, f.launch, route.hand)
    } else {
      camera.position
        .copy(spec.eye)
        .applyAxisAngle(axis, -route.hand * 0.72 * f.turn)
        .multiplyScalar(distance)
      camera.lookAt(origin)
    }
    camera.updateMatrixWorld()
    group.visible = true
    group.position.copy(camera.position)
    group.quaternion.copy(camera.quaternion)
    // Off-axis composition during cruise. At arrival the view exactly
    // inherits the orbit camera's original projection, including safe areas.
    const sweep = MathUtils.smoothstep(ms, 1150, 2440)
    const offX = route.hand * (-0.22 + 0.58 * sweep) * (1 - f.approach)
    const offY = (0.19 - 0.4 * sweep) * (1 - f.approach)
    if (!departing) {
      camera.projectionMatrix.elements[8] -= offX
      camera.projectionMatrix.elements[9] -= offY
    }
    const { offset, overview, sunScreen } = sky.uniforms
    overview.value = 0
    departure.copy(rig.position).normalize().lerp(spec.eye, f.approach)
    offset.value.set(
      0.1 * departure.x + route.hand * (0.36 * f.launch + 0.11 * f.cruise) * (1 - f.approach),
      0.1 * departure.y + 0.12 * f.cruise,
    )
    if (departing && from !== system.starId) sky.orbitSun(camera, sun, 1 - f.launch)
    else sunScreen.value.set(0, 0, 0)
    // Compress all route depths by the same factor as the target. A body
    // behind the target must still be behind it as the camera brakes.
    const remaining = route.advance(f.path)
    const units = departing ? 1 : distance / Math.max(remaining, 0.01)
    route.project(origin, solar).multiplyScalar(units)
    // On a solar approach the distant disk is the destination itself. Match
    // its radius to the unit sphere before the detailed surface takes over.
    const solarTarget = to === system.starId
    star.visible = from !== system.starId && f.context > 0 && solar.z < -0.1
    if (solarTarget) {
      star.visible = f.context > 0 && f.detail < 1
      star.position.set(0, 0, -distance)
      star.scale.setScalar(
        2 / (star.geometry.parameters.width * star.material.uniforms.radius.value),
      )
      star.material.uniforms.fade.value = f.context * (1 - f.detail)
    } else if (star.visible) {
      star.position.copy(solar)
      // The borrowed map plane already spans 108 display units.
      star.scale.setScalar(Math.min(16 * units, -solar.z * 1.8) / star.geometry.parameters.width)
      star.material.uniforms.fade.value = f.context
    }
    if (departing && star.visible) {
      star.position.x -= star.position.z * tan * aspect * offX
      star.position.y -= star.position.z * tan * offY
    }
    const px = (2 * tan) / height
    glint.visible = !solarTarget && f.target > 0 && f.size < 0.21
    if (glint.visible) {
      glint.position.set(0, 0, -distance)
      glint.scale.setScalar(
        (distance * px * Math.max(66, height * 0.15)) / star.geometry.parameters.width,
      )
      glint.material.uniforms.strength.value =
        f.target * (1 - MathUtils.smoothstep(f.size, 0.035, 0.21)) * 0.78
    }
    for (const { body, orientation, proxy, position } of bodies) {
      const target = body.destination === to
      const alpha = target ? f.target * (1 - f.detail) : f.context
      proxy.visible = false
      if (body.destination === from || alpha <= 0) continue
      let radius = body.radius * 0.083 * units
      if (target) {
        // Overlay the lit thumbnail on the first detailed frames at the
        // same apparent diameter. A small shell avoids depth fighting.
        proxy.position.set(0, 0, -distance)
        proxy.quaternion.copy(camera.quaternion).invert().multiply(orientation)
        radius = 1.01
      } else {
        proxy.quaternion.copy(orientation)
        route.project(position, proxy.position).multiplyScalar(units)
        if (proxy.position.z >= -radius * 1.5) continue
        if (departing) {
          proxy.position.x -= proxy.position.z * tan * aspect * offX
          proxy.position.y -= proxy.position.z * tan * offY
        }
      }
      const unit = -proxy.position.z * px
      const pixels = radius / unit
      proxy.scale.setScalar(Math.max(radius, unit * (target ? 2.4 : 1.25)))
      const u = proxy.material.uniforms
      u.pointMix.value = 1 - MathUtils.smoothstep(pixels, 1.3, 5)
      u.fade.value = alpha
      u.lightDir.value.subVectors(solar, proxy.position).normalize()
      if (target)
        u.lightDir.value
          .lerp(light.copy(sun).transformDirection(camera.matrixWorldInverse), f.detail)
          .normalize()
      proxy.visible = true
    }
  }
  function hide() {
    group.visible = false
    dust.visible = false
  }
  function dispose() {
    group.removeFromParent()
    dust.removeFromParent()
    for (const { proxy } of bodies) {
      proxy.material.dispose()
      const ring = proxy.children[0]
      if (ring instanceof Mesh) ring.material.dispose()
    }
    star.material.dispose()
    glint.material.dispose()
    dust.geometry.dispose()
    dust.material.dispose()
  }
  return { start, draw, depart, hide, dispose }
}
