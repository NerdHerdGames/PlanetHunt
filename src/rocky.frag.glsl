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
    float ice=smoothstep(.57,.84,rock.b);
    rock=mix(rock*vec3(1.05,1.13,1.1),rock*vec3(.94,.98,1.),ice);
    float light=sqrt(max(0.,dot(relief,sun)));
    vec3 day=rock*(.25+.87*light);
    vec3 night=vec3(.013,.014,.037)+rock*vec3(.14,.13,.16);
    float daylight=smoothstep(-.12,.14,lit);
    vec3 color=mix(night,day,daylight);
    color+=vec3(1.,.34,.1)*.068*exp(-abs(lit)*13.);
    color+=vec3(1.,.54,.28)*pow(edge,3.)*(.11+.42*daylight);
    color+=vec3(.25,.62,1.)*ice*celebration*.4;
    gl_FragColor=vec4(color,1.);
}
