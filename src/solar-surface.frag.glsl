varying vec3 localNormal,n,pos;
uniform vec3 spots[3];
uniform float drift,celebration;

// Sample on the unit sphere so there is no seam at the poles or date line.
float hash(vec3 p){
    p=fract(p*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float field(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec3 x=vec3(1.,0.,0.),y=x.zxy,z=x.yzx;
    return mix(
        mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
        mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
}
void main(){
    vec3 p=normalize(localNormal);
    float facing=clamp(dot(normalize(n),normalize(cameraPosition-pos)),0.,1.);
    float convection=field(p*5.);
    float grain=field(p*19.+convection);
    float heat=.52*convection+.48*grain;
    float size=.13;
    #ifndef OVERVIEW
        // Smaller cells break up into bright lanes at close range.
        float flow=field(p*36.+grain+drift*12.);
        float cells=field(p*93.+flow*1.8);
        #ifndef LOW
            cells=mix(cells,field(p*196.+cells*1.2),.42);
        #endif
        heat=.22*convection+.19*grain+.25*flow+.34*cells;
        heat=(heat-.5)*1.42+.46;
        size=.082;
    #endif
    vec3 disk=mix(vec3(.94,.21,.025),vec3(1.,.95,.58),smoothstep(.07,.86,heat));
    disk*=mix(vec3(1.,.58,.35),vec3(1.),smoothstep(.02,.82,facing));
    disk+=vec3(.05,.055,.09)*facing;

    // Three groups with dark cores and irregular, lighter penumbrae.
    float spot=2.;
    for(int i=0;i<3;i++){
        vec3 d=p-spots[i];
        float r=length(d);
        #ifndef OVERVIEW
            vec3 along=normalize(cross(vec3(0.,1.,0.),spots[i]));
            r=min(r,length(d-along*.143-vec3(0.,.041,0.))*1.57);
            r=min(r,length(d+along*.104+vec3(0.,.058,0.))*2.35);
        #endif
        spot=min(spot,r/size);
    }
    spot+=.58*(grain-.5);
    #ifndef OVERVIEW
        spot+=.6*(cells-.5);
        disk+=celebration*vec3(.45,.34,.08)*exp(-abs(spot-1.82)*4.);
    #endif
    #if defined(RED_STAR) || defined(ULTRACOOL_STAR)
    disk=vec3(.55+.56*heat,.028+.22*heat,.048+.095*heat);
    disk+=vec3(.38,.25,.08)*smoothstep(.45,.85,heat);
    disk*=.62+.38*facing;
    disk+=vec3(.52,.17,.06)*exp(-spot*.85);
    #ifdef ULTRACOOL_STAR
    disk*=vec3(.98,.65,.72);
    #endif
    disk=mix(disk,vec3(1.,.95,.69),1.-smoothstep(.28,.93,spot));
    #ifndef OVERVIEW
        disk+=vec3(1.,.65,.38)*celebration*exp(-abs(spot-1.82)*4.);
    #endif
    #else
    #ifdef WHITE_STAR
    disk=mix(disk,vec3(1.,.95,.89),.24+.34*heat);
    #elif defined(AMBER_STAR)
    disk*=vec3(1.,.8,.61);
    #elif defined(GOLD_STAR)
    disk=mix(disk,vec3(1.,.89,.5),.25);
    #endif
    disk=mix(disk,vec3(.63,.19,.045)*(.7+grain),1.-smoothstep(.7,1.32,spot));
    disk=mix(disk,vec3(.17,.042,.024),1.-smoothstep(.38,.76,spot));
    #endif
    gl_FragColor=vec4(disk,1.);
}
