varying vec2 tex;
varying vec3 n,pos;
uniform vec3 sun,axis;
uniform sampler2D dayMap;
uniform float celebration;
#ifdef SATURN
uniform sampler2D ringMap;
uniform vec2 limits;
#endif
#if defined(JUPITER) || defined(NEPTUNE)
uniform vec3 storm;
varying vec3 localNormal;
#endif

void main(){
    vec3 normal=normalize(n);
    vec3 view=normalize(cameraPosition-pos);
    float lit=dot(normal,sun);
    float day=smoothstep(-.13,.15,lit);
    float rim=pow(1.-clamp(dot(normal,view),0.,1.),3.);
    vec3 clouds=texture2D(dayMap,tex).rgb;
    vec3 haze=vec3(1.,.76,.52);
    float accent=0.;
    #ifdef EXOPLANET
        haze=mix(clouds,vec3(.8,.91,1.),.52);
        accent=.3*smoothstep(.54,.9,clouds.g);
    #elif defined(JUPITER)
        clouds=(clouds-.57)*1.21+.57;
        // Accent the existing oval, preserving its fine cloud structure.
        vec3 delta=normalize(localNormal)-storm;
        float oval=length(vec2(length(delta.xz),delta.y*1.6));
        accent=1.-smoothstep(.10,.205,oval);
        clouds*=mix(vec3(1.),vec3(1.12,.58,.46),accent);
    #elif defined(SATURN)
        clouds=(clouds-.66)*1.3+.66;
        // Trace the ray to the Sun through the equatorial plane. The same
        // opacity strip draws the rings and the shadows of their gaps.
        float t=-dot(pos,axis)/dot(sun,axis);
        float radius=length(pos+t*sun);
        float u=(radius-limits.x)/(limits.y-limits.x);
        float shadow=texture2D(ringMap,vec2(clamp(u,0.,1.),.5)).a;
        if(t>0. && u>0. && u<1.)clouds*=1.-.57*shadow;
    #elif defined(URANUS)
        haze=vec3(.45,.96,1.);
        clouds*=vec3(.83,1.,1.);
        clouds+=.032*sin(tex.y*41.)+.009*sin(tex.y*145.);
        accent=smoothstep(.28,.48,abs(tex.y-.5));
    #elif defined(NEPTUNE)
        haze=vec3(.29,.72,1.);
        // Keep the Voyager-era markings with a lighter, more cyan cloud deck.
        float brightness=clouds.g;
        clouds=mix(clouds,vec3(.38,.84,.94),.26)+vec3(.04,.12,.04)*(brightness-.1);
        vec3 delta=normalize(localNormal)-storm;
        float oval=length(vec2(length(delta.xz),delta.y*2.1));
        float cloud=smoothstep(.34,.56,brightness);
        float spot=1.-smoothstep(.115,.29,oval);
        clouds*=1.-.45*spot*(1.-cloud);
        accent=cloud*spot;
    #endif
    float light=.28+.79*sqrt(max(lit,0.));
    vec3 night=vec3(.014,.017,.043)+clouds*(.14+.25*accent);
    vec3 color=mix(night,clouds*light,day);
    color+=haze*(rim*(.09+.39*day)+.054*exp(-abs(lit)*13.));
    color+=haze*celebration*(.24*accent+.16*rim);
    gl_FragColor=vec4(color,1.);
}
