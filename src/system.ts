import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Quaternion,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  TextureLoader,
  type Texture,
  type Scene,
} from 'three'
import { makeRings } from './rings'
import { definition, sunspots, type PlanetId } from './planets'
import { mapLayout, systems, type SystemId } from './sol'
import { mapLabels } from './labels'
import bodyFragment from './map-body.frag.glsl?raw'
import sunFragment from './map-sun.frag.glsl?raw'
import surfaceFragment from './solar-surface.frag.glsl?raw'
import sphereVertex from './sphere.vert.glsl?raw'

const vertexShader = `
 varying vec2 tex;
 varying vec3 surface;
 void main(){
   tex=uv;
   surface=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`

function makeBelt(low: boolean) {
  let seed = 334
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const xyz = [],
    sizes = []
  for (let i = 0; i < (low ? 9000 : 22000); i++) {
    const angle = rand() * 2 * Math.PI
    const distance = 55 + (rand() + rand() + rand() - 1.5) * 4 + 0.65 * Math.sin(angle * 7)
    xyz.push(distance * Math.cos(angle), (rand() - 0.5) * 1.9, distance * Math.sin(angle))
    sizes.push(0.5 + rand() ** 4 * 1.6)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('size', new Float32BufferAttribute(sizes, 1))
  return new Points(
    geometry,
    new ShaderMaterial({
      uniforms: { density: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `attribute float size;
    uniform float density;
    varying float light;
    void main(){
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_PointSize=max(1.,size*density);
     light=(.09+.1*size)*min(1.,density*size);
    }`,
      fragmentShader: `varying float light;
    void main(){
     float a=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));
     gl_FragColor=vec4(.91,.78,.65,light*a);
    }`,
    }),
  )
}

// Both maps use these small procedural stars. Only the central star of
// the active system has an associated orbit scene.
export function makeMapStar(id: SystemId) {
  const red = id === 'proxima'
  const sun = new Mesh(
    new SphereGeometry(1, 48, 32),
    new ShaderMaterial({
      vertexShader: sphereVertex,
      fragmentShader: surfaceFragment,
      defines: { OVERVIEW: 1, ...(red ? { PROXIMA: 1 } : {}) },
      uniforms: { spots: { value: sunspots } },
    }),
  )
  const corona = new Mesh(
    new PlaneGeometry(108, 108),
    new ShaderMaterial({
      vertexShader,
      fragmentShader: sunFragment,
      defines: red ? { PROXIMA: 1 } : {},
      uniforms: { fade: { value: 1 }, radius: { value: 0.12 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  corona.renderOrder = 2
  return { sun, corona }
}

// During a jump validate the destination thumbnails under cover. A failed
// batch is never attached to the scene. Boot still allows optional previews.
export async function loadPreviews(id: SystemId) {
  const loader = new TextureLoader().setPath(import.meta.env.BASE_URL + 'textures/')
  const previews = new Map<string, Texture>()
  const results = await Promise.allSettled(
    systems[id].bodies
      .filter((body) => body.destination && body.kind !== 'star')
      .map(async (body) => {
        previews.set(body.id, await loader.loadAsync(body.id + '_preview.webp'))
      }),
  )
  if (results.some((result) => result.status === 'rejected')) {
    previews.forEach((t) => t.dispose())
    throw new Error('Missing system preview')
  }
  return previews
}

export function makeSystem(
  scene: Scene,
  low: boolean,
  markers: Map<PlanetId, HTMLElement>,
  id: SystemId,
  previews?: Map<string, Texture>,
) {
  const { star, bodies } = systems[id]
  const starId = star.destination!
  const red = id === 'proxima'
  // Rotate the surface separately so the corona always faces the camera.
  const map = new Group()
  const orbits = new Group()
  map.visible = false
  scene.add(map)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 700)
  const sphere = new SphereGeometry(1, 40, 24)
  const belt = red ? undefined : makeBelt(low)
  const fade = { value: 0 }
  const paths = new Group()
  const loader = new TextureLoader().setPath(import.meta.env.BASE_URL + 'textures/')
  const planets = bodies
    .filter((body) => body.kind !== 'star')
    .map((body) => {
      const angle = (body.degrees * Math.PI) / 180
      // Leave a colored sphere in place until its optional thumbnail decodes.
      const style = {
        value:
          ({ jupiter: 2, saturn: 3, uranus: 4, neptune: 4 } as Record<string, number>)[body.id] ??
          0,
      }
      const preview = body.destination
        ? (previews?.get(body.id) ??
          loader.load(body.id + '_preview.webp', () => {
            style.value = 1
          }))
        : null
      if (preview?.image) style.value = 1
      const shape = body.destination && definition(body.destination).shape
      const mesh = new Mesh(
        shape ? sphere.clone().scale(...shape) : sphere,
        new ShaderMaterial({
          vertexShader,
          fragmentShader: bodyFragment,
          transparent: true,
          uniforms: {
            day: { value: preview },
            pointMix: { value: 0 },
            fade: { value: 1 },
            style,
            base: { value: new Color(body.color).convertLinearToSRGB() },
            lightDir: { value: new Vector3() },
          },
        }),
      )
      mesh.position.set(body.band * Math.cos(angle), 0, body.band * Math.sin(angle))
      mesh.scale.setScalar(body.radius)
      const portrait = new Quaternion()
      if (body.destination) {
        const spec = definition(body.destination)
        mesh.rotation.set(0, spec.yaw, 0, 'ZXY')
        mesh.rotation[spec.tiltAxis ?? 'z'] =
          (spec.tiltDirection * spec.content.axialTilt * Math.PI) / 180
        const rings = makeRings(body.destination)
        if (rings) mesh.add(rings)
        // A tilted overhead map would otherwise show only poles in portrait.
        portrait
          .setFromRotationMatrix(
            new Matrix4().lookAt(spec.eye, new Vector3(), new Vector3(0, 1, 0)),
          )
          .invert()
          .multiply(mesh.quaternion)
      }
      // Render the globes after the orbit guides and dust, before their rings.
      mesh.renderOrder = 3
      orbits.add(mesh)
      if (body.kind === 'planet') {
        const path = new Mesh(
          new RingGeometry(body.band - 2, body.band + 2, 256),
          new ShaderMaterial({
            uniforms: { fade, radius: { value: body.band } },
            vertexShader,
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
            fragmentShader: `varying vec2 tex;
       uniform float radius,fade;
       void main(){
        float d=length(tex-.5)*2.*(radius+2.)-radius;
        float px=abs(d)/max(fwidth(d),.001);
        gl_FragColor=vec4(.35,.85,1.,fade*(.37*(1.-smoothstep(.06,1.,px))+.07*exp(-px)));
       }`,
          }),
        )
        path.rotation.x = -Math.PI / 2
        paths.add(path)
      }
      return {
        body,
        mesh,
        portrait,
        preview,
        marker: body.destination && markers.get(body.destination),
      }
    })
  const { sun, corona } = makeMapStar(id)
  orbits.add(paths)
  if (belt) orbits.add(belt)
  map.add(orbits, sun, corona)
  const sunMarker = markers.get(starId)!
  const solar = definition(starId)
  const spinAxis = new Vector3(0, 1, 0)
  const tilt = new Quaternion().setFromAxisAngle(
    new Vector3(0, 0, 1),
    (solar.content.axialTilt * Math.PI) / 180,
  )
  let width = 1,
    height = 1,
    center = 0.5,
    sunRing = 0,
    scale = 1
  const projected = new Vector3()
  let previousYaw = NaN
  function resize(w: number, h: number) {
    width = w
    height = h
    const layout = mapLayout(w, h, id)
    center = layout.center
    scale = layout.size
    previousYaw = NaN
    const offset = 320 * Math.cos(layout.tilt)
    camera.position.set(
      layout.tall ? offset : 0,
      320 * Math.sin(layout.tilt),
      layout.tall ? 0 : offset,
    )
    camera.lookAt(0, 0, 0)
    if (layout.tall) camera.rotateZ(-Math.PI / 2)
    camera.updateMatrixWorld()
    sun.scale.setScalar(layout.sunRadius / scale)
    sunRing = layout.sunRing
    sunMarker.style.setProperty('--diameter', 2 * sunRing + 'px')
    corona.scale.setScalar(
      (2 * sun.scale.x) /
        (corona.geometry.parameters.width * corona.material.uniforms.radius.value),
    )
    corona.quaternion.copy(camera.quaternion)
    for (const { marker, mesh, body } of planets) {
      if (!marker) continue
      mesh.scale.setScalar(body.radius * Math.max(1, Math.sqrt(4 / scale)))
      marker.style.setProperty('--diameter', Math.max(44, mesh.scale.x * scale * 2 + 18) + 'px')
    }
  }
  function draw(reveal: number, lines: number, pixelRatio: number, time: number) {
    // Follow the drag even in reduced motion. Keep the spin visible in a
    // top-down map by defining the solar axis relative to the camera.
    sun.quaternion
      .setFromAxisAngle(spinAxis, orbits.rotation.y + (time / 1000) * solar.spin)
      .premultiply(tilt)
      .premultiply(camera.quaternion)
    const extent = 1 / (scale * (0.015 + 0.985 * reveal))
    camera.left = (-width * extent) / 2
    camera.right = -camera.left
    camera.top = height * extent * center
    camera.bottom = camera.top - height * extent
    camera.updateProjectionMatrix()
    paths.visible = lines > 0
    fade.value = lines
    if (belt)
      belt.material.uniforms.density.value =
        Math.min(1.4, Math.max(0.77, scale * pixelRatio * 0.21)) * reveal
    if (reveal === 1 && previousYaw === orbits.rotation.y) return
    previousYaw = reveal === 1 ? orbits.rotation.y : NaN
    const targets = []
    for (const { mesh, marker, body, portrait } of planets) {
      mesh.material.uniforms.lightDir.value
        .copy(mesh.position)
        .negate()
        .applyQuaternion(orbits.quaternion)
        .transformDirection(camera.matrixWorldInverse)
      if (!marker) continue
      mesh.quaternion
        .copy(orbits.quaternion)
        .invert()
        .multiply(camera.quaternion)
        .multiply(portrait)
      if (reveal < 1) continue
      projected.copy(mesh.position).applyQuaternion(orbits.quaternion).project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      targets.push({
        marker,
        x,
        y,
        radius: Math.max(22, mesh.scale.x * scale + 9),
        name: body.name,
      })
    }
    if (reveal < 1) return
    // Reserve space for the central label before placing the inner planets.
    targets.unshift({
      marker: sunMarker,
      x: width / 2,
      y: center * height,
      radius: sunRing,
      name: star.name,
    })
    const labels = mapLabels(targets, width, height, center * height)
    targets.forEach(({ marker, x, y }, i) => {
      const label = labels[i]
      marker.style.left = x + 'px'
      marker.style.top = y + 'px'
      marker.style.setProperty('--label-x', label.x - x + 'px')
      marker.style.setProperty('--label-y', label.y - y + 'px')
      marker.style.setProperty('--label-width', 2 * label.w + 'px')
      marker.classList.toggle('above', label.y < y)
    })
  }
  function dispose() {
    const materials = new Set<ShaderMaterial>()
    const geometries = new Set<BufferGeometry>()
    map.traverse((child) => {
      if (child instanceof Mesh || child instanceof Points) {
        materials.add(child.material)
        geometries.add(child.geometry)
      }
    })
    materials.forEach((m) => m.dispose())
    geometries.forEach((g) => g.dispose())
    planets.forEach(({ preview }) => preview?.dispose())
    map.removeFromParent()
  }
  return { starId, id, root: map, orbits, camera, resize, draw, dispose, planets, corona }
}
