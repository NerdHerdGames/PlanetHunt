varying vec2 tex;
varying vec3 n, pos, east;
varying vec3 localNormal;
void main(){
    localNormal=normal;
    tex=uv;
    n=mat3(modelMatrix)*normal;
    // Longitude stays defined even where the normal points straight up.
    float longitude=uv.x*6.28318530718;
    east=mat3(modelMatrix)*vec3(sin(longitude),0.,cos(longitude));
    pos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}
