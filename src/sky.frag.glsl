varying vec2 tex;
uniform sampler2D galaxy;
uniform vec2 scale,offset;
uniform vec3 sunScreen;
uniform float overview,redDwarf;
void main(){
    vec2 p=(tex-.5)*scale;
    vec2 sky=p+offset;
    float a=.363-.28*overview;
    vec2 band=mat2(cos(a),sin(a),-sin(a),cos(a))*sky;
    vec2 uv=vec2(.49,.5)+band*vec2(.42,.72);
    vec3 milky=texture2D(galaxy,uv).rgb;
    float dust=texture2D(galaxy,vec2(.49,.48)+band*vec2(-.28,1.2)).r;
    vec3 tint=mix(vec3(.42,.54,1.),vec3(.92,.48,1.),smoothstep(-.65,.6,sky.x));
    vec3 color=vec3(.013,.022,.084)+vec3(.025,.035,.086)*exp(-dot(p,p)*1.7);
    tint=mix(tint,vec3(.45,.73,.98),overview*.65);
    color+=tint*(milky.r*1.46+milky.b*.6+dust*.44)*(1.+.72*overview);
    color+=vec3(.023,.052,.151)*exp(-abs(band.y)*3.);
    color*=1.-overview*.62*smoothstep(.02,.34,-band.y);
    color=mix(color,color*vec3(1.19,.65,.78)+vec3(.10,.012,.03)*exp(-dot(p,p)*3.),redDwarf);
    vec2 s=p-sunScreen.xy;
    float d=length(s);
    if(sunScreen.z>0.){
        float h=max(0.,d-.024);
        vec3 glow=vec3(1.,.46,.13)*(.16*exp(-h*5.)+.54*exp(-h*31.));
        glow+=vec3(1.,.79,.44)*(.72*exp(-h*128.)+.36*exp(-abs(s.y)*370.-abs(s.x)*8.));
        color+=sunScreen.z*vec3(1.,1.-redDwarf*.7,1.-redDwarf*.72)*mix(vec3(1.,.95,.79),glow,smoothstep(.022,.026,d));
    }
    gl_FragColor=vec4(color,1.);
}
