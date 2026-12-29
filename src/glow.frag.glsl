varying vec3 pos;
uniform vec3 sun;
void main(){
   vec3 ray=normalize(pos-cameraPosition);
   vec3 nearest=cameraPosition-dot(ray,cameraPosition)*ray;
   float h=max(length(nearest)-1.,0.);
   float day=smoothstep(-.5,.8,dot(normalize(nearest),sun));
   vec3 light=mix(vec3(.12,.19,.71),vec3(.13,.57,1.),day);
   vec3 color=light*(.62*exp(-h*54.)+.19*exp(-h*14.))+
              vec3(.4,.72,.87)*day*exp(-h*185.);
   gl_FragColor=vec4(color*(1.-smoothstep(.18,.28,h)),1.);
}
