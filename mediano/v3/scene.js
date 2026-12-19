/* The room, its light, and the lamp that hangs in front of it. WebGL2, no library.
   The room is a film shot by a camera that never moves, one piece for each notch. The lamp is a 3D model rendered at six angles,
   sixty degrees apart in all; its face is a plane, so a turn of that plane carries each render to the next one without a jump.
   Two renders for each angle: what the room puts on the lamp, and what its own light does. The page adds them, module by module. */
window.makeScene = (cv, im) => {
'use strict';
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
const TAU = Math.PI * 2, PAS = TAU / 6, CLES = 6, C = Math.cos(.3 * Math.PI), S = Math.sin(.3 * Math.PI), D = 3.65, Z0 = .03, LARG = 2.16, TETE = [.86, -.76], BRAS = [1.42, -.34], BORD = .912;      // the camera of design/tools/v3/lampe.py
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* 3 x 3 matrices, row by row */
const mul = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]));
const inv = m => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, E = d * h - e * g, k = 1 / (a * A + b * B + c * E); return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, E * k, (b * g - a * h) * k, (a * e - b * d) * k]; };
const vers = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
const cadre = ([h, b]) => [1 / LARG, 0, .5, 0, -1 / (h - b), h / (h - b), 0, 0, 1];
const G = [1, 0, 0, 0, C + .1 / D * S, -Z0 * S + .1 / D * Z0 * C, 0, -S / D, 1 - Z0 * C / D];                                                    // from the plane of the lamp's face to its picture

const VS = `#version 300 es
in vec2 a; uniform vec4 Q; uniform vec2 E; out vec2 p; void main(){ p = Q.xy + a * Q.zw; gl_Position = vec4(p.x / E.x * 2. - 1., 1. - p.y / E.y * 2., 0., 1.); }`;
const TETES = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
float grain(vec2 v){ vec3 q = fract(vec3(v.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 lire(vec3 c){ c = pow(c, vec3(2.2)); return c / (1.002 - c); }
vec3 ton(vec3 x){ return pow(clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(.4545)); }
`;
/* the room. Out of the film's frame, the walls go on along the lines that lead to the vanishing point, into the dark */
const PIECE = TETES + `uniform sampler2D F, M; uniform vec4 R, L, K, B, A, J;
float onde(float s){ float q = fract(s * 1.6 + .12); return .07 * exp(-pow((q - .18) / .035, 2.)) - .10 * exp(-pow((q - .272) / .016, 2.)) + .80 * exp(-pow((q - .305) / .018, 2.)) - .20 * exp(-pow((q - .345) / .018, 2.)) + .15 * exp(-pow((q - .56) / .055, 2.)); }
float verre(vec2 w){ vec3 c = texture(F, w).rgb; return smoothstep(.16, .34, c.b - c.r) * smoothstep(.73, .86, c.b); }                    // is it the lit glass of a screen?
vec3 moniteur(vec3 c, vec2 u, vec2 o, vec2 x, vec2 y, float px){                   // u: the point; o, x, y: the screen's corner and its two sides, in the film's frame. Only the film's own bright blue glass is painted: a cap, a hand or an arm in front of it stays in front
  vec2 d = u - o, m = vec2(d.x * y.y - d.y * y.x, x.x * d.y - x.y * d.x) / (x.x * y.y - x.y * y.x); if (m.x < 0. || m.y < 0. || m.x > 1. || m.y > 1.) return c;
  vec2 q = o + clamp(m.x, .07, .93) * x + clamp(m.y, .07, .93) * y, s = 1.3 / vec2(textureSize(F, 0));
  float ecran = max(verre(q), max(max(verre(q + vec2(s.x, 0.)), verre(q - vec2(s.x, 0.))), max(verre(q + vec2(0., s.y)), verre(q - vec2(0., s.y))))) * smoothstep(.16, .34, c.b - c.r) * smoothstep(.30, .55, c.b), e = .012, f = onde(m.x), g = (onde(m.x + e) - onde(m.x - e)) / (2. * e), l = length(x) * R.z * J.y, h = length(y) * R.w * J.y * .62;
  float dist = abs((.66 - m.y) / .62 - f) * h / sqrt(1. + g * g * h * h / (l * l)), tete = fract(L.z * .42), age = fract(tete - m.x), vif = (1. - smoothstep(.55, .93, age)) * (1. - smoothstep(.97, 1., age));
  float trait = (1. - smoothstep(px, px + 1.1, dist)) * vif, lueur = exp(-dist / (px * 4.)) * vif * .22;
  return mix(c, c * vec3(.10, .20, .34) + vec3(.62, .92, 1.) * (trait + lueur), ecran * J.z); }
void main(){
  vec2 u = (p - R.xy) / R.zw, v = vec2(.5, .572), d = u - v;
  float k = max(1., max(abs(d.x) / .496, max(d.y / .425, -d.y / .569))), loin = smoothstep(1., 2.4, k);
  vec2 w0 = v + d / k; vec3 c = texture(F, w0).rgb;
  if (J.w > 0.) c = mix(c, texture(M, w0).rgb, J.w * smoothstep(.43, .494, abs(d.x)));                     // a wide screen: while something crosses the film's edge, the walls beyond it stay as they were
  if (J.z > 0.) { float px = max(.7, R.z * J.y / 900.); c = moniteur(c, w0, vec2(.2635, .4558), vec2(.1000, .00767), vec2(-.0031, .0419), px); c = moniteur(c, w0, vec2(.6406, .4632), vec2(.1048, -.0072), vec2(.0062, .0380), px); } c *= c;
  float ma = max(c.r, max(c.g, c.b)), mi = min(c.r, min(c.g, c.b));
  float baie = smoothstep(.188, .200, u.x) * (1. - smoothstep(.806, .818, u.x)) * smoothstep(.412, .424, u.y) * (1. - smoothstep(.548, .560, u.y)) * clamp((ma - mi) / (ma + .004) * 1.6 + ma * 2. - .25, 0., 1.);   // the sky and the screens shine by themselves
  vec2 e = (u - vec2(.5 + L.w, .655)) / vec2(.60, .285);
  float nappe = exp(-dot(e, e) * mix(1.25, .20, L.y)), jour = mix(.10, 1., nappe) * L.x;                                                                              // the pool of light, wider at each notch
  c *= mix(mix(jour, 1., J.x), 1., baie) * K.x;
  c *= mix(K.y, 1., smoothstep(B.z, B.w, p.y)) * (1. - K.z * smoothstep(0., 1., (p.y - B.x) / (B.y - B.x) + K.w + .42 * e.x * e.x)) * (1. - .86 * loin);                              // the floor goes dark round the pool, earlier at the sides
  float t = (p.y - A.y) / (R.y + .66 * R.w - A.y), w = mix(A.z * .34, R.z * .25, t), g = (p.x - A.x) / w;                                                            // the beam, through a little dust
  c += vec3(.50, .70, 1.) * A.w * exp(-g * g * 2.6) * smoothstep(.02, .30, t) * (1. - smoothstep(.55, 1.02, t)) * (.82 + .18 * grain(floor(p * .5) + floor(L.z * 12.)));
  o = vec4(sqrt(c) + (grain(p * J.y + fract(L.z * 7.3) * 91.) - .5) * .022, 1.);
}`;
/* a part of the lamp that does not turn. The arm is a straight tube: above its picture it goes on along its own slope, up to the edge of the screen */
const FIXE = TETES + `uniform sampler2D A0, B0; uniform mat3 M0; uniform vec4 V; uniform vec2 Y;
void main(){ vec3 h = M0 * vec3(p, 1.); vec2 u = h.xy / h.z; float m = max(0., .012 - u.y) * V.w; u += vec2(-.9075 * m, m); float nuit = mix(.10, 1., smoothstep(Y.x, Y.y, p.y)); vec2 b = step(vec2(0.), u) * step(u, vec2(1.)); vec4 s = texture(A0, u); float al = s.a * b.x * b.y * V.z; o = vec4(ton(lire(s.rgb) * V.x + lire(texture(B0, u).rgb) * V.y) * nuit * al, al); }`;
/* the head: two renders, each turned to the angle of the moment. The housing is thick: every point is turned at its own depth, read from the lamp's outline, so that the two renders fall on each other */
const TETE_ = TETES + `uniform sampler2D A0, B0, A1, B1; uniform mat3 EI; uniform vec4 R; uniform float W[6]; uniform vec4 V; uniform float a;
const float C = ${C.toFixed(7)}, S = ${S.toFixed(7)}, D = ${D.toFixed(2)};
vec2 plan(vec2 e, float z){ float y = (e.y * (1. - C * z / D) + S * z - .1 * C * z / D) / (C + .1 * S / D + e.y * S / D); return vec2(e.x * (1. - (S * y + C * z) / D), y); }                     // from the picture to the lamp, at a given depth
vec2 image(vec2 q, float z, vec2 r){ q = vec2(q.x * r.x - q.y * r.y, q.x * r.y + q.y * r.x); float Z = S * q.y + C * z, k = D / (D - Z); return vec2(.5 + q.x * k / ${LARG}, (${TETE[0]} - (C * q.y - S * z + .1 * Z / D) * k) / ${(TETE[0] - TETE[1]).toFixed(2)}); }
float unir(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float bord(vec2 f, float n){ float u = 1.5707963 - a + n * 1.0471976; return unir(length(f - .64 * vec2(cos(u), sin(u))) - .272, length(f) - .315, .16); }
float dans(vec2 u){ vec2 b = step(vec2(.002), u) * step(u, vec2(.998)); return b.x * b.y; }
void main(){
  vec2 e = (EI * vec3(p, 1.)).xy, f = plan(e, .026); float x = (atan(f.y, f.x) + a) / 1.0471976 - 1.5, n = floor(x + .5), d = min(bord(f, n), min(bord(f, n - 1.), bord(f, n + 1.)));
  float z = mix(.026, -.028, smoothstep(-.05, 0., d)) - clamp(d / .73, 0., .085); vec2 q = plan(e, z), u = image(q, z, R.xy), v = image(q, z, R.zw);
  vec4 s = texture(A0, u), t = texture(A1, v); s.a *= dans(u); t.a *= dans(v); float al = mix(s.a, t.a, V.w); if (al < .003) discard;
  vec3 g = (lire(s.rgb) * s.a * (1. - V.w) + lire(t.rgb) * t.a * V.w) / al, b = (lire(texture(B0, u).rgb) * s.a * (1. - V.w) + lire(texture(B1, v).rgb) * t.a * V.w) / al;
  float moyen = 0., w; for (int i = 0; i < 6; i++) moyen += W[i] / 6.;
  w = mix(moyen, W[int(mod(n + 12., 6.))], smoothstep(.24, .42, length(f)) * (1. - smoothstep(.40, .5, abs(x - n)) * .5));
  o = vec4(ton(g * V.x + b * w * V.y) * al * V.z, al * V.z);
}`;
const HALO = TETES + `uniform vec4 Q6[6]; uniform float T;
void main(){ float s = 0.; for (int i = 0; i < 6; i++) { vec2 d = (p - Q6[i].xy) / Q6[i].z; float r = dot(d, d * vec2(1., 1.7)); s += Q6[i].w * (exp(-r * 1.25) * .46 + .15 / (1. + r * 3.2) - .006); } s = max(s, 0.); o = vec4(vec3(.80, .90, 1.) * s + (grain(p + T) - .5) * .012 * min(1., s * 20.), 0.); }`;
/* dust in the beam */
const VSP = `#version 300 es
in vec4 g; uniform vec2 E; uniform vec4 A, R; uniform float T, px; out float l;
void main(){ float y = fract(g.y - T * (.006 + .010 * g.z)), t = y * 1.05, b = R.y + .66 * R.w, w = mix(A.z * .32, R.z * .24, t); vec2 q = vec2(A.x + (g.x * 2. - 1. + .10 * sin(T * (.16 + g.w * .3) + g.w * 40.)) * w, mix(A.y, b, t) + 4. * sin(T * .3 + g.x * 30.));
  l = A.w * smoothstep(.12, .36, t) * (1. - smoothstep(.74, 1., t)) * (.35 + .65 * pow(.5 + .5 * sin(T * (.5 + g.w) + g.z * 60.), 3.)); gl_PointSize = px * (1. + 2.2 * g.z * g.z); gl_Position = vec4(q.x / E.x * 2. - 1., 1. - q.y / E.y * 2., 0., 1.); }`;
const FSP = `#version 300 es
precision mediump float; in float l; out vec4 o; void main(){ vec2 d = gl_PointCoord * 2. - 1.; o = vec4(vec3(.82, .91, 1.) * l * max(0., 1. - dot(d, d)), 0.); }`;

const prog = (v, f) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
  gl.bindAttribLocation(P, 0, v === VSP ? 'g' : 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(P)); const u = {}; return { P, u: n => u[n] ??= gl.getUniformLocation(P, n) }; };
let pr; try { pr = { piece: prog(VS, PIECE), fixe: prog(VS, FIXE), tete: prog(VS, TETE_), halo: prog(VS, HALO), grains: prog(VSP, FSP) }; } catch (e) { console.error(e); return null; }
const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const NG = 54, gr = new Float32Array(NG * 4); for (let i = 0; i < NG; i++) for (let j = 0; j < 4; j++) gr[i * 4 + j] = ((i + 1) * [.7548777, .5698403, .8191725, .6710436][j] + j * .37) % 1;       // an even scatter, the same at each visit
const pous = gl.createVertexArray(); gl.bindVertexArray(pous); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, gr, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

/* pictures. Alpha is kept apart from the colour: the shader needs the true value of each lens */
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
const poser = (t, i) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); };
const tex = {}, sc = []; const api = { MODULES: 6, PAS, lay: {}, bas: [0, 1], haut: 0, depart: null };
api.lampe = (n, i) => { poser(tex[n] ??= texture(), i); };                                          // 't0a' ... 't5b', 'xa', 'xb', 'sa', 'sb'
api.scene = (k, i) => { poser(sc[k] ??= texture(), i); };
const sonde = gl.createFramebuffer(), lu = new Uint8Array(64);
api.noire = (k, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, sonde); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sc[k], 0); let m = 255; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { gl.readPixels(w * .5 - 8 | 0, h * .42 | 0, 16, 1, gl.RGBA, gl.UNSIGNED_BYTE, lu); m = 0; for (let i = 0; i < 64; i += 4) m = Math.max(m, lu[i], lu[i + 1], lu[i + 2]); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return m < 5; };      // the window is in the middle of every image: black there means this phone does not hand its films over
for (const n in im.l) api.lampe(n, im.l[n]);

let W = 1, H = 1, dpr = 1; const lay = api.lay;
api.size = (w, h, r) => {
  W = w; H = h; dpr = r; cv.width = Math.round(w * r); cv.height = Math.round(h * r); const haut = w / h < .9; lay.up = haut;
  /* the film: as wide as a phone, or higher than a desktop; the window opens under the lamp */
  let fw, fh, y; if (haut) { fw = Math.max(w, Math.min(w * 1.12, h * .5625)); fh = fw * 16 / 9; y = borne(h * .435 - .42 * fh, Math.min(0, h - fh), Math.max(0, h - fh)); }
  else { fh = h * (h < 480 ? 1.5 : 1.36); fw = fh * .5625; y = borne(h * (h < 480 ? .40 : .425) - .42 * fh, h - fh, 0); }
  lay.film = [(w - fw) / 2, y, fw, fh];
  const baie = y + .42 * fh, tete = haut ? Math.max(58, h * .088) : -h * .07, e = Math.min(haut ? w * .88 / 1.78 : w * .52 / 1.78, (baie + fh * .020 - tete) / 1.27); lay.e = e; lay.x = w / 2; lay.y = baie + fh * .020 - .475 * e;                 // 1.27 from the top of the head to its foot, 0.475 from the hub to the foot
};
const ecran = (sw, dy = 0) => { const c = Math.cos(sw), s = Math.sin(sw), e = lay.e, px = lay.x + .06 * e, py = lay.y - .98 * e; return mul([c, -s, px - c * px + s * py, s, c, py - s * px - c * py + dy, 0, 0, 1], [e, 0, lay.x, 0, -e, lay.y, 0, 0, 1]); };
api.place = (x, y) => vers(mul(ecran(0), G), x * BORD, -y * BORD);                                    // a point of the dial (1 at the rim, y down) on the screen
const mat = (P, n, m) => gl.uniformMatrix3fv(P.u(n), true, m), prendre = (P, n, t, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u(n), k); };
const EXPO = [1.06, 1.12, 1, .92, .90, .90, .94, 1.02], PLAF = [1, 1, .30, .16, .14, .14, .15, .20], SOL = [.60, 1, .95, .93, .93, .93, .93, .80], LEVE = [0, .32, .32, 0, 0, 0, 0, 0];                       // LEVE: the chalk line of the first steps is gone before the letters begin

api.draw = o => {
  if (gl.isContextLost()) return; const fin = o.q > 0, x = o.x, k = fin ? 7 : borne(Math.round(x), 0, 6), f = Math.abs(x - k), lum = fin ? 1 : o.lum ?? 1 - .94 * lisse(.10, .46, f), moyen = o.lv.reduce((a, b) => a + b, 0) / 6;
  const jour = fin ? lisse(.30, .85, o.q) : 0, t = sc[k] || sc[k - 1] || sc[0], entre = A => fin ? A[6] + (A[7] - A[6]) * jour : A[k], lift = o.lift, R = lay.film, adieu = 1 - lisse(.55, 1, lift / (lay.y + lay.e));
  gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.bindVertexArray(quad);
  let P = pr.piece; gl.useProgram(P.P); gl.uniform4f(P.u('Q'), 0, 0, W, H); gl.uniform2f(P.u('E'), W, H); prendre(P, 'F', t, 0); gl.uniform4f(P.u('R'), ...R);
  gl.uniform4f(P.u('L'), lum * (o.souffle ?? 1) * (1 - .62 * lisse(.02, .26, o.q)), Math.min(1, moyen * 1.05 + jour), o.T, -1.6 * o.sw * adieu); gl.uniform4f(P.u('K'), entre(EXPO), entre(PLAF), entre(SOL), lay.up ? entre(LEVE) : 0);
  gl.uniform4f(P.u('B'), api.bas[0], api.bas[1], lay.y - lay.e * (lay.up ? .55 : .35), R[1] + .425 * R[3]); gl.uniform4f(P.u('A'), lay.x, lay.y + .1 * lay.e - lift, lay.e, (.012 + .030 * moyen) * lum * adieu); prendre(P, 'M', sc[k - 1] || t, 1); gl.uniform4f(P.u('J'), jour, dpr, o.trace ? 1 : 0, lay.up ? 0 : o.mur || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
  if (!o.calme) { P = pr.grains; gl.useProgram(P.P); gl.bindVertexArray(pous); gl.uniform2f(P.u('E'), W, H); gl.uniform4f(P.u('A'), lay.x, lay.y - lift, lay.e, (.16 + .34 * moyen) * lum * adieu); gl.uniform4f(P.u('R'), ...R); gl.uniform1f(P.u('T'), o.T); gl.uniform1f(P.u('px'), dpr * (lay.up ? 1 : 1.5)); gl.drawArrays(gl.POINTS, 0, NG); gl.bindVertexArray(quad); }
  if (adieu <= 0) return;

  /* the lamp */
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const E = ecran(o.sw, -lift), Ei = inv(E), [x0, y0] = [lay.x - 1.12 * lay.e, lay.y - 1.5 * lay.e - lift], ambiance = .62 + .16 * lum;
  const fixe = (n, c, h, b) => { P = pr.fixe; gl.useProgram(P.P); const y = n === 's' ? Math.min(0, lay.y - h * lay.e - lift - 8) : lay.y - h * lay.e - lift - 8; gl.uniform4f(P.u('Q'), x0, y, 2.24 * lay.e, lay.y - b * lay.e - lift + 8 - y); gl.uniform2f(P.u('E'), W, H); mat(P, 'M0', mul(cadre(c), Ei)); prendre(P, 'A0', tex[n + 'a'], 0); prendre(P, 'B0', tex[n + 'b'], 1); gl.uniform4f(P.u('V'), ambiance, moyen * .9, adieu, n === 's' ? 1 : 0); gl.uniform2f(P.u('Y'), n === 's' ? 14 + api.haut : -2, n === 's' ? Math.max(70, (lay.y - api.haut - .95 * lay.e) * .95) + api.haut : -1);           // the arm comes out of the dark: nothing shines behind the header
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  fixe('s', BRAS, ...BRAS);
  const phi = ((-o.a % PAS) + PAS) % PAS, n = phi / PAS * CLES; let i0 = Math.floor(n), m = n - i0, i1 = (i0 + 1) % CLES; const d0 = phi - i0 * PAS / CLES, d1 = d0 - PAS / CLES;
  const a0 = tex[`t${i0}a`], a1 = tex[`t${i1}a`]; let pr0 = a0 ? [i0, d0] : [0, phi > PAS / 2 ? phi - PAS : phi], pr1 = a1 ? [i1, d1] : pr0; if (!a0) pr0 = pr1; if (m < .002) pr1 = pr0;      // an angle that has not arrived yet: its neighbour turns a little further
  P = pr.tete; gl.useProgram(P.P); gl.uniform4f(P.u('Q'), x0, lay.y - .86 * lay.e - lift - 8, 2.24 * lay.e, 1.62 * lay.e + 16); gl.uniform2f(P.u('E'), W, H);
  mat(P, 'EI', Ei); gl.uniform4f(P.u('R'), Math.cos(pr0[1]), -Math.sin(pr0[1]), Math.cos(pr1[1]), -Math.sin(pr1[1])); gl.uniform1f(P.u('a'), o.a);
  prendre(P, 'A0', tex[`t${pr0[0]}a`], 0); prendre(P, 'B0', tex[`t${pr0[0]}b`], 1); prendre(P, 'A1', tex[`t${pr1[0]}a`], 2); prendre(P, 'B1', tex[`t${pr1[0]}b`], 3); gl.uniform1fv(P.u('W[0]'), o.lv); gl.uniform4f(P.u('V'), ambiance, 1, adieu, m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  fixe('x', TETE, ...TETE);

  /* what its light does to the air */
  P = pr.halo; gl.useProgram(P.P); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); const q6 = new Float32Array(24), V = mul(E, G); for (let i = 0; i < 6; i++) { const u = PAS * i + TAU / 4 - o.a, [X, Y] = vers(V, .64 * Math.cos(u), .64 * Math.sin(u)), [X2] = vers(V, .64 * Math.cos(u) + .23, .64 * Math.sin(u)); q6.set([X, Y, (X2 - X) * 1.55, o.lv[i] * adieu], i * 4); }
  gl.uniform4f(P.u('Q'), lay.x - 2 * lay.e, lay.y - 1.9 * lay.e - lift, 4 * lay.e, 3.4 * lay.e); gl.uniform2f(P.u('E'), W, H); gl.uniform4fv(P.u('Q6[0]'), q6); gl.uniform1f(P.u('T'), o.T % 10); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
};
/* the opening: the picture shown before the 3D is this very scene, framed for a screen close to this one. The first images start from its framing, then settle into their own */
const dessin = api.draw; api.draw = o => {
  const d = api.depart; if (!d || !(o.pose < 1)) return dessin(o); const v = { film: lay.film, e: lay.e, x: lay.x, y: lay.y }, m = lisse(0, 1, o.pose), t = (a, b) => a + (b - a) * m;
  lay.film = v.film.map((c, i) => t(d.film[i], c)); for (const c of ['e', 'x', 'y']) lay[c] = t(d[c], v[c]); dessin(o); Object.assign(lay, v);
};
return api;
};
