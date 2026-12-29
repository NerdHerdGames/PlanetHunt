varying vec3 pos;
uniform vec3 sun;
void main(){
   vec3 ray=normalize(pos-cameraPosition);
   vec3 nearest=cameraPosition-dot(ray,cameraPosition)*ray;
   float h=max(length(nearest)-1.,0.);
   float day=smoothstep(-.5,.8,dot(normalize(nearest),sun));
   #ifdef CORONA
   vec3 p=normalize(nearest);
   float threads=sin(p.x*74.+p.y*45.+sin(p.z*32.)*3.);
   float plumes=.5+.5*sin(23.*p.y+11.*p.x+5.*sin(7.*p.z));
   vec3 color=vec3(1.,.31,.055)*(.64*exp(-h*36.)+(.24+.11*threads)*plumes*exp(-h*13.));
   color+=vec3(1.,.78,.39)*.85*exp(-h*130.);
   #if defined(RED_STAR) || defined(ULTRACOOL_STAR)
   color*=vec3(1.4,.24,.47);
   #elif defined(WHITE_STAR)
   color*=vec3(.94,1.44,2.8);
   #elif defined(AMBER_STAR)
   color*=vec3(1.,.7,.48);
   #endif
   #elif defined(GOLDEN)
   vec3 color=vec3(1.,.72,.37)*(.09+.91*day)*(.83*exp(-h*75.)+.2*exp(-h*18.));
   #elif defined(DUSTY)
   vec3 color=vec3(1.,.54,.28)*(.17+.83*day)*(.64*exp(-h*113.)+.09*exp(-h*24.));
   #else
   vec3 light=mix(vec3(.12,.19,.71),vec3(.13,.57,1.),day);
   vec3 color=light*(.62*exp(-h*54.)+.19*exp(-h*14.))+
              vec3(.4,.72,.87)*day*exp(-h*185.);
   #endif
   gl_FragColor=vec4(color*(1.-smoothstep(.18,.28,h)),1.);
}
