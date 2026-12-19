'use strict';
/* « Pincez », for Nushi Sushi. What moves, drawn over the photograph of the room: the shadows on the slate, the chopstick behind, the sushi, the chopstick in front.
   Lengths are centimetres. A place is (x, y, d): to the right, up, and towards the viewer, from the point where the piece rests. */
const Scene = (() => {
  const S = Math.sin(Math.PI / 12), C = Math.cos(Math.PI / 12), LOIN = 40.5, PPC = 151.23, GRAIN = 24, MARGE = 2;
  const OEIL = [0, -39.12, 12.332];
  const VUES = {
    portrait: { w: 1080, h: 2340, grains: [.30278, .66453, .7963, .72009], m: [[4.1730768, .4829629, -.1294093, .2048941], [0, .0914858, -2.0154292, .2843354], [0, .9659259, -.2588187, .4097881]] },
    paysage: { w: 2560, h: 1600, grains: [.42031, .67312, .61875, .75375], m: [[1.6394229, .4829629, -.1294095, .204894], [0, -.1048218, -2.7094221, .2931242], [0, .9659258, -.2588193, .4097881]] }
  };
  const PIECES = {
    saumon: { w: 1159, h: 502, cx: 585, cy: 269.6, repos: [0, -.125, 1.384], lacet: 17.5 },
    thon: { w: 1164, h: 480, cx: 586, cy: 249.8, repos: [0, -.137, 1.338], lacet: 12.6 },
    merou: { w: 1158, h: 729, cx: 579, cy: 373.6, repos: [0, .094, 2.201], lacet: 2.3 }
  };

  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
const float C15 = ${C}, S15 = ${S};
const vec3 DROITE = vec3(1., 0., 0.), HAUT = vec3(0., S15, C15), VERS = vec3(0., -C15, S15);
const vec3 OEIL = vec3(0., -39.12, 12.332), LAMPE = vec3(-40., 20., 48.), FACE = vec3(-30., -52., 34.), AXE = vec3(.59509, -.30914, -.74194);
uniform mat4 uM; uniform vec3 uBout[2], uDir[2];
float rayon(float t) { return mix(.135, .38, pow(clamp(t / 22.5, 0., 1.), .9)); }
`;
  const LUMIERE = `
// the lamp's beam: round, soft to its edge, weaker with the distance
float faisceau(vec3 P) { vec3 v = P - LAMPE; float q = dot(v, v); return smoothstep(.97815, 1., dot(v, AXE) / sqrt(q)) * 4180. / q; }
// how much of a lamp a chopstick hides from P (g: the lamp's half size, over its distance)
float baton(vec3 P, int i, vec3 lampe, float g) {
  vec3 L = normalize(lampe - P), w = P - uBout[i]; float b = dot(L, uDir[i]), d = dot(w, L), e = dot(w, uDir[i]);
  float t = clamp((e - b * d) / (1. - b * b), 0., 34.), s = max(b * t - d, 0.), a = length(w + L * s - uDir[i] * t), r = rayon(t), f = max(g * s, .04);
  return smoothstep(-f, f, r - a) - smoothstep(-f, f, -r - a);
}
`;
  const REFLET = `
uniform sampler2D uSalle;
vec3 reflet(vec3 P, vec3 R, float flou) {
  vec3 w = P - vec3(0., 0., 4.5); float b = dot(w, R); vec3 d = normalize(w + R * (sqrt(max(0., b * b - dot(w, w) + 3300.)) - b));
  return textureLod(uSalle, vec2(.5 + atan(d.x, d.y) / 6.2831853, .5 - asin(clamp(d.z, -1., 1.)) / 3.1415927), flou).rgb;
}
`;
  const SRC = {
    ardoise: [TETE + `
layout(location = 0) in vec2 g; out vec2 q;
void main() { q = vec2(mix(-19., 19., g.x), mix(-9.4, 11.8, g.y)); gl_Position = uM * vec4(q, 0., 1.); }`,
    TETE + LUMIERE + `
in vec2 q; out vec4 o;
uniform sampler2DArray uOmbre; uniform vec3 uCorps; uniform vec4 uForme, uCadre; uniform vec2 uLa; // centre; cos and sin of the photograph's angle, of the turn; the mask's frame; there or not, height above the slate
void main() {
  vec3 P = vec3(q, 0.), L = LAMPE - P; float ll = length(L), noir = 0., pres = 0.;
  if (uLa.x > 0.) {
    vec2 a = uForme.xy; vec3 m = vec3(-a.y, a.x, 0.); float corps = 0.;
    for (int i = 0; i < 2; i++) {                                                    // the piece has a thickness, so its shadow has one
      vec3 c = uCorps - m * corps; float k = dot(m, c - P) / dot(m, L); if (k <= 0. || k >= 1.) continue;
      vec3 Q = P + L * k - c; float s = dot(Q.xy, a); corps = .85 * clamp(1. - s * s / 7.5, 0., 1.); vec2 v = vec2(s * a.x, Q.z * C15 + s * a.y * S15);
      v = vec2(v.x * uForme.z + v.y * uForme.w, v.y * uForme.z - v.x * uForme.w);
      vec2 uv = (vec2(v.x, -v.y) + uCadre.xy) / uCadre.zw; float n = clamp(1. + log(max(.026 * k * ll, .02) / .058) / .618, 0., 5.), n0 = min(floor(n), 4.);
      noir = max(noir, mix(texture(uOmbre, vec3(uv, n0)).r, texture(uOmbre, vec3(uv, n0 + 1.)).r, n - n0));
    }
    vec2 e = q - uCorps.xy; float u = dot(e, a), w = dot(e, vec2(-a.y, a.x)) + .3;
    pres = .5 * uLa.x * exp(-u * u / 7. - w * w / 1.3) * (1. - smoothstep(0., 2., uLa.y));
  }
  float lampe = faisceau(P) * L.z / ll * 1.35, clair = 1. - noir * uLa.x;
  clair *= (1. - baton(P, 0, LAMPE, .07)) * (1. - baton(P, 1, LAMPE, .07));
  float reste = (.004 + lampe * clair) / (.004 + lampe) * (1. - pres);
  float a = (1. - pow(reste, .4545)) * smoothstep(-9.4, -8.2, q.y) * (1. - smoothstep(11., 11.8, q.y));
  o = vec4(vec3(.016, .012, .012) * a, a);
}`],
    sushi: [TETE + `
layout(location = 0) in vec2 g; out vec2 uv; out vec3 P, P0;
uniform sampler2D uRelief; uniform float uFlou; uniform vec4 uTaille; uniform float uPente; uniform vec3 uCorps; uniform vec4 uTour; uniform vec2 uPince;
void main() {
  uv = g; float h0 = textureLod(uRelief, g, 0.).r, h = h0; if (uFlou > 0.) for (int i = 0; i < 9; i++) h = max(h, textureLod(uRelief, g + vec2(i % 3 - 1, i / 3 - 1) * vec2(.0125, .025), 1.).r); h = mix(h0, h, min(1., uFlou)) * 1.7;   // near the eye the edge takes the height of the flesh beside it, or the mesh pulls teeth out of it
  vec2 q = (g * uTaille.xy - uTaille.zw) * vec2(1., -1.) / ${PPC.toFixed(2)};
  float d = h - q.x * uPente; q = q * (1. - d / 40.5) - vec2(0., .1165 * d);          // on its ray: hung where it was photographed, it is exactly the photograph
  P0 = vec3(0., 0., 1.5) + HAUT * 5.2 + DROITE * q.x + HAUT * q.y + VERS * d;        // as it hung when it was photographed in our light
  vec3 v = vec3(uTour.x * q.x - uTour.y * q.y, uTour.y * q.x + uTour.x * q.y, d); float x = v.x - uPince.x, z = v.z - uPince.y;
  v.x = uPince.x + x * uTour.z + z * uTour.w; v.z = uPince.y + z * uTour.z - x * uTour.w;
  P = uCorps + DROITE * v.x + HAUT * v.y + VERS * v.z; gl_Position = uM * vec4(P, 1.);
}`,
    TETE + LUMIERE + REFLET + `
in vec2 uv; in vec3 P, P0; out vec4 o;
uniform sampler2D uImage, uNormale; uniform vec4 uTour; uniform float uFlou;
void main() {
  vec4 c;
  if (uFlou < .6) c = texture(uImage, uv, -.6);
  else { c = vec4(0.); vec2 e = fwidth(uv) * uFlou; float net = log2(max(1., e.x * 520.)); for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + .5) / 14.), a = float(i) * 2.39996; c += texture(uImage, uv + vec2(cos(a), sin(a)) * r * e, net); } c /= 14.; }
  if (c.a < .004) discard;
  vec3 matiere = texture(uNormale, uv).rgb; vec2 m = (matiere.rg * 2. - 1.) * .995; float z = sqrt(max(.01, 1. - dot(m, m)));
  vec3 n0 = DROITE * m.x + HAUT * m.y + VERS * z; m = vec2(uTour.x * m.x - uTour.y * m.y, uTour.y * m.x + uTour.x * m.y);
  vec3 n = DROITE * (m.x * uTour.z + z * uTour.w) + HAUT * m.y + VERS * (z * uTour.z - m.x * uTour.w);
  float k = max(0., dot(n, normalize(LAMPE - P))) * faisceau(P) / faisceau(P0), k0 = max(0., dot(n0, normalize(LAMPE - P0)));
  float lum = clamp((.15 + .30 * (1. - baton(P, 0, FACE, .2)) + k * (1. - baton(P, 0, LAMPE, .054))) / (.45 + k0), .2, 1.5) * mix(.42, 1., smoothstep(.14, .85, P.z));
  vec3 base = pow(c.rgb / c.a, vec3(2.2)) * lum;
  // the wet film is smoother than the flesh under it: its shine reads a softer relief
  float mou = uFlou < .6 ? 0. : log2(1. + uFlou * .5); vec2 l = (textureLod(uNormale, uv, min(5.5, 3.2 + mou * .8)).rg * 2. - 1.) * .995; float y = sqrt(max(.01, 1. - dot(l, l))); l = vec2(uTour.x * l.x - uTour.y * l.y, uTour.y * l.x + uTour.x * l.y);
  vec3 N = normalize(mix(n, DROITE * (l.x * uTour.z + y * uTour.w) + HAUT * l.y + VERS * (y * uTour.z - l.x * uTour.w), .92));
  vec3 V = normalize(P - OEIL), R = reflect(V, N); float eclat = textureLod(uNormale, uv, 2.6).b, luis = smoothstep(.2, .9, eclat), f = min(.25, .04 + .96 * pow(1. - max(0., -dot(V, N)), 5.));
  vec3 F = FACE - P; float loin = length(F); F /= loin; vec3 X = normalize(cross(F, vec3(0., 0., 1.))), Y = cross(X, F); float w = max(.05, dot(R, F)), j = mix(22., 11., luis) + mou * 3.;   // the soft lamp before the piece
  vec2 b = abs(vec2(dot(R, X), dot(R, Y))) / w * loin; float carre = (1. - smoothstep(15. - j, 15. + j, b.x)) * (1. - smoothstep(15. - j, 15. + j, b.y)) * step(0., dot(R, F));
  vec3 e = (reflet(P, R, mix(5., 3.5, luis) + mou * .6) * 1.8 * smoothstep(-.2, .2, R.z) + carre * vec3(16., 14.6, 13.)) * f / (1. + .35 * mou) * eclat * luis * (1. - baton(P, 0, P + R * 60., .12)); base += (1. - min(base, 1.)) * (1. - exp(-e));
  o = vec4(pow(base, vec3(.4545)) * c.a, c.a);
}`],
    baguette: [TETE + `
layout(location = 0) in vec2 g; uniform int uI; uniform float uPx; out float t, s; out float px;
void main() {
  t = mix(-.06, 34., g.x * g.x * .4 + g.x * .6); vec3 A = uBout[uI] + uDir[uI] * t, V = normalize(A - OEIL); float z = dot(A - OEIL, -VERS);
  px = uPx * z / 40.5; s = (g.y * 2. - 1.) * (rayon(t) * 1.3 + .0242 * abs(40.5 - z) + 2. * px);
  gl_Position = uM * vec4(A + normalize(cross(uDir[uI], V)) * s, 1.);
}`,
    TETE + REFLET + `
in float t, s, px; uniform int uI; out vec4 o;
void main() {
  vec3 D = uDir[uI], A = uBout[uI] + D * t, V = normalize(A - OEIL), Y = normalize(vec3(0., 0., 1.) - D * D.z), X = cross(Y, D), N = normalize(cross(D, V));
  vec2 cote = vec2(dot(N, X), dot(N, Y)), vue = normalize(vec2(dot(V, X), dot(V, Y)));
  float q0 = clamp(t / .19, 0., 1.), r = rayon(t) * max(.03, sqrt(q0 * (2. - q0))), p = 2. + 5. * clamp((t / 22.5 - .22) / .3, 0., 1.), q = p / (p - 1.);  // round at the tip, square with soft corners towards the hand
  float w = r * pow(pow(abs(cote.x), q) + pow(abs(cote.y), q), 1. / q), flou = .0242 * abs(40.5 - dot(A - OEIL, -VERS));
  // the lens spreads each point over a disc: what is covered is exact, and the light is read arc by arc on the part of the stick that disc sees
  flou = max(flou, px * .8); vec2 e2 = clamp(vec2(s + w, s - w) / flou, -1., 1.); e2 = (e2 * sqrt(1. - e2 * e2) + asin(e2)) / 3.1415927; float couvre = (e2.x - e2.y) * smoothstep(-px, px, t); if (couvre < .003) discard;
  const int n = 7; float bas = max(s - flou, -w) * .985, haut = min(s + flou, w) * .985, pas = (haut - bas) / float(n), poids = 0.; vec3 lum = vec3(0.), avant;
  for (int i = 0; i <= n; i++) {
    float a = bas + pas * float(i), k = 1.4; vec2 c = cote * a / r, b;
    for (int j = 0; j < 6; j++) { b = c - vue * k; vec2 e = pow(abs(b) + 1e-4, vec2(p - 1.)); k -= (e.x * abs(b.x) + e.y * abs(b.y) - 1.) / max(p * dot(e * sign(b), -vue), .05); }
    b = c - vue * k; b = normalize(pow(abs(b) + 1e-4, vec2(p - 1.)) * sign(b)); vec3 R = reflect(V, X * b.x + Y * b.y);
    if (i > 0) { float u = (a - pas * .5 - s) / flou, g = sqrt(max(.02, 1. - u * u)); vec3 M = normalize(R + avant); poids += g; lum += reflet(A, M, clamp(log2(length(R - avant) * 81.5 + 2.3), 1.2, 7.)) * (.04 + .96 * pow(1. - sqrt(max(0., .5 - .5 * dot(V, M))), 5.)) * g; }
    avant = R;
  }
  lum /= poids; lum = 1. - exp(-max(lum - .004, 0.) * vec3(.60, .66, .70));
  o = vec4(pow(lum, vec3(.4545)) * couvre, couvre);
}`]
  };

  let toile, gl, prog, salle, vao, taille = { W: 1, H: 1, dpr: 1 }, vue = VUES.portrait, cadre = { x: 0, y: 0, w: 1, h: 1 }, mat = new Float32Array(16);
  const textures = {}, attente = {};

  // ---------------- one mapping for the plate and the canvas: the cover fit of the <img>, anchored 50 % across and 60 % down ----------------
  function cadrer(W, H, large, dpr) {
    vue = large ? VUES.paysage : VUES.portrait; const e = Math.max(W / vue.w, H / vue.h); cadre = { w: vue.w * e, h: vue.h * e }; cadre.x = (W - cadre.w) * .5; cadre.y = (H - cadre.h) * .6; taille = { W, H, dpr };
    const [u, v, q] = vue.m; for (let j = 0; j < 4; j++) { const k = j < 3 ? .01 : 1; mat[j * 4] = k * ((2 * cadre.x / W - 1) * q[j] + 2 * cadre.w / W * u[j]); mat[j * 4 + 1] = k * ((1 - 2 * cadre.y / H) * q[j] - 2 * cadre.h / H * v[j]); mat[j * 4 + 2] = 0; mat[j * 4 + 3] = k * q[j]; }
    if (toile) { const w = Math.round(W * dpr), h = Math.round(H * dpr); if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; } }
  }
  const monde = (n, x, y, d) => { const r = PIECES[n].repos; return [r[0] + x, r[1] + y * S - d * C, r[2] + y * C + d * S]; };
  function ecran(n, x, y, d = 0) { const P = monde(n, x, y, d), m = vue.m, f = (l) => .01 * (l[0] * P[0] + l[1] * P[1] + l[2] * P[2]) + l[3], q = f(m[2]); return [cadre.x + cadre.w * f(m[0]) / q, cadre.y + cadre.h * f(m[1]) / q]; }
  function plan(n, px, py) { // a point of the screen, on the picture plane
    const u = (px - cadre.x) / cadre.w, v = (py - cadre.y) / cadre.h, m = vue.m, P = PIECES[n].repos, a = m.map((l) => .01 * (l[0] * P[0] + l[1] * P[1] + l[2] * P[2]) + l[3]), b = m.map((l) => .01 * l[0]), c = m.map((l) => .01 * (l[1] * S + l[2] * C));
    const A = b[0] - u * b[2], B = c[0] - u * c[2], E = u * a[2] - a[0], F = b[1] - v * b[2], G = c[1] - v * c[2], K = v * a[2] - a[1], D = A * G - B * F; return [(E * G - B * K) / D, (A * K - F * E) / D];
  }
  // the same point of the screen, d centimetres nearer to the viewer
  function avance(n, x, y, d) { const r = PIECES[n].repos, P = monde(n, x, y, 0), k = 1 - d / LOIN, X = P.map((v, i) => OEIL[i] + (v - OEIL[i]) * k); return [X[0] - r[0], (X[1] - r[1]) * S + (X[2] - r[2]) * C, d]; }

  // and back: where a nearer point is seen on the picture plane
  function recule(n, x, y, d) { const r = PIECES[n].repos, P = monde(n, x, y, d), k = 1 - d / LOIN, X = P.map((v, i) => OEIL[i] + (v - OEIL[i]) / k); return [X[0] - r[0], (X[1] - r[1]) * S + (X[2] - r[2]) * C]; }
  // the slate's front edge, on the screen
  const bord = () => { const m = vue.m; return cadre.y + cadre.h * (m[1][1] * -.094 + m[1][3]) / (m[2][1] * -.094 + m[2][3]); };

  // ---------------- the files ----------------
  const image = (src) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
  function texture(img, f, mips, donnee) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !donnee); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, donnee ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    gl.texImage2D(gl.TEXTURE_2D, 0, f, f === gl.R8 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, img); reglages(gl.TEXTURE_2D, mips); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  function reglages(c, mips, tourne) { gl.texParameteri(c, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(c, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(c, gl.TEXTURE_WRAP_S, tourne ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(c, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  const pixels = (img, w, h, x = 0, y = 0, lw = w, lh = h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(img, x, y, lw, lh); return k.getImageData(0, 0, w, h).data; };
  // the room, in linear light, with the two lamps given back the strength an 8-bit picture cannot hold
  function pieceReflets(img) {
    let w = 512, h = 256; const d = pixels(img, w, h); let a = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) { const x = i % w / w, plein = d[i * 4] > 246 && d[i * 4 + 1] > 246, g = !plein ? 1 : x > .3 && x < .35 ? 45 : x < .2 && x > .14 ? 2 : 1; for (let c = 0; c < 3; c++) { const v = d[i * 4 + c] / 255; a[i * 4 + c] = v * v * 4 * g; } a[i * 4 + 3] = 1; }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (let l = 0; ; l++) {
      gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, a); if (w === 1 && h === 1) break;
      const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), b = new Float32Array(W * H * 4), sx = w > 1 ? 4 : 0, sy = h > 1 ? w * 4 : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const i = (y * (h > 1 ? 2 : 1) * w + x * (w > 1 ? 2 : 1)) * 4 + c; b[(y * W + x) * 4 + c] = (a[i] + a[i + sx] + a[i + sy] + a[i + sx + sy]) / 4; }
      a = b; w = W; h = H;
    }
    reglages(gl.TEXTURE_2D, true, true); return t;
  }
  // the piece's outline, ever softer: the edge of a shadow widens with the distance it has travelled
  function silhouette(img, p) {
    const w = Math.round((p.w / PPC + 2 * MARGE) * GRAIN), h = Math.round((p.h / PPC + 2 * MARGE) * GRAIN), d = pixels(img, w, h, MARGE * GRAIN, MARGE * GRAIN, p.w / PPC * GRAIN, p.h / PPC * GRAIN), net = new Float32Array(w * h), tout = new Uint8Array(w * h * 6);
    for (let i = 0; i < w * h; i++) net[i] = d[i * 4 + 3];
    const passe = (a, r, n, m, pas, saut) => { const b = new Float32Array(a.length), k = 1 / (2 * r + 1); for (let j = 0; j < m; j++) { let s = 0; const o = j * saut; for (let i = -r; i <= r; i++) s += i >= 0 && i < n ? a[o + i * pas] : 0; for (let i = 0; i < n; i++) { b[o + i * pas] = s * k; if (i + r + 1 < n) s += a[o + (i + r + 1) * pas]; if (i - r >= 0) s -= a[o + (i - r) * pas]; } } return b; };
    [0, 1, 2, 4, 8, 16].forEach((r, l) => { let a = net; if (r) for (let i = 0; i < 3; i++) a = passe(passe(a, r, w, h, 1, w), r, h, w, w, 1); for (let i = 0; i < w * h; i++) tout[l * w * h + i] = a[i] + .5; });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R8, w, h, 6, 0, gl.RED, gl.UNSIGNED_BYTE, tout); reglages(gl.TEXTURE_2D_ARRAY, false); return t;
  }
  function charger(n, libre) { // libre: wait for a still moment before the heavy part
    return attente[n] || (attente[n] = Promise.all([n, n + '-n', n + '-h'].map((f) => image(`assets/${f}.webp`))).then(async ([i, m, h]) => { if (libre) await libre(); textures[n] = { image: texture(i, gl.RGBA, true), normale: texture(m, gl.RGBA, true, true), relief: texture(h, gl.R8, false, true), ombre: silhouette(i, PIECES[n]) }; }).catch((e) => { delete attente[n]; throw e; }));
  }

  // ---------------- the four draws ----------------
  function programme([vs, fs]) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
    gl.linkProgram(p); return p;
  }
  function relie(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join());
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  function grille(nx, ny) {
    const s = new Float32Array((nx + 1) * (ny + 1) * 2), f = new Uint16Array(nx * ny * 6); let k = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { s[k++] = i / nx; s[k++] = j / ny; } k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; f.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: f.length };
  }
  async function ouvrir(c) {
    toile = c; gl = c.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true }); if (!gl) throw Error('webgl2');
    prog = null; for (const k in textures) delete textures[k]; for (const k in attente) delete attente[k];
    const brut = {}; for (const k in SRC) brut[k] = programme(SRC[k]); vao = { ardoise: grille(1, 1), sushi: grille(96, 48), baguette: grille(32, 1) };
    const [i] = await Promise.all([image('assets/reflets.webp'), charger('saumon')]); salle = pieceReflets(i); prog = {}; for (const k in brut) prog[k] = relie(brut[k]);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (gl.getError()) throw Error('gl');
  }
  const unite = (a, b) => { const v = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...v); return v.map((q) => q / l); };
  // the two chopsticks, from the point they hold: h = { x, y, d, ouvre, vide, px, main }: how open, with nothing between them, where along the piece, the hand's lag. Open, they make a V from the hand to the tips; they never cross where it can be seen
  function baguettes(n, h) {
    const p = Math.tan(PIECES[n].lacet * Math.PI / 180) * (h.px || 0), o = h.ouvre || 0, v = h.vide ? 1 : 0, [mx, my] = h.main || [0, 0];
    const une = (d, depasse, mainx, mainy, maind, ox, oy, od) => { const A = monde(n, h.x + ox * o, h.y + oy * o, h.d + d - p + od * o), B = monde(n, h.x + mainx + mx, h.y + mainy + my, h.d + maind), D = unite(B, A); return { bout: A.map((v, i) => v - D[i] * depasse), dir: D }; };
    return [une(1.62 - v, 1.65, 11.4, 15.1, 7.9, .5, -.34, .55), une(-.6 + v, 1.5, 9.4, 16.3, 6.5, -.5, .34, -.45)];
  }
  // e = { piece, x, y, d, tour, lacet, pince, bas, la } and the chopsticks h (or null)
  function dessiner(e, h) {
 if (!prog || gl.isContextLost()) return; gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const n = e.piece, p = PIECES[n], t = textures[n], b = h ? baguettes(n, h) : [0, 1].map(() => ({ bout: [0, 0, 900], dir: [0, 0, 1] })), bout = [...b[0].bout, ...b[1].bout], dir = [...b[0].dir, ...b[1].dir], corps = monde(n, e.x, e.y, e.d), ct = Math.cos(e.tour), st = Math.sin(e.tour), a = p.lacet * Math.PI / 180, la = t && e.la !== false ? 1 : 0;
    const poser = (k) => { const { p: q, u } = prog[k]; gl.useProgram(q); gl.uniformMatrix4fv(u.uM, false, mat); gl.uniform3fv(u.uBout, bout); gl.uniform3fv(u.uDir, dir); gl.bindVertexArray(vao[k].v); if (u.uSalle) unir(u.uSalle, 3, gl.TEXTURE_2D, salle); return u; }, unir = (u, i, c, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(c, x); gl.uniform1i(u, i); }, tirer = (k) => gl.drawElements(gl.TRIANGLES, vao[k].n, gl.UNSIGNED_SHORT, 0);
    let u = poser('ardoise'); if (la) unir(u.uOmbre, 4, gl.TEXTURE_2D_ARRAY, t.ombre); gl.uniform3fv(u.uCorps, corps); gl.uniform4f(u.uForme, Math.cos(a), Math.sin(a), ct, st); gl.uniform4f(u.uCadre, p.cx / PPC + MARGE, p.cy / PPC + MARGE, p.w / PPC + 2 * MARGE, p.h / PPC + 2 * MARGE); gl.uniform2f(u.uLa, la, e.bas || 0); if (la || h) tirer('ardoise');
    const px = LOIN / (cadre.w * vue.m[0][0]) * 1 / taille.dpr, baguette = (i) => { const v = poser('baguette'); gl.uniform1i(v.uI, i); gl.uniform1f(v.uPx, px); tirer('baguette'); };
    if (h) baguette(1);
    if (la) { u = poser('sushi'); unir(u.uImage, 0, gl.TEXTURE_2D, t.image); unir(u.uNormale, 1, gl.TEXTURE_2D, t.normale); unir(u.uRelief, 2, gl.TEXTURE_2D, t.relief); gl.uniform4f(u.uTaille, p.w, p.h, p.cx, p.cy); gl.uniform1f(u.uPente, Math.tan(a)); gl.uniform3fv(u.uCorps, corps); gl.uniform4f(u.uTour, ct, st, Math.cos(e.lacet || 0), Math.sin(e.lacet || 0)); gl.uniform2f(u.uPince, e.pince || 0, .5); gl.uniform1f(u.uFlou, Math.min(.5, .98 * Math.abs(e.d) / (LOIN - e.d) * .3) / px / (LOIN / (LOIN - e.d)) * (e.d > 1.5 ? 1 : 0)); tirer('sushi'); }
    if (h) baguette(0);
  }
  return { ouvrir, charger, cadrer, dessiner, ecran, plan, avance, recule, bord, PIECES, get cadre() { return cadre; }, get grains() { return vue.grains; } };
})();
