// The sea of the demo, computed live on the phone's graphics chip. Nothing here is filmed.
// 1. WATER  shallow water under gravity on a sloping beach (finite volumes, so that a wave keeps its steep front, stops where its
//           energy ends and runs back down by itself), with the piece and everything dug in the sand as ground it must go round.
// 2. FOAM   born where the water breaks, carried by the current, opening into lace as it ages. Its matter is cut from the picture of the beach (design/photo/foam.py).
// 3. LIGHT  that picture's own: a low sun over the sea, a blue sky everywhere else.
// Lengths are in picture widths: x across the beach, y from the open sea (0, the top of the phone's picture) to the dry sand (16/9).

const AS = 16 / 9, X0 = -.06, Y0 = -.36, X1 = 1.06, Y1 = 1.84;
const TURN = 2 / 3;                                              // the width of the square of foam, which then repeats
const RAFT = 4, RY = 13, RX = 15;                                // the foam's rafts in a width; a net of equal triangles, kept as a slanted table
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const float G = 9.0, SLOPE = .08, SHORE = .515;                 // gravity, the beach's slope, where the still sea stops
const vec4 D = vec4(${X0}, ${Y0}, ${X1}, ${Y1});
const vec2 SUN = vec2(.38, -.925);                              // towards the sun, seen from above
float bed(float y){ return (y - SHORE) * SLOPE; }
vec2 cellOf(vec2 p){ return (p - D.xy) / (D.zw - D.xy); }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=h1(i.x+i.y*57.), b=h1(i.x+1.+i.y*57.), c=h1(i.x+(i.y+1.)*57.), d=h1(i.x+1.+(i.y+1.)*57.); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
`;
const PIC = `uniform float turned; vec2 pic(vec2 b){ return turned > .5 ? 1.-b.yx : b; }   // from the beach to the picture: the wide screen sees it turned
`;
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0,1); }`;

// ---- one sweep of the water, along x or along y: MUSCL-Hancock, HLL fluxes, hydrostatic reconstruction (Audusse et al., 2004)
const SWEEP = COMMON + `
uniform sampler2D Q; uniform ivec2 N, ax; uniform float dt, dx, now; uniform vec2 pullg; uniform vec4 big[2], shape[2]; uniform vec3 lap;
out vec4 o; const float EPS = .0006;
float crest(vec4 w, vec4 s, float x){                           // a wave coming in from the open sea; its front is never a straight line
  if (w.x <= 0.) return 0.;
  float l = .10*sin(6.283*(x*.83+s.x)) + .055*sin(6.283*(x*1.9+s.y)) + .025*sin(6.283*(x*3.7+s.x*3.)), t = w.y - .12 - l + .9*(x-w.z)*(x-w.z)*w.w + s.w*(x-.5);      // s.w: the side it reaches first
  float e = smoothstep(0., .20, t) * (t < .42 ? 1. : exp(-(t-.42)/s.z));
  return w.x * e * (1. + .16*sin(6.283*(x*1.1+s.y)) + .10*sin(6.283*(x*2.7+s.x)));
}
float swell(float x){
  float s = crest(big[0], shape[0], x) + crest(big[1], shape[1], x);
  return s + lap.x * (.6*sin(now*1.31 + x*1.7 + lap.y) + .45*sin(now*2.07 - x*2.9 + lap.z) + .25*sin(now*3.3 + x*5.1));
}
vec4 at(int k){                                                  // a cell along the sweep: depth, speed along it, speed across, height of its surface
  ivec2 p = ivec2(gl_FragCoord.xy) + ax*k; float s = 1.;
  if (p.x < 0) { p.x = -1-p.x; s = -1.; } else if (p.x >= N.x) { p.x = 2*N.x-1-p.x; s = -1.; } else if (p.y >= N.y) { p.y = 2*N.y-1-p.y; s = -1.; }
  bool sea = p.y < 0; p.y = max(p.y, 0);
  vec4 q = texelFetch(Q, p, 0); float h = q.x, z = bed(D.y + (float(p.y)+.5)*dx) + q.w; vec2 u = q.yz * (2.*h/(h*h+max(h*h, EPS*EPS)));
  if (sea) {                                                     // the open sea: the swell comes in, and what runs back out leaves
    float d = -z, a = sqrt(G*d), c = sqrt(G*max(1e-4, d+swell(D.x + (float(p.x)+.5)*dx))), inw = 4.*c - 2.*a, outw = u.y - 2.*sqrt(G*h), cb = max(0., .25*(inw-outw));
    h = cb*cb/G; u = vec2(0., .5*(inw+outw));
  }
  return ax.x == 1 ? vec4(h, u.x*s, u.y, h+z) : vec4(h, u.y*s, u.x, h+z);
}
vec4 tilt(vec4 a, vec4 b, vec4 c){                               // the slope between neighbours, held back where it would overshoot or where the sand is dry
  if (min(a.x, min(b.x, c.x)) < EPS) return vec4(0.); vec4 l = b-a, r = c-b, s = l*r; return mix(vec4(0.), 2.*s/(l+r), greaterThan(s, vec4(0.)));
}
vec4 later(vec4 w, vec4 s){                                      // the same cell half a step later
  float k = .5*dt/dx, h = w.x - k*(w.y*s.x + w.x*s.y); return vec4(max(h, 0.), w.y - k*(w.y*s.y + G*s.w), w.z - k*w.y*s.z, w.w + h - w.x);
}
vec3 face(vec4 l, vec4 r, out float hl, out float hr){           // what crosses between two cells
  float z = max(l.w-l.x, r.w-r.x); hl = max(0., l.w-z); hr = max(0., r.w-z); if (hl+hr < 1e-7) return vec3(0.);
  float cl = sqrt(G*hl), cr = sqrt(G*hr), a = min(l.y-cl, r.y-cr), b = max(l.y+cl, r.y+cr);
  if (hl < 1e-7) { a = r.y-2.*cr; b = r.y+cr; } if (hr < 1e-7) { a = l.y-cl; b = l.y+2.*cl; }
  vec2 ul = vec2(hl, hl*l.y), ur = vec2(hr, hr*r.y), fl = vec2(ul.y, ul.y*l.y+.5*G*hl*hl), fr = vec2(ur.y, ur.y*r.y+.5*G*hr*hr);
  vec2 f = a >= 0. ? fl : b <= 0. ? fr : (b*fl - a*fr + a*b*(ur-ul))/(b-a); return vec3(f, f.x * (f.x > 0. ? l.z : r.z));
}
void main(){
  vec4 a = at(-2), b = at(-1), c = at(0), d = at(1), e = at(2), sb = tilt(a,b,c), sc = tilt(b,c,d), sd = tilt(c,d,e), w = later(c, sc);
  vec4 bl = later(b, sb)+.5*sb, br = w-.5*sc, dl = w+.5*sc, dr = later(d, sd)-.5*sd; float h1_, h2_, h3_, h4_;
  vec3 f = face(bl, br, h1_, h2_), g = face(dl, dr, h3_, h4_); float k = dt/dx, z = c.w-c.x;
  float h = c.x - k*(g.x-f.x);
  float m = c.x*c.y - k*((g.y + .5*G*(dl.x*dl.x-h3_*h3_)) - (f.y + .5*G*(br.x*br.x-h2_*h2_))) + k*.5*G*(dl.x+br.x)*((br.w-br.x)-(dl.w-dl.x));
  float n = c.x*c.z - k*(g.z-f.z);
  h = max(h, 0.); vec2 q = ax.x == 1 ? vec2(m, n) : vec2(n, m);
  if (ax.y == 1) {                                               // the sand holds the water back, all the more as it gets thin
    q += dt*h*pullg; float s = length(q)/max(h, 1e-4); q /= 1. + dt*(.011*s/max(h, 4e-4) + 2.5e-6/(h*h+1e-8));
    if (s > 2.6) q *= 2.6/s;
  }
  if (h < 2e-5) q = vec2(0.);
  o = vec4(h, q, texelFetch(Q, ivec2(gl_FragCoord.xy), 0).w);
}`;

// ---- once a picture: the hand in the water, what the sand drinks, and the ground as it is now. The piece stands in the water's way; the name is a
//      hollow that the water fills, and leaves last.
const TOUCH = COMMON + PIC + `
in vec2 v; out vec4 o; uniform sampler2D Q, J, K, R, T, Z; uniform float dt, show, floats; uniform vec3 tall, body; uniform vec4 hand, grip;
void main(){
  vec2 P = mix(D.xy, D.zw, v), b = vec2(P.x, P.y/${AS.toFixed(6)}); vec4 q = texelFetch(Q, ivec2(gl_FragCoord.xy), 0);
  float z = (n2(P*2.7)-.5)*.0085 + (n2(P*6.1+9.)-.5)*.0052;      // a beach is never quite flat: this is what gives the edge of the sea its lobes
  z += texture(R, v).r;
  if (b.x > 0. && b.x < 1. && b.y > 0. && b.y < 1.) {
    if (show < 1.) { vec3 j = texture(J, pic(b)).rgb; float lies = 1.-texture(T,v).w; z -= (1.-show)*tall.z*j.b*lies;
      if (floats > .5) { vec4 w = texelFetch(Z,ivec2(0),0); vec2 d = P-body.xy-w.xy; float k = cos(w.z), n = sin(w.z); d = body.xy+vec2(k*d.x+n*d.y, k*d.y-n*d.x); d.y /= ${AS.toFixed(6)}; j.r = texture(J, pic(d)).r; lies = 1.-w.w; }   // afloat, the shell no longer holds the water back
      z += (1.-show)*tall.x*j.r*lies; }
    if (show > 0.) { vec3 k = texture(K, pic(b)).rgb; z += show*(tall.y*k.r - tall.z*k.b); }
  }
  float h = q.x, y = bed(P.y); vec2 u = h > 1e-5 ? q.yz/h : vec2(0.);
  h = h > 1e-4 ? max(0., h + q.w - z) : 0.;                      // the ground has changed under the water: its surface has not
  h = max(0., h - dt*.0016*smoothstep(.0, .012, y)) * exp(-dt*7.*smoothstep(1.60, 1.80, P.y));   // above the sea's own level, the sand drinks; what runs past the picture is gone
  if (grip.x > 0.) {
    vec2 d = P - hand.xy; float w = exp(-dot(d,d)/(grip.w*grip.w)), in_ = smoothstep(.0002, .002, h);
    u = mix(u, hand.zw, (1.-exp(-dt*grip.x*w))*max(in_, grip.z > 0. ? 1. : 0.)); h += w*dt*grip.y*max(0., grip.z - h);
  }
  o = vec4(h, h*u, z);
}`;

// ---- what a finger digs: a groove with the sand pushed up on both sides. The water that runs over it smooths it out.
const SAND = COMMON + PIC + `in vec2 v; out vec4 o; uniform sampler2D R, S, J; uniform vec4 stroke[6]; uniform vec3 nib; uniform float dt, wipe;
void main(){
  vec2 z = textureLod(R,v,0.).xy, p = mix(D.xy,D.zw,v); vec4 s = textureLod(S,v,0.); z *= exp(-dt*(smoothstep(.0008,.005,s.x)*(.7+6.*length(s.yz))+wipe));
  if (nib.z > 0. && textureLod(J,pic(vec2(p.x,p.y/${AS.toFixed(6)})),0.).r < .08) { float d = 9.; for (int i=0;i<6;i++) if (float(i) < nib.z) { vec2 a = p-stroke[i].xy, b = stroke[i].zw-stroke[i].xy; d = min(d, length(a-b*clamp(dot(a,b)/max(dot(b,b),1e-7),0.,1.))/nib.x); }
    d *= 1.+.34*(n2(p*120.)-.5)+.30*(n2(p*47.+5.)-.5); float g = exp(-d*d*d*d*.8), up = (.20+.56*n2(p*74.+3.))*exp(-(d-1.62)*(d-1.62)*5.5);
    if (d < 1.12) z.x = min(z.x, -nib.y*g); else if (z.x > -.12*nib.y) z.x = max(z.x, nib.y*up); z.y = max(z.y, g); }
  o = vec4(z, 0., 1.);
}`;

// ---- the shell is light: the water lifts it, pushes it, turns it, and takes it back to sea. Two points hold its state: where it is (moved by x, y,
//      turned by, how much it floats) and how fast it goes. tied: the sea is only played with, so the shell rocks and settles near its place.
const BODY = COMMON + `out vec4 o; uniform sampler2D Z, S; uniform vec4 body; uniform float dt, tied;
void main(){
  vec4 a = texelFetch(Z,ivec2(0),0), b = texelFetch(Z,ivec2(1,0),0); vec2 c = body.xy+a.xy, u = vec2(0.); float d = 0., w = 0.; if (body.w > .5) { o = vec4(0.); return; }
  for (int k=0;k<9;k++) { vec2 r = k == 8 ? vec2(0.) : vec2(cos(float(k)*.7854),sin(float(k)*.7854))*body.z*.62; vec4 s = textureLod(S,cellOf(c+r),0.); float h = smoothstep(.0008,.006,s.x); d += s.x/9.; u += s.yz*h/9.; w += (r.x*s.z-r.y*s.y)*h/(8.*body.z*body.z*.38); }
  float back = smoothstep(.02,-.10,u.y)*smoothstep(.15,.6,b.w), lift = mix(smoothstep(.009,.021,d), smoothstep(.0004,.003,d), back); vec2 v = mix(b.xy, u, 1.-exp(-dt*lift*6.))*exp(-dt*10.*(1.-lift)); v -= dt*lift*mix(vec2(a.x*.8, 2.2)*back, a.xy*34., tied);   // the undertow
  if (c.y < .50 && b.w > .5 && tied < .5) v.y = min(v.y, -.30);               // once in the sea it goes out for good
  float turn = mix(b.z, w, 1.-exp(-dt*lift*3.))*exp(-dt*9.*(1.-lift)) - dt*tied*lift*a.z*9.;
  o = gl_FragCoord.x < 1. ? vec4(a.xy+dt*v, a.z+dt*turn, lift) : vec4(v, turn, max(b.w, lift));
}`;

// ---- the surface, finer and smooth: depth, speed, and the height of water or sand
const BLUR = `vec4 cubic(sampler2D s, vec2 uv){ vec2 N = vec2(textureSize(s,0)), x = uv*N-.5, i = floor(x), f = x-i, f2 = f*f, f3 = f2*f, w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (4.-6.*f2+3.*f3)/6., w3 = f3/6., w2 = 1.-w0-w1-w3, g0 = w0+w1, g1 = w2+w3, a = (i-.5+w1/g0)/N, b = (i+1.5+w3/g1)/N;
  return g0.y*(g0.x*textureLod(s,a,0.)+g1.x*textureLod(s,vec2(b.x,a.y),0.)) + g1.y*(g0.x*textureLod(s,vec2(a.x,b.y),0.)+g1.x*textureLod(s,b,0.)); }
`;
const READ = `vec4 w4(float f){ float g = 1.-f; return vec4(g*g*g, 4.-6.*f*f+3.*f*f*f, 4.-6.*g*g+3.*g*g*g, f*f*f)/6.; }   // the same smoothness, read point by point: many phones keep exact numbers but cannot blend them
vec4 water(vec2 uv){ ivec2 N = textureSize(Q,0); vec2 x = uv*vec2(N)-.5, i = floor(x), f = x-i; vec4 a = w4(f.x), b = w4(f.y), c = vec4(0.); for (int n=0;n<4;n++) for (int m=0;m<4;m++) c += a[m]*b[n]*texelFetch(Q, clamp(ivec2(i)+ivec2(m-1,n-1), ivec2(0), N-1), 0); return c; }
`;
const SURF = (soft) => COMMON + BLUR + `in vec2 v; out vec4 o; uniform sampler2D Q, T;
${soft ? 'vec4 water(vec2 uv){ return cubic(Q, uv); }\n' : READ}void main(){ vec4 q = water(v); float h = max(q.x,0.), F = textureLod(T,v,0.).x; o = vec4(h, q.yz*(2.*h/(h*h+max(h*h,1e-6))), h+q.w+bed(mix(D.y,D.w,v.y))+.012*min(F,1.1)*smoothstep(.0005,.005,h)); }`;

// ---- what light needs to know: how the surface leans, how far the edge of the water is, where the sun is hidden
const LEAN = COMMON + `in vec2 v; out vec4 o; uniform sampler2D S; uniform vec2 px;
void main(){
  float X = (textureLod(S,v+vec2(px.x,0.),0.).w-textureLod(S,v-vec2(px.x,0.),0.).w)/(2.*px.x*(D.z-D.x)), Y = (textureLod(S,v+vec2(0.,px.y),0.).w-textureLod(S,v-vec2(0.,px.y),0.).w)/(2.*px.y*(D.w-D.y));
  float wet = 0., dark = 0.; vec2 k = 1./(D.zw-D.xy); vec4 s = textureLod(S,v,0.);
  for (int i=0;i<8;i++) { float a = float(i)*.7854+.39; wet += smoothstep(.0003,.0010,textureLod(S,v+vec2(cos(a),sin(a))*((i&1)==1 ? .022 : .044)*k,0.).x); }
  for (int i=1;i<=11;i++) { float r = .007*float(i) + .0017*float(i*i); dark = max(dark, (textureLod(S,v+SUN*r*k,0.).w - s.w - r*.21)/(.005+r*.035)); }
  o = vec4(X, Y, wet/8., clamp(dark, 0., 1.));
}`;

// ---- the foam: what the water carries (foam, cloudiness) and what the sand remembers (wet, washed)
const CARRY = COMMON + `in vec2 v; out vec4 o; uniform sampler2D S, L, T; uniform float dt, fresh, bury; uniform vec2 px, seed;
vec2 born(vec2 v){                                               // how much foam is being made there: where water runs into slower water, and at an edge that goes forward
  vec4 s = textureLod(S,v,0.), a = textureLod(S,v+vec2(px.x,0.),0.), b = textureLod(S,v-vec2(px.x,0.),0.), c = textureLod(S,v+vec2(0.,px.y),0.), d = textureLod(S,v-vec2(0.,px.y),0.);
  float in_ = smoothstep(.0004,.0016,s.x), div = (a.y-b.y)/(2.*px.x*(D.z-D.x)) + (c.z-d.z)/(2.*px.y*(D.w-D.y)); vec2 u = s.yz*in_*1.06, gh = vec2(a.x-b.x,c.x-d.x);
  return vec2(max(0., -div-1.2)*smoothstep(.12,.50,length(u))*smoothstep(.002,.012,s.x)*mix(.25,1.,smoothstep(-.15,.15,u.y)), smoothstep(.99,.70,textureLod(L,v,0.).z)*in_*smoothstep(.06,.45,max(0., dot(u, -gh/(length(gh)+1e-6)))));
}
void main(){
  vec2 k = 1./(D.zw-D.xy); vec4 s = textureLod(S,v,0.), l = textureLod(L,v,0.); float in_ = smoothstep(.0004,.0016,s.x); vec2 u = s.yz*in_*1.06, from = v-u*dt*k; float y = mix(D.y,D.w,v.y);
  vec4 was = textureLod(T,v,0.), up = textureLod(T,from,0.); float F = up.x, C = up.y, go = length(u), rim = smoothstep(.99,.70,l.z)*in_;
  vec2 made = born(v), run = u*dt*k*min(1., .9*sqrt(G*s.x)/max(go,1e-4)); if (go > .2) made = (made + 2.*born(v+.333*run) + 2.*born(v+.667*run) + born(v+run))/6.;   // a front outruns its own water: what it tears lies all along its way, not in one stripe per picture
  float tear = made.x, edge = made.y;
  vec2 P = vec2(mix(D.x,D.z,v.x), y); float patch_ = .5+.5*sin(P.x*9.+3.*sin(P.y*7.+seed.x))*sin(P.y*8.+2.5*sin(P.x*6.+seed.y)+seed.x); F += dt*(tear*mix(.7,2.4,patch_) + edge*11.); C += dt*(tear*1.4 + edge*2.4 + in_*.30*smoothstep(.45,1.1,go));
  float calm = smoothstep(SHORE+.16,SHORE+.04,y), rest = calm*(.10 + .54*exp(-pow(max(0.,SHORE+.02-y)/.37, 3.)) + 1.5*rim*smoothstep(.0020,.0050,textureLod(S,v-vec2(0.,.05*k.y),0.).x)); F += dt*3.2*in_*max(0., rest-F);  // the edge of a resting sea always keeps its foam: an edge with deeper water right behind it, not the last film that drains off the sand
  F *= exp(-dt/mix(.45, mix(.75,2.1,patch_*patch_), in_)); C *= exp(-dt/.85);
  float W = max(in_, was.z - dt/mix(26., 9., smoothstep(.6,1.6,y))), E = min(1., was.w + dt*in_*bury*(1.2*go + 2.*C));
  o = vec4(min(F,1.5), min(C,1.5), W, fresh > .5 ? 0. : E);
}`;

// ---- the rafts: the beach is a net of points, and each remembers how far the current has carried what floats there.
//      Every raft moves whole, so the bubbles stay round; between two rafts the foam tears and knits again, as it does.
const DRIFT = COMMON + `in vec2 v; out vec4 o; uniform sampler2D S, O, T; uniform float dt;
void main(){ ivec2 i = ivec2(gl_FragCoord.xy); vec2 p = D.xy + vec2(float(i.x)-9.+.5*float(i.y), .866*float(i.y))/${RAFT}., c = cellOf(p), k = .035/(D.zw-D.xy);
  vec4 s = .4*textureLod(S,c,0.); for (int n=0;n<4;n++) s += .15*textureLod(S,c+k*vec2(n==0?1:n==1?-1:0, n==2?1:n==3?-1:0),0.);
  vec4 was = texelFetch(O,i,0); vec2 go = dt*s.yz*smoothstep(.0004,.003,s.x), a = was.xy+go; float F = textureLod(T,c,0.).x;
  a -= ${TURN.toFixed(6)}*floor(a/${TURN.toFixed(6)}+.5); a *= exp(-dt*mix(2.5, .10, smoothstep(.04,.25,F))); o = vec4(a, (was.zw+go)*exp(-dt*.7)); }`;

// ---- two pictures that repeat without a seam, put together once at the start.
//      The sea of the beach picture: the lace (how early its foam lets go: its rank; its light from the sky, from the sun), how it looks young, when it is one
//      whole sheet, and the open water.
const NOISE = `vec2 rnd(vec2 i, float s){ vec3 p = fract(vec3(i.xyx)*vec3(.1031,.1030,.0973)+s*.137); p += dot(p,p.yzx+33.33); return fract((p.xx+p.yz)*p.zy); }
float noise(vec2 u, vec2 n, float s){ vec2 p = u*n, i = floor(p), f = fract(p), w = f*f*f*(f*(f*6.-15.)+10.); vec4 g; for (int k=0;k<4;k++) { vec2 c = vec2(k&1,k>>1), r = rnd(mod(i+c,n),s); float a = 6.2832*r.x; g[k] = dot(vec2(cos(a),sin(a)), f-c); } return mix(mix(g.x,g.y,w.x),mix(g.z,g.w,w.x),w.y)*1.5; }
`;
const FOAM = COMMON + `uniform sampler2D A; uniform float low; out vec4 o; ivec2 n; float at(ivec2 q){ return texelFetch(A, ivec2(gl_FragCoord.xy)+q*n, 0).r; }
vec2 both(float a, float b){ a *= a*2.4; b *= b*6.; return vec2(sqrt(min(1.,length(vec2(a,.55*min(b,2.2)))/2.4)), sqrt(b/6.)); }   // what the sun lights, the sky lights too
void main(){ n = textureSize(A,0)/ivec2(2,3); o = low > .5 ? vec4(both(at(ivec2(0,2)), at(ivec2(1,2))), 0., 1.) : vec4(at(ivec2(0)), both(at(ivec2(1,0)), at(ivec2(0,1))), at(ivec2(1))); }`;
const RIPPLE = COMMON + NOISE + `in vec2 v; out vec4 o;
float rip(vec2 v){ vec2 r = v + .05*vec2(noise(v,vec2(5),21.),noise(v,vec2(5),22.)); return .44*(1.-abs(noise(r,vec2(9.,21.),11.))*2.) + .34*(1.-abs(noise(r,vec2(23.,51.),12.))*2.) + .22*(1.-abs(noise(r,vec2(61.,113.),13.))*2.); }
void main(){ const float e = 1./1024.; o = vec4(vec2(rip(v+vec2(e,0.))-rip(v-vec2(e,0.)), rip(v+vec2(0.,e))-rip(v-vec2(0.,e)))/(2.*e)/120.+.5, rip(v), 1.); }`;

// ---- the picture: sand, water, foam and light in one go. Dry sand costs almost nothing.
const SEE = COMMON + PIC + BLUR + `in vec2 v; out vec4 o; uniform sampler2D S, L, T, O, M, W, P, A, B, C, J, K, Z, R; uniform vec4 view; uniform vec3 body; uniform vec2 px; uniform float now, lod, lodr, lodg, show, floats, dug;
const float TURN = ${(1 / TURN).toFixed(6)}; const vec3 SKY = vec3(.066,.190,.300), GOLD = vec3(.80,.69,.46); const float LACE = .39;   // how much of the lace is foam in the picture
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
float grain(vec2 p){ vec3 q = fract(p.xyx*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 raft(ivec2 i){ vec4 o = texelFetch(O,i,0); if (float(i.y) > ${(RAFT * .70 / .866).toFixed(1)}) o.xy += floor(fract(vec2(i)*mat2(.618,.755,.570,.431))*4.)*${(TURN / 4).toFixed(6)}; return o; }   // past the resting sea, each raft shows another corner of the photograph
vec3 ground(vec2 b, float e){                                    // B: the bare sand; A, J: the piece that lies there and its relief; C, K: the one the wave leaves
  vec2 u = pic(b), p = vec2(b.x, b.y*${AS.toFixed(6)}); vec4 w = floats > .5 ? texelFetch(Z,ivec2(0),0) : vec4(0.); float gone = smoothstep(0.,.02,length(w.xy)+abs(w.z)*.2), low = max(0.,lodg-1.), lie = clamp(textureLod(P,p*1.7,lodr).z*2.-1.,0.,1.);
  vec3 c = textureLod(B,u,lodg).rgb;
  if (show < 1.) { vec3 j = textureLod(J,u,low).rgb; float k = j.g*(1.-smoothstep(.55,1.,show))*(1.-gone*(1.-smoothstep(body.z*1.04,body.z*1.17,length(p-body.xy)))); // the sea buries it: what stands highest goes last
    if (k > .004) c = mix(c, textureLod(A,u,lodg).rgb, k*(1.-smoothstep(0.,.35,e*1.35-j.r*.7-lie*.3))); }
  if (show > 0.) { vec3 j = textureLod(K,u,low).rgb; float k = j.g*smoothstep(0.,.35,show*1.35-1.+j.r*.7+lie*.3); if (k > .004) c = mix(c, textureLod(C,u,lodg).rgb, k); }   // and uncovers the next: what stands highest comes first
  c = lin(c); vec2 d = p-body.xy-w.xy;
  if (gone > 0. && dot(d,d) < body.z*body.z*1.5) {               // the shell where the water has brought it, with its shadow on the sand
    float k = cos(w.z), j = sin(w.z); vec2 q = body.xy+vec2(k*d.x+j*d.y, k*d.y-j*d.x), f = SUN*(.016+.020*w.w); f = vec2(k*f.x+j*f.y, k*f.y-j*f.x);
    vec4 m = vec4(1.,${(1 / AS).toFixed(6)},1.,${(1 / AS).toFixed(6)})*vec4(q, q+f); float at = smoothstep(.06,.30,textureLod(J,pic(m.xy),low).r)*smoothstep(-.05,.38,body.y+w.y), sh = smoothstep(0.,.35,textureLod(J,pic(m.zw),low+2.).r)*smoothstep(-.05,.38,body.y+w.y);
    c = mix(c*mix(vec3(1.),vec3(.30,.40,.50),sh*gone), lin(textureLod(A,pic(m.xy),lodg).rgb), at*gone);
  }
  return c;
}
vec3 groove(vec3 c, vec2 q){                                     // what a finger has dug, under a low sun: one side burns, the other is in the shade
  vec2 k = 1./vec2(textureSize(R,0)), z = textureLod(R,q,0.).xy; if (abs(z.x)+z.y < 1e-4) return c;
  vec2 g = vec2(textureLod(R,q+vec2(k.x,0.),0.).x-textureLod(R,q-vec2(k.x,0.),0.).x, textureLod(R,q+vec2(0.,k.y),0.).x-textureLod(R,q-vec2(0.,k.y),0.).x)/(2.*k*(D.zw-D.xy)); float h = 0.;
  for (int i=1;i<=4;i++) h = max(h, textureLod(R,q+SUN*.007*float(i)/(D.zw-D.xy),0.).x-z.x-.0019*float(i)); float f = max(0., .30-dot(g,SUN))/.30*(1.-.85*smoothstep(.0,.004,h));
  return c*(1.-.40*z.y)*(vec3(.34,.48,.60)+vec3(.74,.52,.34)*min(f,3.4));
}
void main(){
  vec2 u = vec2(v.x,1.-v.y)*view.xy+view.zw, b = turned > .5 ? 1.-u.yx : u, p = vec2(b.x, b.y*${AS.toFixed(6)}), c = cellOf(p);
  vec4 s = textureLod(S,c,0.), t = textureLod(T,c,0.), l, m = vec4(0.); bool water = s.x > .0002 || t.x > .03; l = water ? cubic(L,c) : textureLod(L,c,0.);
  float F = t.x, lip = smoothstep(.995,.88,l.z)*smoothstep(.25,.60,F); F += .85*lip; vec2 rip = vec2(0.), open_ = vec2(0.); vec4 o1;
  float th = 1.-(F < .6 ? LACE*pow(max(F,0.)/.6, 1.6) : mix(LACE, 1.05, (F-.6)/.55)), rank = 0., under = 0.;     // at .6 the lace is seen exactly as in the picture; under that it frays, over that it closes into a sheet
  if (water) {
    // the three rafts around this point, on a net of triangles
    vec2 r = (p-D.xy)*${RAFT}.; r.y /= .866; r.x -= .5*r.y; vec2 i = floor(r), f = r-i; bool far_ = f.x+f.y > 1.; ivec2 a1 = ivec2(far_ ? i+1. : i)+ivec2(9,0), a2 = ivec2(i)+ivec2(10,0), a3 = ivec2(i)+ivec2(9,1);
    vec3 w = far_ ? vec3(f.x+f.y-1., 1.-f.y, 1.-f.x) : vec3(1.-f.x-f.y, f.x, f.y), y = w;
    o1 = raft(a1); vec4 o2 = raft(a2), o3 = raft(a3), r1 = textureLod(M,(p-o1.xy)*TURN,lod), r2 = textureLod(M,(p-o2.xy)*TURN,lod), r3 = textureLod(M,(p-o3.xy)*TURN,lod);
    vec3 x = pow(max(y+(textureLod(P,p*1.7,lodr+2.).xyz-.5)*.45, .001), vec3(9.)); x /= dot(x,vec3(1.)); rank = clamp(.5 + dot(x, vec3(r1.x,r2.x,r3.x)-.5)/length(x), 0., 1.); m = r1*x.x+r2*x.y+r3*x.z;   // where two rafts meet the foam tears, it does not blur
    open_ = vec2(.35,.14); if (F < .60) open_ = mix(open_, textureLod(W,(p-o1.xy)*TURN,lod).xy*x.x + textureLod(W,(p-o2.xy)*TURN,lod).xy*x.y + textureLod(W,(p-o3.xy)*TURN,lod).xy*x.z, smoothstep(.60,.42,F));
    vec2 go = o1.zw*y.x+o2.zw*y.y+o3.zw*y.z; rip = (textureLod(P,p-go,lodr).xy + textureLod(P,p*vec2(.83,.91)+vec2(-.021,.034)*now,lodr).xy - 1.)*60.;
    under = smoothstep(th-.04, th+.10, textureLod(M, (p+SUN*.011-(y.x > y.y && y.x > y.z ? o1.xy : y.y > y.z ? o2.xy : o3.xy))*TURN, lod+1.).x)*smoothstep(.40,.75,max(y.x,max(y.y,y.z)));
  }
  vec2 g = vec2(dFdx(rank), -dFdy(rank))/(px*view.xy); g = turned > .5 ? -vec2(g.y, g.x/${AS.toFixed(6)}) : vec2(g.x, g.y/${AS.toFixed(6)});
  float lit = 1.-l.w, wet = t.z, in_ = water ? smoothstep(.0004,.0012,s.x - .0003*(m.w-.45)*smoothstep(.1,.6,F)) : 0.; vec2 lean = l.xy*in_, slope = rip*.0044*smoothstep(.001,.02,s.x)*(.80+.55*sin(p.x*6.3+2.*sin(p.y*4.1+now*.23))*sin(p.y*8.3-now*.31+1.7*sin(p.x*5.2)));
  vec2 bend = -(lean*.9+slope*.35)*min(s.x,.05)*1.6; vec3 sand = ground(b+bend*vec2(1.,${(1 / AS).toFixed(6)}), t.w); if (dug > .5) sand = groove(sand, c);
  // the sand: in the shadow of the wave only the sky lights it; wet, it is darker and mirrors a little of the sky
  float pale = smoothstep(.12,.45,max(sand.r,max(sand.g,sand.b))); sand *= mix(vec3(1.), mix(vec3(.35,.70,.93), vec3(.34,.47,.62), pale), l.w*.96);
  sand *= mix(vec3(1.), mix(vec3(.40,.62,.80), vec3(.60,.64,.68), pale), smoothstep(0.,.6,wet)); vec3 c0 = sand + vec3(.005,.011,.015)*smoothstep(.75,1.,wet)*(1.-in_);
  if (water) {
    float depth = s.x, sunny = .08+.92*smoothstep(.20,.84,b.x+.25*b.y-.025), facing = dot(-lean,SUN), play = dot(-(lean+slope*.45),SUN); vec3 N = normalize(vec3(-(lean*1.5+slope*.4), 1.));
    // the water: clear and thin near the edge, dark where it is deep, cloudy where it has just broken; what floats on it darkens the sand below
    vec3 w = sand*mix(.30,1.,smoothstep(SHORE-.30,SHORE+.02,p.y))*mix(.62,1.,pale)*(1.-.55*under*smoothstep(.1,.4,F))*exp(-depth*vec3(46.,30.,25.));   // the bed of the sea is darker than the beach
    float glare = smoothstep(.45,1.25,b.x*.75+(1.-b.y)*.55), isf = smoothstep(1.-LACE-.06, 1.-LACE+.06, rank); glare *= glare; m.yz *= m.yz*vec2(2.4,6.); open_ *= open_*vec2(2.4,6.);
    float near = smoothstep(.10,.40,F); vec2 calm = mix(open_, m.yz, near*(1.-isf)); calm *= sqrt(sqrt(calm)); w += (SKY*calm.x*mix(.30,.48,near)*(1.-.45*sunny)*clamp(1.-.9*play,.5,1.6) + GOLD*calm.y*.46*clamp(1.+3.*play,0.,2.4)*lit*sunny)*(1.-exp(-depth*150.));   // the water as it was photographed, between the strands
    w = mix(w, vec3(.052,.072,.078)*(.55+.75*lit*sunny), clamp(t.y,0.,1.)*smoothstep(.0015,.012,depth)*.80);
    float q = dot(N.xy, SUN), n = clamp(q*2.3-.13,0.,1.), k = clamp(q*1.9+.02,0.,1.); k *= k*k; k *= k*smoothstep(1.3,.6,q); // facets that face the sun mirror the burning horizon, the others the sky
    w += in_*(vec3(.0050,.0118,.0150)*mix(0.,2.2,smoothstep(.02,-.26,q)) + (sunny*.55+glare*1.8)*(vec3(.26,.195,.105)*n*n*mix(.35,1.,lit) + vec3(4.6,3.7,2.3)*k*k*lit*clamp(calm.y*3.+.06, .10, 1.5)));
    c0 = mix(c0, w, in_);
    // the foam: where its density is F, all that ranks over 1-F is still there; the edge of a sheet is a round lip
    float roll = smoothstep(.985,.90,l.z)*smoothstep(.25,.60,t.x)*in_, over = rank-th, e = clamp(length(g)*px.x*view.x*1.2, .010, .06), cov = smoothstep(-e, e, over)*mix(smoothstep(.05,.35,F), 1., in_);
    float rim = (1.-smoothstep(0.,.13,over))*(1.-roll), side = dot(-g,SUN)/(length(g)+.4), young = smoothstep(.62,1.10,F), r = m.w*2.2, z = clamp((l.z-.40)/.55,0.,1.), bub = 1.; if (roll > 0.) bub = clamp(m.w/max(textureLod(M,p*TURN-o1.xy*TURN,lod+4.5).w,.15), .25, 1.9);
    float whole = mix(smoothstep(0.,.22,over), 1., max(isf,young)); vec2 two = mix(m.yz, vec2(clamp(r*1.35,.35,2.4), smoothstep(.75,1.9,r)*3.0+.12)*(.45+.55*whole), max(1.-isf, young)); if (roll > 0.) two = mix(two, vec2(mix(1.,bub,.95), pow(bub,1.7))*vec2(.42+1.65*smoothstep(.10,.85,z), .05+.45*smoothstep(.05,.4,z)+1.2*smoothstep(.36,.80,z)), roll);   // the edge of a sheet is a round lip
    two *= vec2(clamp(1.-.9*facing,.55,1.25)*mix(1.,.80,rim*max(-side,0.)), clamp(1.+3.*facing,0.,2.6)*lit*sunny*(1.+rim*side*.5));
    vec3 fc = SKY*two.x*.54*(1.-.25*sunny) + GOLD*two.y*.50;
    c0 = mix(c0, max(fc, c0*.86), cov*mix(.80, 1., smoothstep(.2,.8,F))*mix(.55, 1., max(whole,roll)));   // thin foam never darkens what is under it
  }
  c0 *= 1. + (grain(gl_FragCoord.xy)-.5)*.05;
  o = vec4(pow(max(c0,0.), vec3(.4545)), 1.);
}`;

// ---- what the hand and the ear need to know (is there water here, how fast, how much foam), as a tiny picture read back a moment later
const FEEL = COMMON + `in vec2 v; out vec4 o; uniform sampler2D S, T;
void main(){ vec4 a = vec4(0.); for (int i=0;i<9;i++) { vec2 p = v+vec2(float(i%3)-1.,float(i/3)-1.)/vec2(84.,144.); vec4 s = textureLod(S,p,0.); float w = smoothstep(.0006,.003,s.x); a += vec4(w, w*length(s.yz)/2.5, w*textureLod(T,p,0.).x/1.5, 1.)/9.; } o = a; }`;

// ---- the stones flash, except where the water covers them
const GLINT = COMMON + PIC + `in vec3 s; uniform vec4 view; uniform float size; uniform sampler2D S; out float a;
void main(){ vec2 u = s.xy, b = pic(u), q = (u-view.zw)/view.xy; a = s.z*(1.-smoothstep(.0003,.0025,textureLod(S,cellOf(vec2(b.x,b.y*${AS.toFixed(6)})),0.).x)); gl_Position = vec4(q.x*2.-1.,1.-q.y*2.,0,1); gl_PointSize = size*(.55+.45*min(1.,a)); }`;
const STAR = `#version 300 es
precision mediump float; in float a; uniform vec3 tint; out vec4 o;
void main(){ vec2 d = abs(gl_PointCoord*2.-1.); float r = dot(d,d), f = exp(-r*34.)*1.2 + .50*exp(-d.x*30.-d.y*4.6) + .50*exp(-d.y*30.-d.x*4.6); f *= 1.-smoothstep(.55,1.,r); o = vec4(tint*f*a,0.); }`;

export function makeSea(gl, o = {}) {
  const NX = o.cells || 128, dx = (X1 - X0) / NX, NY = Math.round((Y1 - Y0) / dx), FX = NX * 2, FY = NY * 2;
  const full = gl.getExtension('EXT_color_buffer_float'), half = full || gl.getExtension('EXT_color_buffer_half_float'); if (!half) throw new Error('no float pictures');
  const fine = !!full && !o.half, soft = !fine || (gl.getExtension('OES_texture_float_linear') && !o.nearest); // fine: exact numbers. In half precision each step rounds a little water away
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const all = [], asked = [], prog = (fs, vs = VS, first = 'p') => { // asked for all at once: a phone compiles them side by side
    const p = gl.createProgram(), g = { p, u: {} }, S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.bindAttribLocation(p, 0, first); gl.linkProgram(p);
    asked.push(() => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(S.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)); for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); g.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type, a.size]; } }); return g;
  };
  const plain = (w, h, type = '16', f2 = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const [i, f, k] = type === '32' ? [gl.RGBA32F, gl.RGBA, gl.FLOAT] : type === '8' ? [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] : [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]; gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, k, null); for (const x of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${x}_FILTER`], f2); for (const x of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + x], gl.CLAMP_TO_EDGE); all.push(t); return t; };
  const target = (w, h, ...tex) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float target'); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { f, w, h, tex }; };
  const two = (make) => { let a = make(), b = make(); return { get now() { return a; }, get next() { return b; }, flip() { [a, b] = [b, a]; } }; };
  const run = (g, to, set) => {
    gl.useProgram(g.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); if (to) gl.viewport(0, 0, to.w, to.h); let unit = 0;
    for (const n in set) { const u = g.u[n]; if (!u) continue; const [at, type, size] = u, x = set[n];
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(at, unit++); } else if (type === gl.FLOAT) gl.uniform1f(at, x); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, x); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, x); else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, x); else if (type === gl.INT_VEC2) gl.uniform2iv(at, x); }
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const P = { sweep: prog(SWEEP), touch: prog(TOUCH), sand: prog(SAND), body: prog(BODY), surf: prog(SURF(soft)), lean: prog(LEAN), carry: prog(CARRY), drift: prog(DRIFT), foam: prog(FOAM), ripple: prog(RIPPLE), see: prog(SEE), feel: prog(FEEL), star: prog(STAR, GLINT, 's') }; asked.forEach((f) => f());
  const Q = two(() => target(NX, NY, plain(NX, NY, fine ? '32' : '16', soft ? gl.LINEAR : gl.NEAREST))), S = target(FX, FY, plain(FX, FY)), L = target(FX, FY, plain(FX, FY)), T = two(() => target(FX, FY, plain(FX, FY))), O = two(() => target(RX, RY, plain(RX, RY))), R = two(() => target(FX, FY, plain(FX, FY))), Z = two(() => target(2, 1, plain(2, 1)));
  const dot = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dot); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const once = (g, TN, set) => { const t = plain(TN, TN, '8'), f = target(TN, TN, t); run(g, f, set); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const x of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + x], gl.REPEAT); gl.deleteFramebuffer(f.f); return t; };
  const RN = 1024, ripple = once(P.ripple, RN, {}); let foam = dot, deep = dot, FN = 1;
  // the sea at rest: everything under its level is full
  { const f = new Float32Array(NX * NY * 4); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) f[(j * NX + i) * 4] = Math.max(0, -((Y0 + (j + .5) * dx - .515) * .08)); for (const q of [Q.now, Q.next]) { gl.bindTexture(gl.TEXTURE_2D, q.tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, fine ? gl.RGBA32F : gl.RGBA16F, NX, NY, 0, gl.RGBA, gl.FLOAT, f); } }

  const sea = { NX, NY, dx, fine, soft: !!soft, time: 0, waves: [[0, 0, .5, 0], [0, 0, .5, 0]], shape: [[0, 0, .5, 0], [0, 0, .5, 0]], lap: [.0045, 0, 2], pull: [0, 0], hand: [0, 0, 0, 0], grip: [0, 0, 0, .1], bury: 0, show: 0, tall: [0, 0, .006], here: dot, then: dot, none: dot, body: [.5, .84, .305], floats: false, tied: 1, strokes: [], nib: [.020, .015], wipe: 0, dug: 0, fresh: false };
  const rnd = o.random || Math.random;
  sea.wave = (a, x = .5, bend = 0, tail = .5, slant = 0) => { const i = sea.waves[0][0] > 0 && sea.waves[0][1] < 4 ? 1 : 0; sea.waves[i] = [a * (fine ? 1 : 1.25), 0, x, bend]; sea.shape[i] = [rnd(), rnd(), tail, slant]; };
  // floats: a shell that the water can carry lies there; back puts it where it was
  let back = true; sea.lay = (floats) => { sea.floats = floats; back = true; sea.fresh = true; };
  sea.step = (dt) => { // dt: the seconds that have passed
    gl.disable(gl.BLEND); sea.time += dt; for (const w of sea.waves) w[1] += dt; const turned = sea.turned ? 1 : 0, floats = sea.floats ? 1 : 0;
    const line = sea.strokes.splice(0, 6); if (line.length) sea.dug = 1; if (sea.dug) { run(P.sand, R.next, { R: R.now.tex[0], S: S.tex[0], J: sea.here, turned, stroke: [...line.flat(), ...Array(24 - 4 * line.length).fill(0)], nib: [...sea.nib, line.length], wipe: sea.wipe, dt }); R.flip(); }
    if (floats) { run(P.body, Z.next, { Z: Z.now.tex[0], S: S.tex[0], body: [...sea.body, back ? 1 : 0], tied: sea.tied, dt }); Z.flip(); back = false; }
    run(P.touch, Q.next, { Q: Q.now.tex[0], J: sea.here, K: sea.then, R: R.now.tex[0], T: T.now.tex[0], Z: Z.now.tex[0], dt, turned, show: sea.show, floats, tall: sea.tall, body: sea.body, hand: sea.hand, grip: sea.grip }); Q.flip();
    const fast = sea.waves.some((w) => w[0] > 0 && w[1] < 6) || sea.grip[0] > 0 ? 2.7 : 1.3 + 1.6 * Math.abs(sea.pull[0]), n = Math.max(1, Math.ceil(dt * fast / dx / (o.cfl || .85))), h = dt / n;
    const big = sea.waves.flat(), shape = sea.shape.flat(); for (let i = 0; i < n; i++) { big[1] = sea.waves[0][1] - dt + (i + 1) * h; big[5] = sea.waves[1][1] - dt + (i + 1) * h; // the wave rises at every small step: once a picture, it would come in as stairs
      for (const ax of i & 1 ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]]) { run(P.sweep, Q.next, { Q: Q.now.tex[0], N: [NX, NY], ax, dt: h, dx, now: sea.time + i * h, pullg: sea.pull, big, shape, lap: sea.lap }); Q.flip(); } }
    run(P.surf, S, { Q: Q.now.tex[0], T: T.now.tex[0] }); run(P.lean, L, { S: S.tex[0], px: [1 / FX, 1 / FY] });
    run(P.carry, T.next, { S: S.tex[0], L: L.tex[0], T: T.now.tex[0], dt, px: [1 / FX, 1 / FY], fresh: sea.fresh ? 1 : 0, bury: sea.bury, seed: [sea.shape[0][0] * 6.3, sea.shape[0][1] * 6.3] }); T.flip(); sea.fresh = false;
    run(P.drift, O.next, { S: S.tex[0], O: O.now.tex[0], T: T.now.tex[0], dt }); O.flip();
  };
  sea.draw = (view, w, h, pic) => { // view: the part of the picture on the screen (its size, its corner)
    const turned = sea.turned ? 1 : 0; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    run(P.see, null, { S: S.tex[0], L: L.tex[0], T: T.now.tex[0], O: O.now.tex[0], M: foam, W: deep, P: ripple, A: pic.a, B: pic.s, C: pic.b, view, px: [1 / w, 1 / h], turned, show: sea.show, J: sea.here, K: sea.then, Z: Z.now.tex[0], R: R.now.tex[0], body: sea.body, floats: sea.floats ? 1 : 0, dug: sea.dug, now: sea.time, lod: Math.max(0, Math.log2(FN / TURN * view[turned] / (turned ? h : w)) - .7), lodr: Math.max(0, Math.log2(RN * view[turned] / (turned ? h : w))), lodg: Math.max(0, Math.log2((pic.wide || 1152) * view[0] / w)) });
  };
  sea.skin = (atlas, size) => { FN = size; foam = once(P.foam, FN, { A: atlas, low: 0 }); deep = once(P.foam, FN, { A: atlas, low: 1 }); }; // the picture's foam, once it has come
  const glints = gl.createBuffer(); sea.glint = (view, list, size, tint) => { // list: where in the picture, how bright
    gl.useProgram(P.star.p); const u = P.star.u; gl.bindBuffer(gl.ARRAY_BUFFER, glints); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex[0]);
    gl.uniform1i(u.S[0], 0); gl.uniform4fv(u.view[0], view); gl.uniform1f(u.size[0], size); gl.uniform1f(u.turned[0], sea.turned ? 1 : 0); gl.uniform3fv(u.tint[0], tint); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, list.length / 3); gl.disable(gl.BLEND);
  };
  const PW = 28, PH = 48, felt = new Uint8Array(PW * PH * 4), small = target(PW, PH, plain(PW, PH, '8')), box = gl.createBuffer(); let post = null;
  sea.feel = () => { // never waits for the graphics chip: the answer comes a few pictures later, each one in a fresh box (Chrome complains about one used twice)
    if (post) { const s = gl.clientWaitSync(post, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(post); post = null; if (s === gl.WAIT_FAILED) return; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, felt); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); sea.felt = true; }
    run(P.feel, small, { S: S.tex[0], T: T.now.tex[0] }); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.bufferData(gl.PIXEL_PACK_BUFFER, felt.length, gl.STREAM_READ); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); post = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };
  const cell = (x, y) => 4 * (Math.min(PH - 1, Math.max(0, (y - Y0) / (Y1 - Y0) * PH | 0)) * PW + Math.min(PW - 1, Math.max(0, (x - X0) / (X1 - X0) * PW | 0)));
  sea.wet = (x, y) => (sea.felt ? felt[cell(x, y)] / 255 : y < .54 ? 1 : 0); // is there water there
  sea.stir = () => { let go = 0, foam = 0, n = 0; for (let y = .05; y < 1.75; y += .05) for (let x = .05; x < 1; x += .1, n++) { const i = cell(x, y); go += felt[i + 1]; foam += felt[i + 2]; } return [go / n / 255 * 2.5, foam / n / 255 * 1.5]; }; // how much the water that is seen moves, how much of it is foam
  sea.wait = () => { run(P.feel, small, { S: S.tex[0], T: T.now.tex[0] }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }; // for measuring: everything asked so far is done
  sea.drop = () => { for (const t of all) gl.deleteTexture(t); }; // too fine for this device: its memory is given back
  sea.peek = () => { const f = new Float32Array(NX * NY * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, Q.now.f); gl.readPixels(0, 0, NX, NY, gl.RGBA, gl.FLOAT, f); return f; };
  return sea;
}
