varying vec2 tex;
varying vec3 n,pos,east;
uniform vec3 sun;
uniform sampler2D dayMap,terrain;
uniform float celebration;

void main(){
    vec3 normal=normalize(n);
    vec3 view=normalize(cameraPosition-pos);
    float lit=dot(normal,sun);
    float edge=1.-max(0.,dot(normal,view));
    vec3 E=normalize(east);
    vec3 bump=texture2D(terrain,tex).rgb*2.-1.;
    vec3 relief=normalize(normal+.92*(E*bump.x+cross(normal,E)*bump.y));
    vec3 rock=texture2D(dayMap,tex).rgb;
    #ifdef EXOPLANET
    float daylight=smoothstep(-.065,.08,lit);
    float light=sqrt(max(0.,dot(relief,sun)));
    vec3 day=rock*(.27+.92*light);
    vec3 night=vec3(.01,.016,.042)+rock*vec3(.12,.13,.19);
    vec3 color=mix(night,day,daylight);
    vec3 rim=vec3(1.,.61,.32);
    #if defined(FROST_WORLD) || defined(WET_WORLD)
    rim=vec3(.49,.8,1.);
    #elif defined(LAVA_WORLD)
    // The bright lava channels continue to emit light on the night side.
    color+=smoothstep(.44,.95,rock.r)*vec3(1.,.34,.038)*(.9+.12*sin(tex.x*630.));
    #endif
    color+=rim*pow(edge,3.)*(.085+.3*daylight+.6*celebration);
    #elif defined(PROXIMAD)
    // Imagined basalt and ochre highlands under a red dwarf.
    float daylight=smoothstep(-.05,.07,lit);
    float light=sqrt(max(0.,dot(relief,sun)));
    vec3 day=rock*vec3(1.12,.97,.9)*(.23+.93*light);
    vec3 night=vec3(.012,.012,.034)+rock*vec3(.11,.13,.19);
    vec3 color=mix(night,day,daylight);
    color+=vec3(1.,.48,.16)*pow(edge,4.)*(.1+.25*daylight+.52*celebration);
    #elif defined(AIRLESS)
    // Sunlit regolith with a narrow terminator and no atmospheric scattering.
    float albedo=clamp((rock.r-.46)*1.62+.54,.08,1.);
    float light=max(0.,dot(relief,sun));
    float daylight=smoothstep(-.035,.055,lit);
    vec3 day=albedo*vec3(1.08,1.02,.96)*(.22+.96*sqrt(light));
    vec3 night=vec3(.012,.018,.038)+albedo*vec3(.145,.16,.2);
    vec3 color=mix(night,day,daylight);
    color+=vec3(.23,.35,.44)*celebration*daylight*smoothstep(.63,.88,albedo);
    #else
    float ice=smoothstep(.57,.84,rock.b);
    rock=mix(rock*vec3(1.05,1.13,1.1),rock*vec3(.94,.98,1.),ice);
    float light=sqrt(max(0.,dot(relief,sun)));
    vec3 day=rock*(.25+.87*light);
    vec3 night=vec3(.013,.014,.037)+rock*vec3(.14,.13,.16);
    float daylight=smoothstep(-.12,.14,lit);
    vec3 color=mix(night,day,daylight);
    color+=vec3(1.,.34,.1)*.068*exp(-abs(lit)*13.);
    color+=vec3(1.,.54,.28)*pow(edge,3.)*(.11+.42*daylight);
    #ifdef PROXIMAB
    color*=vec3(1.12,.89,.87);
    color+=vec3(1.,.23,.09)*(.21+.5*celebration)*exp(-abs(lit)*22.);
    #else
    color+=vec3(.25,.62,1.)*ice*celebration*.4;
    #endif
    #endif
    gl_FragColor=vec4(color,1.);
}
