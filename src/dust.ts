import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
} from 'three'

// One draw call for nearby grains. Different depths and speeds give parallax
// while the distant stars move together. Each sliver tapers toward its tail.
export function makeDust(low: boolean) {
  const geometry = new BufferGeometry()
  let seed = 49
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const points = [],
    corners = []
  for (let i = 0; i < (low ? 90 : 180); i++) {
    const theta = rand() * Math.PI * 2,
      r = 0.04 + rand() * 0.88,
      z = rand()
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, 1],
    ]) {
      points.push(Math.sin(theta) * r, Math.cos(theta) * r, z)
      corners.push(x, y)
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(corners, 2))
  const uniforms = { time: { value: 0 }, energy: { value: 0 }, aspect: { value: 1 } }
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `uniform float time,energy,aspect;
    varying float light,edge;
    void main(){
      float z=fract(position.z+time*(.68+.42*position.z));
      vec2 p=position.xy/(1.25-z);
      vec2 axis=normalize(p);
      p-=axis*uv.y*(.006+energy*length(p)*.105);
      p+=vec2(-axis.y,axis.x)*uv.x*(.003+.0025*z);
      edge=uv.x;
      light=(1.-uv.y)*smoothstep(0.,.4,z)*(1.-smoothstep(.87,1.,z))*energy;
      gl_Position=vec4(p.x/aspect,p.y,.997,1.);
    }`,
      fragmentShader: `varying float light,edge;
    void main(){gl_FragColor=vec4(.62,.84,1.,light*.58*(1.-abs(edge)));}`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}
