varying vec2 tex;
uniform float fade;
void main(){
 vec2 p=tex*2.-1.;
 float d=length(p);
 float radius=.078;
 float corona=sin(atan(p.y,p.x)*37.+d*19.)*.04+sin(atan(p.y,p.x)*61.)*.035;
 vec3 glow=vec3(1.,.32,.056)*(.46*exp(-d*5.)+1.28*exp(-d*13.)*(1.+corona));
 glow+=vec3(1.,.71,.24)*exp(-abs(d-radius)*40.)*.66;
 glow+=vec3(1.,.84,.51)*exp(-abs(p.y)*290.-abs(p.x)*2.4);
 glow+=vec3(1.,.45,.14)*exp(-abs(p.y)*53.-abs(p.x)*5.)*.5;
 vec3 disk=mix(vec3(1.,1.,.97),vec3(1.,.74,.25),pow(min(1.,d/radius),3.));
 glow=mix(glow,disk,1.-smoothstep(radius-.005,radius,d));
 gl_FragColor=vec4(glow*(1.-smoothstep(.74,1.,d)),fade);
}
