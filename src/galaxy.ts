import {
  AdditiveBlending,
  Group,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  TextureLoader,
  type Scene,
} from 'three'
import { makeMapStar } from './system'
import { definition } from './planets'
import { systems } from './sol'

// Sol and Proxima share one location at galactic scale. Turn that point
// with the disk, then separate the targets in screen space for little fingers.
export function galaxyLayout(width: number, height: number, yaw: number) {
  const tall = width / height <= 0.9
  const major = tall
    ? Math.min(height * 0.224, width * 0.41)
    : Math.min(width * 0.244, height * 0.51)
  const minor = tall ? width * 0.22 : Math.min(height * 0.216, width * 0.17)
  const tilt = tall ? 1.09 : 0.27
  const radius = Math.min(65, Math.max(25, Math.min(width, height) * 0.068))
  const halfGap = radius + 14
  const rise = radius * 0.55
  const center = height * (tall ? 0.55 : 0.522)
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  // Fit the entire path, so neither star stops moving at a screen edge.
  const font = Math.min(25, Math.max(15, Math.min(width, height) * 0.028))
  const top = tall ? Math.max(116, height * 0.19) : Math.max(68, height * 0.115)
  const margin = rise + radius + 10 + 2.2 * font
  const orbit = Math.min(
    1,
    (width / 2 - halfGap - radius - 14) / Math.hypot(major * cos, minor * sin),
    (center - top - margin) / Math.hypot(major * sin, minor * cos),
    (height - center - 52 - margin) / Math.hypot(major * sin, minor * cos),
  )
  const x = major * Math.cos(yaw) * orbit,
    y = minor * Math.sin(yaw) * orbit
  return {
    major,
    minor,
    tilt,
    center,
    radius,
    halfGap,
    rise,
    dx: -x * cos + y * sin,
    dy: -x * sin - y * cos,
  }
}

export function makeGalaxy(scene: Scene) {
  // One world unit per CSS pixel, so the rings follow the meshes exactly.
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 4000)
  camera.position.z = 2000
  const root = new Group()
  scene.add(root)
  const disk = new Group()
  const texture = new TextureLoader().load(import.meta.env.BASE_URL + 'textures/milky-way.webp')
  const spiral = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { art: { value: texture }, strength: { value: 0 } },
      vertexShader: `varying vec2 tex;
      void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 tex;
      uniform sampler2D art;
      uniform float strength;
      void main(){
        float edge=1.-smoothstep(.34,.5,length(tex-.5));
        gl_FragColor=vec4(texture2D(art,tex).rgb,edge*strength);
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
  let previousYaw = NaN,
    previousReveal = NaN
  function draw(width: number, height: number, yaw: number, time: number, reveal: number) {
    root.visible = true
    for (const { sun, spin } of stars) sun.rotation.y = yaw + time * 0.001 * spin
    if (
      camera.right === width &&
      camera.top === height &&
      yaw === previousYaw &&
      reveal === previousReveal
    )
      return
    camera.right = width
    camera.top = height
    camera.updateProjectionMatrix()
    previousYaw = yaw
    previousReveal = reveal
    const { major, minor, tilt, center, dx, dy, radius, halfGap, rise } = galaxyLayout(
      width,
      height,
      yaw,
    )
    root.position.set(width / 2, height - center, 0)
    const scale = 0.65 + 0.35 * reveal
    root.scale.setScalar(scale)
    disk.rotation.z = tilt
    disk.scale.set(major * 4.85, minor * 4.85, 1)
    spiral.rotation.z = yaw
    spiral.material.uniforms.strength.value = reveal * 0.88
    for (const { sun, corona, button, side } of stars) {
      const size = radius * (side < 0 ? 1 : 0.78)
      sun.position.set(dx + side * halfGap, dy + side * rise, 0)
      sun.scale.setScalar(size * reveal)
      corona.position.copy(sun.position)
      corona.scale.setScalar(
        (2 * sun.scale.x) /
          (corona.geometry.parameters.width * corona.material.uniforms.radius.value),
      )
      corona.material.uniforms.fade.value = reveal
      const x = width / 2 + sun.position.x * scale
      const y = center - sun.position.y * scale
      button.style.left = x + 'px'
      button.style.top = y + 'px'
      button.style.setProperty('--diameter', 2 * size * reveal * scale + 16 + 'px')
      // Allow space for the longer name near the edge of a narrow phone.
      if (side > 0)
        button.style.setProperty('--tag-shift', Math.max(82, Math.min(x, width - 82)) - x + 'px')
      button.classList.toggle('above', side > 0)
    }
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
  return { camera, draw, dispose }
}
