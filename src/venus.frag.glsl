varying vec2 tex;
varying vec3 n,pos;
uniform vec3 sun;
uniform sampler2D dayMap;
uniform float celebration;

void main(){
    vec3 normal=normalize(n);
    float lit=dot(normal,sun);
    float rim=pow(1.-clamp(dot(normal,normalize(cameraPosition-pos)),0.,1.),3.);
    vec3 clouds=texture2D(dayMap,tex).rgb;
    vec3 cream=mix(clouds,vec3(1.,.96,.84),.24);
    float daylight=smoothstep(-.17,.19,lit);
    vec3 day=cream*(.37+.72*sqrt(max(lit,0.)));
    vec3 night=vec3(.025,.024,.06)+clouds*vec3(.099,.094,.105);
    vec3 color=mix(night,day,daylight);
    color+=vec3(1.,.54,.18)*.12*exp(-abs(lit)*10.);
    color+=vec3(1.,.83,.55)*rim*(.085+.49*daylight);
    color+=vec3(.19,.19,.24)*celebration*daylight;
    gl_FragColor=vec4(color,1.);
}
