varying vec3 surface;
varying vec2 tex;
uniform vec3 lightDir, base;
uniform sampler2D day;
uniform int style;
uniform float pointMix, fade;

float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
    vec2 f=fract(p),i=floor(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
    vec3 n=normalize(surface);
    float rim=pow(1.-max(n.z,0.),3.);
    vec3 albedo=base;
    if(style==1){
       albedo=texture2D(day,tex).rgb;
    }else if(style==2){
       float latitude=n.y+.16*n.x+.037*noise(n.xy*7.);
       float belt=sin(17.*latitude+.4)*.13+sin(44.*latitude)*.065;
       albedo+=vec3(.94,1.25,1.4)*(belt+.06*noise(vec2(n.x*8.,latitude*70.)));
       albedo=mix(albedo,vec3(.93,.44,.23),1.-smoothstep(.08,.18,length(vec2(n.x*.62,latitude)-vec2(-.19,-.32))));
    }else if(style==3){
       float latitude=n.y-.29*n.x;
       albedo*=.92+.055*sin(latitude*21.)+.045*sin(latitude*53.);
    }else if(style==4){
       albedo*=.93+.055*sin(15.*n.y+noise(n.xy*6.)*1.4);
    }else{
       albedo*=.76+.34*noise(n.xy*7.)+.17*noise(n.xy*24.);
    }
    float lambert=dot(lightDir,n);
    float fill=style==1?.5:.32;
    vec3 c=albedo*(fill+(1.14-fill)*sqrt(max(lambert,0.)))+vec3(.012,.02,.052);
    c+=rim*(base*(style==1?.56:.32)+vec3(.52,.34,.16)*smoothstep(-.3,.65,lambert));
    vec3 point=mix(base,vec3(1.),.52)*(.7+.5*n.z);
    gl_FragColor=vec4(mix(c,point,pointMix),fade);
}
