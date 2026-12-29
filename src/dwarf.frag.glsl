varying vec2 tex;
varying vec3 n,pos,east;
uniform vec3 sun;
uniform sampler2D dayMap,terrain;
uniform float celebration;

void main(){
    vec3 normal=normalize(n);
    vec3 E=normalize(east-normal*dot(normal,east));
    vec3 bump=texture2D(terrain,tex).rgb*2.-1.;
    vec3 relief=normalize(normal+.82*(bump.x*E+bump.y*cross(normal,E)));
    float lit=dot(normal,sun);
    float light=sqrt(max(0.,dot(relief,sun)));
    float day=smoothstep(-.055,.06,lit);
    vec3 ice=texture2D(dayMap,tex).rgb;
    float accent=smoothstep(.6,.9,ice.g);
    #ifdef CERES
        // Occator's small salt deposits need extra contrast at tablet scale.
        float spot=1.-smoothstep(.004,.017,length((tex-vec2(.669,.612))*vec2(2.,1.)));
        ice+=spot*smoothstep(.58,.84,ice.g)*.55;
        accent=spot;
    #elif defined(PLUTO)
        ice*=vec3(1.1,1.06,1.04);
    #endif
    vec3 dark=vec3(.01,.018,.043)+ice*vec3(.17,.19,.22);
    vec3 color=mix(dark,ice*(.28+.89*light),day);
    float rim=1.-clamp(dot(normal,normalize(cameraPosition-pos)),0.,1.);
    #ifdef PLUTO
        color+=vec3(.22,.53,.96)*pow(rim,5.)*(.27+.46*day);
    #endif
    color+=vec3(.27,.43,.55)*celebration*(.43*accent+.6*pow(rim,3.));
    gl_FragColor=vec4(color,1.);
}
