import { DoubleSide, Mesh, RingGeometry, ShaderMaterial, type Texture, type Vector3 } from 'three'
import { definition, type PlanetId } from './planets'
import fragmentShader from './rings.frag.glsl?raw'

// Geometry is a child of the globe, inheriting tilt, orientation and visibility.
// The map and flyby share a lighter version without any close-up textures.
export function makeRings(
  id: PlanetId,
  detail?: { sun: Vector3; ringMap?: Texture; celebration: { value: number } },
) {
  const bounds = definition(id).rings
  if (!bounds || (!detail && !definition(id).framing)) return
  const mesh = new Mesh(
    new RingGeometry(bounds.inner, bounds.outer, detail ? 192 : 64),
    new ShaderMaterial({
      defines: { [id.toUpperCase()]: 1, ...(detail ? {} : { PREVIEW: 1 }) },
      uniforms: {
        ringMap: { value: detail?.ringMap },
        sun: { value: detail?.sun },
        limits: { value: [bounds.inner, bounds.outer] },
        fade: { value: 1 },
        celebration: detail?.celebration ?? { value: 0 },
      },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 offset;
        varying vec2 plane;
        void main(){
          plane=position.xy;
          offset=mat3(modelMatrix)*position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 4
  return mesh
}
