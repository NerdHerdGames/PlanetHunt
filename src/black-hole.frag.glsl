// Artist's impression of Sagittarius A*. Screen distances are in shadow radii.
// Project the gas analytically instead of marching each ray on a tablet.
varying vec2 point;
uniform float time, inclination, phase, reveal;

float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x + q.y)*q.z);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}

// Use circular coordinates to keep the filaments continuous across a full turn.
// Shear the flow into spirals, with smaller eddies in the hot inner gas.
float gas(float r, vec2 direction, float footprint) {
    float radial = log(r);
    float a = phase + time*.42 + 4.5*radial;
    vec2 flow = mat2(cos(a),-sin(a),sin(a),cos(a))*direction;
    vec2 uv = vec2(flow.x*4.7, radial*14.+flow.y*2.);
    float eddy = noise(uv*.54 + flow.yx*2.3 + time*.085);
    uv.y += 1.5*eddy + .26*noise(flow*16.+radial*32.);
    float coarse = .59*noise(uv) + .41*noise(uv*2.4+eddy);
    float fine = .58*noise(uv*5.6) + .42*noise(uv*13.3);
    // Suppress frequencies too small for the map and reduced resolutions.
    float n = mix(.5, coarse, .68*(1.-smoothstep(.01,.085,footprint)));
    n += .32*(fine-.5)*(1.-smoothstep(.002,.018,footprint));
    return .12 + 5.*n*n*n*(.4+eddy);
}

// A thin hot disk cooling towards its outskirts. Beaming brightens and
// blue-shifts the approaching side, leaving a dimmer copper trailing arc.
vec3 diskLight(float r, vec2 dir, float beam, float footprint) {
    if (r < 1.08 || r > 5.8) return vec3(0);
    float stream = gas(r,dir,footprint);
    float hot = smoothstep(1.08,1.28,r)*(1.-smoothstep(3.1,5.8,r));
    float heat = hot*stream*exp(-1.34*(r-1.31));
    float boost = 1.03-.64*beam;
    vec3 tint = mix(vec3(1.,.21,.047),vec3(1.,.78,.54),clamp(heat*.55-.26*beam,0.,1.));
    return tint*heat*3.3*boost*boost;
}

void main(){
    vec2 p = point;
    float b = max(.0001,length(p));
    float pixel = fwidth(b);
    vec2 n = p/b;
    float eye = sin(inclination);
    vec2 axis = vec2(n.x*eye, n.y);
    vec2 dir = axis/max(.0001,length(axis));
    float c = -dir.y*cos(inclination); // cosine of the angle to the observer
    float beam = dir.x*cos(inclination);

    // Invert an approximate Schwarzschild bending relation for the radius
    // where the ray meets the disk. The far side arches over the shadow.
    float k = .3849*(1.-c)*(1.-c);
    float r = 2.*b*b/max(.0001,k+sqrt(k*k+4.*b*b*(1.-c*c)));
    vec3 light = diskLight(r,dir,beam,fwidth(r)/max(1.,r));

    // Light arriving around the opposite side forms a compressed second
    // image. Fade into a narrow, pixel-filtered photon ring at the edge.
    float rim = abs(b-1.);
    float band = .052+.16*max(0.,c);
    float reverse = 1.08+(b-1.012)/band;
    light += diskLight(reverse,-dir,-beam,fwidth(reverse)/max(1.,reverse))*(.12+.6*max(0.,c));
    float line = max(.005,pixel*.58);
    float glow = exp(-rim*21.)*.54 + exp(-rim*5.)*.15;
    float ring = 2.3*exp(-rim/line)+glow;
    light += vec3(1.,.59,.26)*ring*(1.-.55*n.x);

    // Broad scattered light falls off into the original galaxy and sky.
    float edge = 1.-smoothstep(4.,5.9,b);
    float halo = exp(-abs(p.y)*2.-b*.78)*(1.-.5*n.x);
    float outside = smoothstep(.65,1.18,b);
    light += vec3(1.,.34,.089)*outside*(.77*halo+.23*exp(-abs(b-1.38)*2.3));
    light += vec3(.58,.26,.10)*exp(-abs(p.y+eye*1.7)*8. - max(0.,b-1.6)*.85)*(1.-eye);
    vec3 color = 1.-exp(-light);
    float extinction = 1.-smoothstep(1.17,3.1,b);
    float opacity = max(extinction,max(color.r,color.b));
    gl_FragColor = vec4(color,opacity)*edge*reveal;
}
