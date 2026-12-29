varying vec2 tex;
varying vec3 n, pos, east;
void main(){
    tex=uv;
    n=mat3(modelMatrix)*normal;
    east=mat3(modelMatrix)*normalize(vec3(normal.z,0.,-normal.x));
    pos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}
