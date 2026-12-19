/* The picture: a real surgical lamp, cut in layers from one frame of the film, over the film's own scenes, relit as if it were their only light.
   WebGL2, no library. The hand, the notches, the words and the sound are in app.js. */
window.makeScene = (cv, im) => {
'use strict';
const gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) return null;
/* the lamp's geometry, measured on its 48 lenses: the dial is a shallow dish, its three rings lie at three depths. A point (x, y) of the dial at depth z is at H.(x, y, 1) + z.HZ in the shell's pixels */
const L = { w: 1544, h: 1232, H: [[427.499183, 81.9674, 840.828796], [-126.564978, 275.470722, 907.282347], [.023041, .101716, 1]], HZ: [-.011724, 9.383679, -.012448], r: [.4932, .7409, 1], z: [0, .4071, 1], moyeu: [688, 828, 348, 436], plateau: 1.16, cx: 840.83, cy: 907.28 };
const LED = [[8, 22.5], [16, 11.25], [24, 7.5]].flatMap(([n, o], k) => Array.from({ length: n }, (_, i) => { const t = (o + i * 360 / n) * Math.PI / 180; return [L.r[k] * Math.cos(t), L.r[k] * Math.sin(t), L.z[k], k === 1 ? i % 2 : k === 2 ? +(i % 3 === 0) : 0]; }));
const SET = LED.map((_, i) => i < 8 ? 0 : i < 24 ? 1 + i % 2 : 3 + i % 3);                  // six groups of eight, one lamp in each petal
const NL = LED.length, lum = .9;

/* ---------- programs ---------- */
const V0 = '#version 300 es\nprecision highp float;', F0 = V0 + 'out vec4 o;vec3 ton(vec3 c){c=max(c,0.);c=c*(1.+c*.16)/(1.+c*.62);return sqrt(clamp(c*1.2,0.,1.));}';
const prog = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, V0 + v], [gl.FRAGMENT_SHADER, F0 + f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h), s.slice(0, 200)); }); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
const QUAD = 'in vec2 a;', PLEIN = QUAD + 'void main(){gl_Position=vec4(a*2.-1.,0.,1.);}';

/* the scene under the lamp. A is there, B is the next one: between two notches the eight beams part, turn with the dial and open on B, then meet again in one pool */
const fond = prog(PLEIN, `
uniform sampler2D A,B,N;uniform vec4 ra,rb,pool;uniform vec2 res,bas,large;uniform float f,la,lb,t,brume,fin,yb;uniform vec4 fx[8];uniform float E[8];
vec3 vue(sampler2D s,vec4 r,vec2 p,float plein){vec2 u=(p-r.xy)*r.zw;float e=smoothstep(0.,.08,u.y)*smoothstep(0.,.08,1.-u.y)*smoothstep(-.02,.07,u.x)*smoothstep(-.02,.07,1.-u.x);vec3 c=texture(s,u).rgb;return c*c*mix(e,1.,plein);}
void main(){vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),d=(p-pool.xy)/pool.zw;float r=length(d),P=exp(-pow(max(r-.22,0.),2.)*1.9),cov=0.,h=0.,ea,eb,voile=0.;
if(f>0.&&f<1.&&fin<.5){float k=mix(24.,5.,smoothstep(.52,.95,f));for(int i=0;i<8;i++){vec2 c=(p-fx[i].zw)/pool.zw;cov+=E[i]*exp(-pow(dot(c,c)*k,1.5));}}
if(p.y<yb){float m=mix(1.,.45,sin(3.14159*f));for(int i=0;i<8;i++){vec2 v=fx[i].zw-fx[i].xy,w=p-fx[i].xy;float l=dot(v,v),s=dot(w,v)/l;if(s<-.05||s>1.1)continue;float q=w.x*v.y-w.y*v.x,e=mix(large.x,large.y*m,min(s,1.2));h+=E[i]*exp(-q*q/(l*e*e))*smoothstep(-.05,.16,s)*(1.-smoothstep(.20,1.10,s))*large.x/e;}}
if(fin>.5){
/* the end: the lamp goes up, so its pool widens, burns out from the middle and floods the room; then the room is there, without a shadow */
float u=smoothstep(0.,.50,f),g=smoothstep(.44,.56,f),w=smoothstep(.10,.60,f),e=.20+7.*w*w;ea=la*exp(-pow(max(r/(1.+4.5*u*u)-.22,0.),2.)*1.9)*(1.+8.*u*u)*(1.-g);eb=lb*g*(1.+2.6*(1.-smoothstep(.52,1.,f)));voile=1.7*w*exp(-r*r/(e*e))*exp(-pow(max(f-.50,0.)/.11,2.));}
else{
/* A goes dark first; then eight spots show B, grow and become one pool */
ea=la*P*pow(1.-smoothstep(0.,.40,f),1.3);eb=lb*(min(cov,1.15)*smoothstep(.34,.52,f)*(1.-smoothstep(.70,1.,f))+P*smoothstep(.60,1.,f));}
ea=max(0.,ea-.004);eb=max(0.,eb-.004);vec3 c=(ea>0.?vue(A,ra,p,0.)*ea:vec3(0.))+(eb>0.?vue(B,rb,p,fin)*eb:vec3(0.));
if(h>.001){float n=texture(N,p/res.y*.55+vec2(t*.004,-t*.011)).r*.6+texture(N,p/res.y*1.3+vec2(-t*.007,-t*.019)).r*.4;c+=brume*h*(.30+1.35*n)*vec3(.74,.88,1.08);}
c*=mix(1.,.05,smoothstep(bas.x,bas.y,p.y));c+=voile*vec3(1.,.995,.98);
float z=fract(sin(dot(gl_FragCoord.xy+fract(t*7.)*91.,vec2(12.9898,78.233)))*43758.5453)-.5;
o=vec4(ton(c*1.35)+z*(.012+.016*sqrt(clamp(c.g,0.,1.))),1.);}`);

/* the dial and what it carries: everything is placed by the same perspective */
const DIAL = 'uniform mat3 M;uniform vec3 Z;uniform float q;vec4 pose(vec3 v){vec3 c=M*vec3(v.xy,1.)+v.z*Z;return vec4(c.xy,0.,c.z);}vec2 tourne(vec2 v){float c=cos(q),s=sin(q);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}';
const plat = prog(DIAL + 'in vec3 a;out vec2 d;void main(){d=a.xy;gl_Position=pose(a);}', `
in vec2 d;uniform sampler2D T;uniform float q,lu,amb;uniform vec2 jour;
void main(){float c=cos(q),s=sin(q),r=length(d);vec2 e=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);vec3 k=texture(T,e/2.32+.5).rgb;k*=k;float an=atan(e.y,e.x),pt=(floor(an/.7853982)+.5)*.7853982+q;vec2 f=vec2(cos(pt),sin(pt));
float fa=.55+.75*pow(max(dot(f,jour),0.),3.)+.22*pow(max(dot(f,-jour),0.),2.);fa*=mix(.55,1.,smoothstep(.30,.62,r))*(1.-.35*smoothstep(1.,1.15,r));
o=vec4(ton(k*fa*(amb*vec3(.8,.92,1.1)+lu*.62)),1.);}`);
const led = prog(DIAL + 'in vec2 a;in vec4 i;in float l;uniform float g;out vec2 u;out float n,s;void main(){u=a;n=l;s=i.w;gl_Position=pose(vec3(tourne(i.xy)+(a*2.-1.)*g,i.z));}', `
in vec2 u;in float n,s;uniform sampler2D T;uniform float amb,lu;
void main(){vec2 v=clamp(u,.01,.99);vec4 e=texture(T,vec2((v.x+s)/3.,v.y)),x=texture(T,vec2((v.x+2.)/3.,v.y));e.rgb/=max(e.a,.01);x.rgb/=max(x.a,.01);
vec3 off=x.rgb*x.rgb*(amb*1.3+lu*.30),on=e.rgb*e.rgb;float k=dot(on,vec3(.33));on*=mix(vec3(1.),s>.5?vec3(.80,.95,1.18):vec3(1.08,1.,.90),.8)*(.45+k*k*1.9);
float al=mix(x.a,max(e.a,x.a),min(1.,n*3.));o=vec4(ton(mix(off,on*(.08+1.5*n),smoothstep(0.,.30,n)))*al,al);}`);
const halo = prog(DIAL + 'in vec2 a;in vec4 i;in float l;uniform float g;out vec2 u;out float n,s;void main(){u=a*2.-1.;n=l;s=i.w;gl_Position=l<.02?vec4(2.,2.,2.,1.):pose(vec3(tourne(i.xy)+u*g,i.z));}', `
in vec2 u;in float n,s;uniform float k;void main(){float r=length(u);if(r>1.)discard;float v=(exp(-r*r*9.)*.62+.11*pow(1.-r,2.))*n*k;o=vec4(mix(vec3(1.,.95,.86),vec3(.74,.90,1.),s)*v,0.);}`);
const rond = prog('in vec2 a;uniform vec4 b;out vec2 u;void main(){u=a*2.-1.;gl_Position=vec4(b.xy+u*b.zw,0.,1.);}', 'in vec2 u;uniform vec4 c;void main(){float r=length(u);if(r>1.)discard;o=vec4(c.rgb*(exp(-r*r*5.)*(1.-r)),0.)*c.a;}');
/* the shell and the hub: the photograph, lit by its own lamps near the glass, by the room elsewhere, by the scene's colour from below */
const piece = prog('in vec2 a;uniform vec4 b;uniform mat3 A;out vec2 u,P;void main(){u=a;P=b.xy+a*b.zw;vec3 c=A*vec3(P,1.);gl_Position=vec4(c.xy,0.,1.);}', `
in vec2 u,P;uniform sampler2D T;uniform mat3 Hi;uniform float lu,amb,moy;uniform vec3 reb;uniform vec2 axe;
void main(){vec4 c=texture(T,u);if(c.a<.004)discard;vec3 k=c.rgb/c.a;k*=k;vec3 h=Hi*vec3(P,1.);vec2 d=h.xy/h.z;float r=length(d),b=dot(P-vec2(840.8,907.3),axe)/300.;
float pres=exp(-max(r-1.08,0.)*5.2),sous=smoothstep(-.35,1.05,b);
vec3 l=amb*vec3(.78,.92,1.16)*(1.+.9*smoothstep(.2,-1.6,b))*mix(1.,.10,smoothstep(1.40,2.35,r));
l+=mix(lu*(pres*(.46+.66*sous)+.026)*vec3(1.,.985,.95),lu*(.20+.40*smoothstep(-.4,.9,b))*vec3(1.,.99,.96),moy);
l+=reb*(.10+sous)*mix(1.,.7,moy);
o=vec4(ton(k*l*1.5)*c.a,c.a);}`);

/* ---------- buffers ---------- */
const buf = (d, n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, n || gl.STATIC_DRAW); return b; };
const att = (p, n, b, s, st, of, dv) => { const l = gl.getAttribLocation(p, n); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, st || 0, of || 0); if (dv) gl.vertexAttribDivisor(l, dv); };
const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
const bq = buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), carre = [fond, rond, piece].map(p => vao(() => att(p.p, 'a', bq, 2)));
const prof = r => r <= L.r[0] ? L.z[0] : r <= L.r[1] ? L.z[1] * (r - L.r[0]) / (L.r[1] - L.r[0]) : r <= 1 ? L.z[1] + (1 - L.z[1]) * (r - L.r[1]) / (1 - L.r[1]) : 1 + (r - 1);
const disque = []; { const R = [0, .3, L.r[0], .62, L.r[1], .87, 1, L.plateau], n = 72, pt = (r, i) => [r * Math.cos(i * 2 * Math.PI / n), r * Math.sin(i * 2 * Math.PI / n), prof(r)]; for (let k = 1; k < R.length; k++) for (let i = 0; i < n; i++) { const a = pt(R[k - 1], i), b = pt(R[k], i), c = pt(R[k], i + 1), d = pt(R[k - 1], i + 1); disque.push(...a, ...b, ...c, ...a, ...c, ...d); } }
const bd = buf(new Float32Array(disque)), vd = vao(() => att(plat.p, 'a', bd, 3)), bi = buf(new Float32Array(LED.flat())), niv = new Float32Array(NL), bl = buf(niv, gl.DYNAMIC_DRAW), vl = [led, halo].map(p => vao(() => { att(p.p, 'a', bq, 2); att(p.p, 'i', bi, 4, 0, 0, 1); att(p.p, 'l', bl, 1, 0, 0, 1); }));

/* ---------- textures ---------- */
const tex = (e, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (e) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.alpha); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const w = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
const bruit = () => { const n = 128, d = new Uint8Array(n * n * 4), g = [4, 8, 16].map(k => Float32Array.from({ length: k * k }, Math.random)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; [4, 8, 16].forEach((k, j) => { const u = x / n * k, w = y / n * k, i = u | 0, l = w | 0, s = t => t * t * (3 - 2 * t), a = s(u - i), b = s(w - l), G = (p, q) => g[j][(q % k) * k + p % k]; v += [.55, .3, .15][j] * ((G(i, l) * (1 - a) + G(i + 1, l) * a) * (1 - b) + (G(i, l + 1) * (1 - a) + G(i + 1, l + 1) * a) * b); }); const p = (y * n + x) * 4; d[p] = d[p + 1] = d[p + 2] = v * 255; d[p + 3] = 255; } return new ImageData(new Uint8ClampedArray(d), n, n); };
const T = { corps: tex(im.corps, { alpha: 1, mip: 1 }), moyeu: tex(im.moyeu, { alpha: 1, mip: 1 }), plat: tex(im.plateau, { mip: 1 }), led: tex(im.lentilles, { alpha: 1 }), bruit: tex(bruit(), { rep: 1 }) };
const SC = Array.from({ length: 8 }, () => ({ t: tex(), w: 3, h: 4, ok: 0 }));                      // 0 the blank sheet, 1 to 6 the steps, 7 the end
function scene(k, e) { const s = SC[k]; gl.bindTexture(gl.TEXTURE_2D, s.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e); s.w = e.videoWidth || e.naturalWidth || e.width; s.h = e.videoHeight || e.naturalHeight || e.height; s.ok = 1; }

/* ---------- where things are ---------- */
const lay = {}; let W = 1, H = 1, D = 1;
const mul = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6])), col = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const inv = m => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v * k); };
const HL = L.H.flat(), H1 = HL.map((v, i) => i % 3 === 2 ? v + L.HZ[i / 3 | 0] : v), HiL = inv(H1);
function size(w, h, d) {
  W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); const up = lay.up = w / h < .9;
  lay.tilt = up ? .27 : .25; lay.ls = up ? Math.min(w * 1.05 / 1270, h * .00058) : Math.min(h * .70, w * .46) / 1270; lay.cx = w * (up ? .5 : .61); lay.cy = h * (up ? .245 : .25); lay.r = 446 * lay.ls;
  lay.px = w * (up ? .5 : .61); lay.py = h * (up ? .595 : .60); lay.prx = up ? w * .60 : h * .56; lay.pry = up ? h * .25 : h * .34;
}
/* lamp's pixels to the screen's (css px): turned by the tilt and the sway around the dial's centre */
function pose(sw, lift) { const t = lay.tilt + sw, c = Math.cos(t) * lay.ls, s = Math.sin(t) * lay.ls, x = lay.cx - sw * H * .10, y = lay.cy - lift; return [c, -s, x - c * L.cx + s * L.cy, s, c, y - s * L.cx - c * L.cy, 0, 0, 1]; }
const ECR = () => [2 / W, 0, -1, 0, -2 / H, 1, 0, 0, 1];
const place = (A, x, y, z) => { const X = [0, 3, 6].map((r, i) => HL[r] * x + HL[r + 1] * y + HL[r + 2] + z * L.HZ[i]), u = X[0] / X[2], v = X[1] / X[2]; return [A[0] * u + A[1] * v + A[2], A[3] * u + A[4] * v + A[5]]; };
function cadre(k, plein) {                                                                         // the place of a scene on the screen: x, y, 1/w, 1/h, in the canvas's pixels
  const s = SC[k], r = s.w / s.h, up = lay.up; let w, h, x, y;
  if (plein) { w = Math.max(W, H * r); h = w / r; x = (W - w) / 2; y = (H - h) / 2; }
  else if (up) { h = Math.max(W / r, (H - lay.py) * 2 * .86); w = h * r; x = lay.px - w / 2; y = lay.py - h / 2; }
  else { w = Math.max(W * 1.06, H * 1.06 * r); h = w / r; x = lay.px - w / 2; y = lay.py - h * .55; }
  return [x * D, y * D, 1 / (w * D), 1 / (h * D)];
}

/* ---------- one picture ---------- */
const lis = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TEINTE = [[1, .96, .9], [1, .97, .92], [.55, .42, .30], [.8, .56, .36], [.8, .9, .95], [.62, .55, .5], [.8, .8, .82], [.9, .9, .88]];
const tmp = new Float32Array(32), tE = new Float32Array(8);
function draw(st) {                                                                                // x the dial in notches (0 to 6, then 7 the end), q its angle, sw the sway, lv the 48 lamps, lift the lamp leaving, T the time
  const x = Math.max(0, Math.min(7, st.x)), k = Math.min(6, Math.floor(x)), raw = x - k, f = Math.max(0, Math.min(1, (raw - .10) / .80)), fin = x > 6 ? 1 : 0, A = pose(st.sw, st.lift || 0), E = ECR(), EA = mul(E, A);
  let lu = 0; for (let i = 0; i < NL; i++) { niv[i] = st.lv[i]; lu += st.lv[i]; } lu /= NL; gl.bindBuffer(gl.ARRAY_BUFFER, bl); gl.bufferSubData(gl.ARRAY_BUFFER, 0, niv);
  gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND);
  const prend = (n, t, u) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); };
  /* the scene and the beams */
  const px = (lay.px - st.sw * H * 1.1) * D, py = lay.py * D, sep = f > 0 && f < 1 ? .60 * Math.min(1, f / .30) * (1 - lis(.44, .88, f)) : 0, gr = .60 + .40 * Math.min(1, x), prx = lay.prx * gr, pry = lay.pry * gr, U = fond.u; gl.useProgram(fond.p); gl.bindVertexArray(carre[0]);
  for (let i = 0; i < 8; i++) { const t = (22.5 + 45 * i) * Math.PI / 180 + st.q, p = place(A, .76 * Math.cos(t), .76 * Math.sin(t), L.z[1]); tmp.set([p[0] * D, p[1] * D, px + prx * D * sep * Math.cos(t), py + pry * D * sep * Math.sin(t)], i * 4); let s = 0; for (let j = 0; j < 48; j++) if ((j < 8 ? j : j < 24 ? (j - 8) >> 1 : ((j - 24) / 3) | 0) === i) s += niv[j]; tE[i] = s / 6; }
  prend(0, SC[k].t, U.A); prend(1, SC[Math.min(7, k + 1)].t, U.B); prend(2, T.bruit, U.N);
  gl.uniform4fv(U.ra, cadre(k, false)); gl.uniform4fv(U.rb, cadre(Math.min(7, k + 1), fin)); gl.uniform4f(U.pool, px, py, prx * D, pry * D); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.f, f);
  const expo = n => n === 0 ? .58 : n === 7 ? 1 : .70 + .06 * n; gl.uniform1f(U.la, st.la ?? expo(k)); gl.uniform1f(U.lb, st.lb ?? expo(Math.min(7, k + 1))); gl.uniform1f(U.t, st.T); gl.uniform1f(U.fin, fin);
  gl.uniform1f(U.brume, (lay.up ? .085 : .075) * (1 - fin * f)); gl.uniform1f(U.yb, py + lay.pry * D * .55); gl.uniform4fv(U.fx, tmp); gl.uniform1fv(U.E, tE); gl.uniform2f(U.large, lay.ls * 150 * D, lay.prx * .62 * D);
  const b = S.bas, g = fin ? Math.min(1, f * 2.2) : 0; gl.uniform2f(U.bas, (b[0] + (H * 2 - b[0]) * g) * D, (b[1] + (H * 2.4 - b[1]) * g) * D); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  /* the lamp */
  const M = col(mul(EA, HL)), zz = L.HZ, Z = [0, 3, 6].map(r => EA[r] * zz[0] + EA[r + 1] * zz[1] + EA[r + 2] * zz[2]), amb = (st.amb ?? .082) + .01 * lu, q = st.q; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const dial = p => { gl.useProgram(p.p); gl.uniformMatrix3fv(p.u.M, false, M); gl.uniform3fv(p.u.Z, Z); gl.uniform1f(p.u.q, q); };
  dial(plat); gl.bindVertexArray(vd); prend(0, T.plat, plat.u.T); gl.uniform1f(plat.u.lu, lu); gl.uniform1f(plat.u.amb, amb); const j = -1.9 + st.sw * 9; gl.uniform2f(plat.u.jour, Math.cos(j), Math.sin(j)); gl.drawArrays(gl.TRIANGLES, 0, disque.length / 3);
  dial(led); gl.bindVertexArray(vl[0]); prend(0, T.led, led.u.T); gl.uniform1f(led.u.g, .118); gl.uniform1f(led.u.amb, amb); gl.uniform1f(led.u.lu, lu); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NL);
  const c0 = TEINTE[k], c1 = TEINTE[Math.min(7, k + 1)], reb = c0.map((v, i) => (v + (c1[i] - v) * f) * lu * .16);
  gl.useProgram(piece.p); gl.bindVertexArray(carre[2]); const Q = piece.u; gl.uniformMatrix3fv(Q.Hi, false, col(HiL)); gl.uniform1f(Q.lu, lu); gl.uniform1f(Q.amb, amb); gl.uniform3fv(Q.reb, reb); gl.uniform2f(Q.axe, Math.sin(lay.tilt), Math.cos(lay.tilt));
  gl.uniformMatrix3fv(Q.A, false, col(EA)); gl.uniform4f(Q.b, 0, 0, L.w, L.h); gl.uniform1f(Q.moy, 0); prend(0, T.corps, Q.T); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.blendFunc(gl.ONE, gl.ONE); dial(halo); gl.bindVertexArray(vl[1]); gl.uniform1f(halo.u.g, .36); gl.uniform1f(halo.u.k, .46 - .20 * lu); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(piece.p); gl.bindVertexArray(carre[2]); const m = L.moyeu, av = st.sw * 120; gl.uniform4f(Q.b, m[0] - av, m[1] + Math.abs(av) * .1, m[2], m[3]); gl.uniform1f(Q.moy, 1); prend(0, T.moyeu, Q.T); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  /* the glare of the whole dial */
  gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(rond.p); gl.bindVertexArray(carre[1]); const c = place(A, 0, .1, .4), R = lay.r; gl.uniform4f(rond.u.b, c[0] / W * 2 - 1, 1 - c[1] / H * 2, R * 2.5 / W * 2, R * 1.75 / H * 2); gl.uniform4f(rond.u.c, .80, .90, 1, (.26 - .13 * lu) * lu); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
const S = { size, draw, scene, lay, LED, SET, NL, bas: [0, 0], place: (x, y, z, sw = 0) => place(pose(sw, 0), x, y, z), vers: (x, y) => { const i = inv(mul(pose(0, 0), H1)), w = i[6] * x + i[7] * y + i[8]; return [(i[0] * x + i[1] * y + i[2]) / w, (i[3] * x + i[4] * y + i[5]) / w]; } };
return S;
};
