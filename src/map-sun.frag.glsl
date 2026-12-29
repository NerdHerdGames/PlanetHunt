varying vec2 tex;
uniform float fade,radius;
void main(){
    vec2 p=tex*2.-1.;
    float d=length(p);
    float h=max(0.,d-radius);
    // Broad streamers and finer rays taper into a soft aureole.
    float a=atan(p.y,p.x+.000001);
    float rays=.5+.5*sin(23.*a+2.4*sin(9.*a)+h*6.);
    rays*=.5+.5*sin(49.*a-h*13.);
    float plume=.7+.3*sin(5.*a+sin(6.*a));
    vec3 glow=vec3(1.,.31,.054)*(.34*exp(-h*5.)+.65*exp(-h*18.));
    glow+=vec3(1.,.54,.13)*(plume*(.28+.55*rays)*exp(-h*13.));
    glow+=vec3(1.,.82,.48)*.6*exp(-h*120.);
    // Keep the lens streak horizontal, even as the system turns.
    glow+=vec3(1.,.66,.27)*exp(-abs(p.y)*180.-abs(p.x)*3.1)*.76;
    glow+=vec3(1.,.4,.12)*exp(-abs(p.y)*37.-abs(p.x)*5.)*.32;
    // A tiny flight Sun uses this disk alone. On the map the opaque
    // photosphere in front of this plane supplies the visible surface.
    float edge=min(radius*.6,max(.002,fwidth(d)));
    glow=mix(vec3(1.,.92,.67),glow,smoothstep(radius-edge,radius+edge,d));
    #if defined(RED_STAR) || defined(ULTRACOOL_STAR)
    glow*=vec3(1.,.24,.34);
    #elif defined(WHITE_STAR)
    glow*=vec3(.94,1.44,2.8);
    #elif defined(AMBER_STAR)
    glow*=vec3(1.,.7,.48);
    #endif
    gl_FragColor=vec4(glow*(1.-smoothstep(.72,1.,d)),fade);
}
