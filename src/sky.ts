import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Texture,
  type PerspectiveCamera,
} from 'three'
import fragmentShader from './sky.frag.glsl?raw'

export function makeSky(galaxy: Texture) {
  const uniforms = {
    galaxy: { value: galaxy },
    scale: { value: new Vector2() },
    offset: { value: new Vector2() },
    sunScreen: { value: new Vector3() },
    overview: { value: 0 },
    redDwarf: { value: 0 },
  }
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: 'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -3
  const positions = [],
    sizes = []
  let seed = 1208
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 3200; i++) {
    positions.push(random() * 3 - 1.5, random() * 2 - 1, random())
    sizes.push(i < 34 ? 9 + random() * 13 : 1.2 + random() ** 5 * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('size', new Float32BufferAttribute(sizes, 1))
  const stars = new Points(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `attribute float size;
    uniform vec2 offset,scale;
    varying float tint,bright;
    void main(){
     vec2 p=mod(position.xy-offset*1.3+vec2(1.5,1.),vec2(3.,2.))-vec2(1.5,1.);
     gl_Position=vec4(2.*p/scale,.9999,1.);
     gl_PointSize=size;
     bright=step(8.,size);tint=position.z;
    }`,
      fragmentShader: `varying float tint,bright;
   void main(){
    vec2 p=abs(gl_PointCoord-.5)*2.;
    float r=length(p);
    float a=exp(-r*r*mix(3.,16.,bright));
    a+=bright*exp(-min(p.x,p.y)*22.)*max(0.,1.-r);
    gl_FragColor=vec4(mix(vec3(.56,.73,1.),vec3(1.,.95,.8),tint),a*(.42+.54*tint));
   }`,
    }),
  )
  stars.frustumCulled = false
  stars.renderOrder = -1
  function orbitSun(camera: PerspectiveCamera, sun: Vector3, opacity: number) {
    const { sunScreen, scale } = uniforms
    const disk = sunScreen.value.copy(sun).multiplyScalar(48).project(camera)
    disk.set(
      disk.x * 0.5 * scale.value.x,
      disk.y * 0.5 * scale.value.y,
      Number(disk.z < 1 && disk.z > 0) * opacity,
    )
  }
  return { sky, stars, uniforms, orbitSun }
}
