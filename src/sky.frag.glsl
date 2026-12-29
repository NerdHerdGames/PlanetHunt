varying vec2 tex;
uniform sampler2D galaxy;
uniform vec2 scale,offset;
uniform vec3 sunScreen;
uniform float overview;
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
    vec2 s=p-sunScreen.xy;
    float d=length(s);
    color+=sunScreen.z*(vec3(1.,.58,.25)*(.16*exp(-d*4.)+.74*exp(-d*25.)+.33*exp(-abs(s.y)*400.-abs(s.x)*7.))+
        vec3(1.,.92,.8)*(1.-smoothstep(.023,.028,d)+.56*exp(-d*46.)));
    gl_FragColor=vec4(color,1.);
}
