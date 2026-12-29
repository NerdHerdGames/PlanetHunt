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
import { systems } from './sol'
import blackHole from './black-hole.frag.glsl?raw'

// Sol and Proxima share one location at galactic scale. Turn that point
// with the disk, then separate the targets in screen space for little fingers.
export function galaxyLayout(width: number, height: number, yaw: number) {
  const tall = width / height <= 0.9
  const major = tall
    ? Math.min(height * 0.224, width * 0.41)
    : Math.min(width * 0.275, height * 0.54)
  const minor = tall ? width * 0.265 : Math.min(height * 0.242, width * 0.224)
  const tilt = tall ? 1.09 : 0.27
  const radius = Math.min(65, Math.max(20, Math.min(width, height) * 0.06))
  const halfGap = radius + 13
  const verticalRoom = MathUtils.smoothstep(height, 320, 460)
  const rise = radius * 0.55 * verticalRoom
  const shadow = radius * 0.92
  const center = height * (tall ? 0.55 : 0.522)
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  // Fit the entire path, so neither star stops moving at a screen edge.
  const font = Math.min(25, Math.max(15, Math.min(width, height) * 0.028))
  const top = tall ? Math.max(116, height * 0.19) : Math.max(68, height * 0.115)
  const margin = rise + radius + 8 + font * verticalRoom
  const orbitX = Math.min(
    1.15,
    (width / 2 - halfGap - radius - 9) / Math.hypot(major * cos, minor * sin),
  )
  const orbitY = Math.min(
    1.18,
    (Math.min(center - top, height - center - 52) - margin) / Math.hypot(major * sin, minor * cos),
  )
  const x = major * Math.cos(yaw),
    y = minor * Math.sin(yaw)
  return {
    major,
    minor,
    tilt,
    center,
    radius,
    font,
    shadow,
    halfGap,
    rise,
    dx: (-x * cos + y * sin) * orbitX,
    dy: (-x * sin - y * cos) * orbitY,
  }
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
  const stars = (['sol', 'proxima'] as const).map((id) => {
    const { sun, corona } = makeMapStar(id)
    const spec = definition(systems[id].star.destination!)
    sun.rotation.z = (spec.tiltDirection * spec.content.axialTilt * Math.PI) / 180
    root.add(sun, corona)
    return {
      sun,
      corona,
      spin: spec.spin,
      button: document.getElementById('to-' + id)!,
      side: id === 'sol' ? -1 : 1,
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
    const { major, minor, tilt, center, dx, dy, radius, halfGap, rise, shadow, font } =
      galaxyLayout(width, height, yaw)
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
    for (const { sun, corona, button, side } of stars) {
      const size = radius * (side < 0 ? 1 : 0.78)
      sun.position.set((dx + side * halfGap) * (1 + focus), (dy + side * rise) * (1 + focus), 0)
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
        name: side < 0 ? 'Sol' : width < 410 ? 'Proxima' : 'Proxima Centauri',
        button,
      })
    }
    // Place the longer star name first. The black hole's label has room
    // on either side of the disk as the stars pass above or below it.
    markers.reverse()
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
