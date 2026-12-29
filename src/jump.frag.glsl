varying vec2 tex;
uniform float aspect,time,fade,red;
uniform sampler2D galaxy;
const float tau=6.2831853;
float hash(float x){return fract(sin(x*42.337)*1361.387);}

// Project layers of luminous dust along the line of travel. The depth
// coordinate wraps at the near plane, where the streaks have left the frame.
float dust(float a,float r,float count,float speed){
    float lane=floor(a*count);
    float x=fract(a*count)-.5;
    float z=fract(hash(lane)+time*speed*(.53+.6*hash(lane+41.)));
    float d=.072/(1.025-z);
    float along=(r-d)/(.003+.47*d*d);
    float width=.42/max(1.,r*13.);
    float filtered=max(width,min(.36,fwidth(a)*count*.82));
    float across=abs(x)/filtered;
    return exp(-across*across-along*along*1.8)*smoothstep(.04,.21,z)*sqrt(width/filtered);
}
void main(){
    vec2 p=(tex-.5)*vec2(aspect,1.)/min(1.,aspect);
    p-=vec2(.06*sin(time*1.17),.034*cos(time*1.45));
    float r=length(p);
    float a=atan(p.y,p.x+.00001)/tau+.5;
    float t=log(r+.026)-time*1.36;
    float u=a+.045*sin(t*.7)+.02*time;
    vec3 clouds=texture2D(galaxy,vec2(u*3.,.5+.18*sin(t*1.8))).rgb;
    float wisp=texture2D(galaxy,vec2(u*7.+.06*sin(t),.5+.09*cos(t*2.1))).r;
    float wind=pow(.5+.5*sin(4.*tau*u+.42*sin(u*7.*tau+t)+1.7*wisp),3.);
    float mist=(clouds.r*.84+.53*wisp+.04)*(.52+1.7*wind);
    vec3 tint=mix(vec3(.26,.34,1.),vec3(.2,.9,1.),wind);
    vec3 color=vec3(.017,.022,.108)+tint*mist+vec3(.26,.08,.54)*wind*.45;
    color+=vec3(.42,.8,1.)*dust(a,r,382.,.64)+vec3(1.,.92,.83)*dust(a+.41,r,167.,.78);
    color+=vec3(.24,.52,1.)*dust(a,r,713.,.42)*.7;
    vec3 goal=mix(vec3(1.,.71,.35),vec3(1.,.28,.11),red);
    color=mix(color,vec3(.22,.17,.64)+goal*.6,exp(-r*10.));
    color+=goal*(exp(-r*22.)*1.7+.62*exp(-abs(p.y)*275.-abs(p.x)*5.));
    color+=vec3(1.,.97,.91)*exp(-r*64.)*2.;
    gl_FragColor=vec4(color,fade);
}
