import { MathUtils, Mesh, PlaneGeometry, ShaderMaterial, type Texture } from 'three'
import { systems, type SystemId } from './sol'
import { isRedDwarf } from './planets'
import fragmentShader from './jump.frag.glsl?raw'

// The opaque part of the tunnel protects the switch between local scenes.
// Wait at the exit until the destination has rendered under full cover.
export const jumpDuration = 7000
export function jumpFrame(elapsed: number, ready: boolean, dissolve: boolean, skip: boolean) {
  const duration = dissolve ? 520 : jumpDuration
  const t = skip ? 1 : Math.min(1, elapsed / duration)
  const middle = dissolve ? 0.5 : 5 / 7
  const swap = t >= (dissolve ? 0.5 : 2 / 7)
  const ease = MathUtils.smoothstep
  const cover = dissolve
    ? ease(t, 0, 0.5) - ease(t, 0.5, 1)
    : ease(t, 0, 1.5 / 7) - ease(t, middle, 0.86)
  return {
    swap,
    hold: !ready && t >= middle,
    limit: duration * middle,
    cover: swap && !ready ? 1 : cover,
    zoom: dissolve ? 1 : 1 + 3.5 * (1 - ease(t, middle, 1)),
    lines: dissolve ? 1 : ease(t, 0.86, 1),
    arrived: ready && t >= 1,
  }
}
export function makeTunnel(galaxy: Texture) {
  const uniforms = {
    galaxy: { value: galaxy },
    aspect: { value: 1 },
    time: { value: 0 },
    fade: { value: 0 },
    red: { value: 0 },
  }
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: 'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  mesh.renderOrder = 100
  mesh.frustumCulled = false
  mesh.visible = false
  function draw(to: SystemId, time: number, cover: number, aspect: number) {
    mesh.visible = cover > 0
    uniforms.time.value = time / 1000
    uniforms.fade.value = cover
    uniforms.aspect.value = aspect
    uniforms.red.value = Number(isRedDwarf(systems[to].star.destination!))
  }
  return {
    mesh,
    draw,
    dispose() {
      mesh.removeFromParent()
      mesh.material.dispose()
      mesh.geometry.dispose()
    },
  }
}
