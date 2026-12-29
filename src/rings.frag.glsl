varying vec3 offset;
varying vec2 plane;
uniform vec2 limits;
uniform sampler2D ringMap;
uniform vec3 sun;
uniform float fade,celebration;

// Integrate narrow bands over a pixel so distant rings don't shimmer.
float band(float r,float center,float width){
    float px=max(fwidth(r),.0001);
    float reach=max(px,width);
    return min(1.,width/px)*(1.-smoothstep(.2*reach,.8*reach,abs(r-center)));
}
void main(){
    float r=length(plane);
    float u=(r-limits.x)/(limits.y-limits.x);
    vec3 color;
    float opacity;
    #ifdef SATURN
        #ifdef PREVIEW
        color=vec3(1.,.87,.67);
        opacity=smoothstep(.03,.27,u)*smoothstep(.013,.046,abs(u-.68))*.8;
        #else
        vec4 strip=texture2D(ringMap,vec2(u,.5));
        color=strip.rgb*vec3(1.62,1.57,1.48)+vec3(.10,.09,.08);
        opacity=strip.a;
        #endif
    #elif defined(URANUS)
        color=vec3(.75,.93,1.);
        #ifdef PREVIEW
        opacity=band(r,1.92,.09)*.9;
        #else
        opacity=.75*band(r,2.,.018)+.55*band(r,1.88,.013)+.42*band(r,1.83,.009)
                +.5*band(r,1.76,.012)+.36*band(r,1.66,.01)+.09*band(r,1.89,.12);
        #endif
    #elif defined(HAUMEA)
        color=vec3(.94,.89,.83);
        opacity=.55;
    #elif defined(JUPITER)
        color=vec3(1.,.79,.62);
        opacity=.055*band(r,1.76,.082)+.025*band(r,1.59,.24);
    #else
        color=vec3(.6,.76,1.);
        opacity=.21*band(r,2.49,.009)+.115*band(r,2.13,.012)+.045*band(r,2.24,.09);
    #endif
    #ifndef PREVIEW
        // The planet eclipses the far side of the rings.
        float along=dot(offset,sun);
        float shadow=step(along,0.)*(1.-smoothstep(.96,1.04,length(offset-sun*along)));
        color*=1.-.78*shadow;
        color+=vec3(.24,.29,.34)*celebration;
    #endif
    gl_FragColor=vec4(color,opacity*fade);
}
