import {
  AdditiveBlending,
  Group,
  MathUtils,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  TextureLoader,
  type Scene,
} from 'three'
import { mapLabels } from './labels'
import { makeMapStar } from './system'
import { definition } from './planets'
import { systems, systemIds, type SystemId } from './sol'
import blackHole from './black-hole.frag.glsl?raw'

// Positions are schematic. Keep the two nearest systems together, with
// TRAPPIST-1 and 55 Cancri flanking them and the Kepler stars farther out.
const slots: Record<SystemId, number> = {
  sol: 0,
  proxima: 0,
  'trappist-1': 1,
  'kepler-186': 2,
  'kepler-90': 3,
  'kepler-452': 4,
  '55cancri': 5,
}

export function galaxyLayout(width: number, height: number, yaw: number) {
  const tall = width / height <= 0.9
  const major = tall
    ? Math.min(height * 0.224, width * 0.41)
    : Math.min(width * 0.275, height * 0.54)
  const minor = tall ? width * 0.265 : Math.min(height * 0.242, width * 0.224)
  const tilt = tall ? 1.09 : 0.27
  const short = Math.min(width, height)
  const radius = MathUtils.clamp(short * 0.044, 17, 45)
  const shadow = MathUtils.clamp(short * 0.054, 18, 56)
  const center = height * (tall ? 0.55 : 0.522)
  const font = short <= 350 || height <= 360 ? 12 : MathUtils.clamp(short * 0.024, 13, 22)
  const top = tall ? Math.max(116, height * 0.2) : Math.max(68, height * 0.115)
  const margin = Math.max(28, radius + 8) + 9
  const rx = Math.min(width * 0.37, width / 2 - margin)
  const ry = Math.max(
    height * 0.256,
    Math.min(height * 0.303, Math.min(center - top, height - center - 52) - margin),
  )
  const skew = tall ? 0.25 : height < 360 ? 0 : 0.32
  const angle = 2.73 - yaw
  // The length of a chord through the pair is twice the local tangent
  // length times sin(offset). Keep their touch rings separated on a turn.
  const tangent = Math.hypot(rx * Math.sin(angle), ry * Math.cos(angle - skew))
  const offset = Math.asin(Math.min(0.5, (margin - 3) / tangent))
  function position(id: SystemId) {
    const a =
      angle + (slots[id] * Math.PI) / 3 + (id === 'sol' ? offset : id === 'proxima' ? -offset : 0)
    return { x: rx * Math.cos(a), y: -ry * Math.sin(a - skew) }
  }
  return { major, minor, tilt, center, radius, font, shadow, position }
}

export function makeGalaxy(scene: Scene) {
  // One world unit per CSS pixel, so the rings follow the meshes exactly.
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 4000)
  camera.position.z = 2000
  const root = new Group()
  scene.add(root)
  const disk = new Group()
  const core = new Mesh(
    new PlaneGeometry(12, 12),
    new ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        inclination: { value: 0 },
        phase: { value: 0 },
        reveal: { value: 0 },
      },
      vertexShader: `varying vec2 point;
    void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: blackHole,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    }),
  )
  core.position.z = -10
  const coreButton = document.getElementById('sagittarius')!
  root.add(core)
  const texture = new TextureLoader().load(import.meta.env.BASE_URL + 'textures/milky-way.webp')
  const spiral = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { art: { value: texture }, strength: { value: 0 }, shadow: { value: 1 } },
      vertexShader: `varying vec2 tex,offset;
      void main(){
        tex=uv;
        offset=(modelViewMatrix*vec4(position,0.)).xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 tex,offset;
      uniform sampler2D art;
      uniform float strength,shadow;
      void main(){
        float edge=1.-smoothstep(.34,.5,length(tex-.5));
        float bend=min(1.,shadow*shadow/max(1.,dot(offset,offset)));
        gl_FragColor=vec4(texture2D(art,mix(tex,vec2(.5),bend)).rgb,edge*strength);
      }`,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  spiral.renderOrder = -2
  spiral.position.z = -100
  disk.add(spiral)
  root.add(disk)
  root.visible = false
  const stars = systemIds.map((id) => {
    const { sun, corona } = makeMapStar(id)
    const spec = definition(systems[id].star.destination!)
    sun.rotation.z = (spec.tiltDirection * spec.content.axialTilt * Math.PI) / 180
    root.add(sun, corona)
    return {
      sun,
      corona,
      spin: spec.spin,
      button: document.getElementById('to-' + id)!,
      id,
    }
  })
  let azimuth = 0,
    elevation = 0.17,
    previousYaw = NaN,
    previousFocus = NaN,
    previousReveal = NaN
  function turnCore(dx: number, dy: number) {
    azimuth += dx * 2
    elevation = MathUtils.clamp(elevation + dy * 1.5, 0.06, 1.52)
    previousFocus = NaN
  }
  function draw(
    width: number,
    height: number,
    yaw: number,
    time: number,
    reveal: number,
    focus: number,
  ) {
    root.visible = true
    const gas = core.material.uniforms
    gas.time.value = time * 0.001
    gas.phase.value = yaw + azimuth
    gas.inclination.value = MathUtils.lerp(0.19, elevation, focus)
    core.rotation.z = 0.23 + focus * (0.2 * Math.sin(azimuth) - 0.07)
    for (const { sun, spin } of stars) sun.rotation.y = yaw + time * 0.001 * spin
    if (
      camera.right === width &&
      camera.top === height &&
      yaw === previousYaw &&
      focus === previousFocus &&
      reveal === previousReveal
    )
      return
    camera.right = width
    camera.top = height
    camera.updateProjectionMatrix()
    previousYaw = yaw
    previousReveal = reveal
    previousFocus = focus
    const { major, minor, tilt, center, position, radius, shadow, font } = galaxyLayout(
      width,
      height,
      yaw,
    )
    root.position.set(width / 2, height - MathUtils.lerp(center, height * 0.535, focus), 0)
    const scale = 0.65 + 0.35 * reveal
    root.scale.setScalar(scale)
    // Pull back a little as the disk tilts towards a face-on view.
    const fit = MathUtils.smoothstep(elevation, 0.17, 1.4)
    const shadowSize = MathUtils.lerp(
      shadow,
      Math.min(height * (0.19 - 0.061 * fit), width * 0.18),
      focus,
    )
    core.scale.setScalar(shadowSize)
    gas.reveal.value = reveal
    spiral.visible = focus < 1
    const starScale = reveal * (1 - MathUtils.smoothstep(focus, 0, 0.35))
    for (const { sun, corona } of stars) sun.visible = corona.visible = starScale > 0
    if (focus === 1) return
    const markers = [
      {
        x: width / 2,
        y: center,
        radius: Math.max(28, (shadow * 1.325 + 4) * scale),
        name: 'Sagittarius A*',
        button: coreButton,
      },
    ]
    spiral.material.uniforms.shadow.value = shadowSize * scale
    disk.rotation.z = tilt
    const spread = 4.36 * (1 + focus * 2)
    disk.scale.set(major * spread, minor * spread, 1)
    spiral.rotation.z = yaw
    spiral.material.uniforms.strength.value = reveal * 0.88 * (1 - focus)
    for (const { sun, corona, button, id } of stars) {
      const { x, y } = position(id)
      const size =
        radius * (id === 'proxima' || id === 'trappist-1' ? 0.78 : id === 'kepler-186' ? 0.88 : 1)
      sun.position.set(x * (1 + focus), y * (1 + focus), 0)
      sun.scale.setScalar(size * starScale)
      corona.position.copy(sun.position)
      corona.scale.setScalar(
        (2 * sun.scale.x) /
          (corona.geometry.parameters.width * corona.material.uniforms.radius.value),
      )
      corona.material.uniforms.fade.value = starScale
      markers.push({
        x: width / 2 + sun.position.x * scale,
        y: center - sun.position.y * scale,
        radius: Math.max(28, size * reveal * scale + 8),
        name: id === 'sol' ? 'Sol' : systems[id].star.name,
        button,
      })
    }
    // Give the longest labels the first choice of open space.
    markers.sort((a, b) => b.name.length - a.name.length)
    const tags = mapLabels(markers, width, height, center, { font })
    markers.forEach(({ x, y, radius, button }, i) => {
      const tag = tags[i]
      button.style.left = x + 'px'
      button.style.top = y + 'px'
      button.style.setProperty('--diameter', 2 * radius + 'px')
      button.style.setProperty('--label-x', tag.x - x + 'px')
      button.style.setProperty('--label-y', tag.y - y + 'px')
      button.classList.toggle('above', tag.y < y)
    })
  }
  function dispose() {
    root.removeFromParent()
    texture.dispose()
    root.traverse((child) => {
      if (child instanceof Mesh) {
        child.material.dispose()
        child.geometry.dispose()
      }
    })
  }
  return { camera, draw, dispose, turnCore }
}
