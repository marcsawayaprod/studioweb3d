// Palais Wia, the scene. One full-screen pass of our own WebGL2: their photograph is the house, the masks say where the
// sky is, where the water is and where the house's lights fall. Everything else is drawn here: the sky from night to day,
// the stars, the sun and its halo, the lamps, the pool lit from within, the sun on the water. The light follows one number,
// the sun's height h (0 asleep in the house, 1 at its highest).

const VS = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uPhoto, uMask, uExt, uExtM; // the photograph, its masks; their garden going on left of it, and its masks
uniform float uE;
uniform vec2 uRes;     // the canvas, in its own pixels
uniform float uDpr;    // canvas pixels per CSS pixel
uniform vec3 uPlate;   // the photograph: left, top, size (CSS px, it is square)
uniform vec4 uSun;     // centre x, y, radius (CSS px), share of the disc that can be seen
uniform vec4 uL;       // h, lamps (1 on, a little more when the sun comes home), time (s), halo strength
uniform vec4 uM;       // photo shown (0 or 1), horizon y (CSS px), 1 where the photograph does not fill the width, still (1 = no shimmer)
out vec4 o;


vec3 L(vec3 c) { return pow(c, vec3(2.2)); }
float tri(float x, float w) { return w * (1. - abs(1. - mod(x / w, 2.))); } // back and forth over [0, w]
vec3 S(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// a colour key for their sky: bright, and bluer than it is red (their white tower is the same colour: the mask leaves it out)
float key(vec3 c) { return smoothstep(.588, .725, dot(c, vec3(.3, .59, .11))) * smoothstep(.047, .118, c.b - c.r); }
// a texture read out of focus: four taps half a texel apart at that level, so a far blur stays soft instead of blocky
vec3 soft(sampler2D tx, vec2 p, float l, float texels) {
  if (l < 1.) return textureLod(tx, p, l).rgb;
  float k = exp2(l) / texels * .5;
  return .25 * (textureLod(tx, p + vec2(k, .4 * k), l).rgb + textureLod(tx, p + vec2(-.4 * k, k), l).rgb + textureLod(tx, p - vec2(k, .4 * k), l).rgb + textureLod(tx, p + vec2(.4 * k, -k), l).rgb);
}
// the light on a pool's floor, seen at a slant
float caustic(vec2 p, float t) {
  vec2 i = p; float c = 1., inten = .005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.), 0., 1.);
}

void main() {
  vec2 P = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float W = uRes.x / uDpr, H = uRes.y / uDpr, h = uL.x, lamps = uL.y, t = uL.z, still = uM.w;
  float dawn = smoothstep(0., .1, h) * (1. - smoothstep(.32, .78, h));
  float day = smoothstep(.1, .82, h);
  float starsOn = 1. - smoothstep(0., .17, h);

  // the photograph, and where it is read. Left of it (wide screens) their garden goes on: a strip made once from the photograph
  // alone (gauche.mjs: the stretches left and right of the tower, side by side, flipped in turn, cross-faded on grass and leaves),
  // its own edge mirrored at the seam, a little out of focus the further it is from the house, and lit by the same light.
  // The sky is keyed on a sharp read, so the treeline stays crisp; only the colour inside goes out of focus
  vec2 uv = (P - uPlate.xy) / uPlate.z;
  float far = max(-uv.x, 0.), bl = clamp(far / .5, 0., 1.) * uM.z; // 0 at the photograph's edge, 1 half a photograph further left
  float lod = max(0., -log2(uPlate.z * uDpr / 1000.));
  vec2 pu = clamp(uv.x >= 0. ? uv : vec2(far, uv.y), 0., 1.);
  vec3 ph = textureLod(uPhoto, pu, lod).rgb, mk = textureLod(uMask, pu, max(0., lod - 1.)).rgb, phS = ph;
  if (uv.x < 0.) {
    vec2 ue = clamp(vec2(1. - tri(far, .7) / .7, uv.y), 0., 1.); // the strip is .7 of the photograph wide, stored at 3/4
    float le = max(0., lod - .415), lb = le + 1.6 * bl;
    float sw = smoothstep(0., .03, far) * uE;
    ph = mix(ph, soft(uExt, ue, lb, 750.), sw); mk = mix(mk, soft(uExtM, ue, max(0., lb - 1.), 375.), sw); phS = mix(phS, textureLod(uExt, ue, le).rgb, sw);
    pu = vec2(tri(far, .5), uv.y); // where the pool's lights fall
  }
  float hy = uM.y, shown = uM.x;
  float a = shown > .5 && uv.y >= 0. ? mk.r * key(phS) : 1.;

  // the sky
  float ty = clamp(P.y / hy, 0., 1.);
  vec3 night = mix(L(vec3(3., 23., 26.) / 255.), L(vec3(1., 69., 68.) / 255.), pow(ty, 1.7));
  vec3 dawnSky = mix(L(vec3(8., 30., 46.) / 255.), L(vec3(46., 70., 92.) / 255.), smoothstep(0., .62, ty));
  float sideW = exp(-pow((P.x - uSun.x) / (1.1 * max(W, 520.)), 2.));
  dawnSky = mix(dawnSky, L(vec3(150., 112., 116.) / 255.), smoothstep(.45, .8, ty) * (.6 + .4 * sideW));
  dawnSky = mix(dawnSky, L(vec3(232., 168., 110.) / 255.), smoothstep(.72, 1., ty) * (.55 + .45 * sideW));
  // by day it deepens overhead, as a real sky does. On wide screens it meets the photograph at its top in the photograph's
  // own sky colour (measured on the cleaned picture: 197,224,251, a touch greyer at the trees), so no band shows where they cross
  float topP = max(uPlate.y + mix(.03, .07, uM.z) * uPlate.z, 130.), tz = clamp(P.y / topP, 0., 1.); // wide: down to the tower's top; at least 130 px deep (a phone turned sideways), for the logo
  vec3 hz0 = mix(L(vec3(176., 211., 248.) / 255.), L(vec3(197., 224., 251.) / 255.), uM.z);
  vec3 hz1 = mix(L(vec3(204., 229., 252.) / 255.), L(vec3(195., 219., 244.) / 255.), uM.z);
  float fz = mix(pow(tz, 2.4), pow(smoothstep(0., 1., tz), 2.4), uM.z); // wide: it arrives at the haze flat, so no line shows where it ends
  vec3 daySky = P.y < topP ? mix(L(vec3(24., 70., 148.) / 255.), hz0, fz) : mix(hz0, hz1, smoothstep(.03, .27, uv.y));
  vec3 sky = mix(mix(night, dawnSky, dawn), daySky, day);

  // the sun: the light it puts in the air, its halo, its corona; its disc behind the house and the leaves
  vec2 dv = P - uSun.xy; float d = length(dv), r = uSun.z, e = max(d - r, 0.);
  vec3 haloC = L(vec3(222., 168., 58.) / 255.);
  vec3 coreC = mix(L(vec3(255., 150., 70.) / 255.), L(vec3(255., 243., 218.) / 255.), smoothstep(.04, .5, h));
  float awake = smoothstep(0., .06, h), M = max(W, H);
  float wide = exp(-pow(d / (mix(.26, .13, day) * M), 2.)) + .35 * exp(-d / (mix(.09, .06, day) * M)), g2 = exp(-e / (r * 1.9)), corona = exp(-e / (r * .26));
  vec3 air = mix(L(vec3(255., 156., 84.) / 255.), vec3(1., .95, .86), day) * wide * (.5 * dawn + .16 * day) * awake * mix(1., smoothstep(0., 90., P.y), .8); // the zenith stays deep: the sun's broad light thins toward the top edge, where the logo and the toggles are
  air += mix(L(vec3(240., 150., 70.) / 255.), haloC, awake) * g2 * uL.w + mix(haloC * 1.6, vec3(1., .93, .8), day) * corona * .85 * awake;
  // stars: a sparse sky over a city
  vec2 cell = floor(P / 17.), f = fract(P / 17.);
  float rnd = hash(cell), sd = length((f - vec2(hash(cell + 3.1), hash(cell + 7.7))) * 17.) * uDpr;
  float tw = still > .5 ? .8 : .55 + .45 * sin(t * (.7 + 2. * rnd) + rnd * 60.);
  float st = step(.88, rnd) * exp(-sd * sd * .55) * (.25 + .75 * hash(cell + 1.3)) * tw;
  sky += vec3(.75, .88, 1.) * st * starsOn * .55 * smoothstep(hy * .92, hy * .3, P.y) * (1. - g2);

  // the house: their photograph as the albedo of things, lit by the hour
  vec3 alb = L(ph);
  float la = dot(alb, vec3(.2126, .7152, .0722));
  vec3 nightAmb = mix(vec3(la), alb, .3) * sqrt(la + .02) * vec3(.034, .060, .072) * (1. - .55 * smoothstep(.72, 1., uv.y)); // the sky's light, weaker toward the near ground
  vec3 dawnAmb = mix(vec3(la), alb, .55) * vec3(.105, .10, .122);
  vec3 col = mix(mix(nightAmb, dawnAmb, dawn), alb, day);
  // the house's own lights: what they light, and the fixtures
  float irr = min(mk.b, .84) / .84, em = smoothstep(.85, .97, mk.b); irr = max(irr, em);
  vec3 lampC = L(vec3(255., 201., 120.) / 255.);
  col += alb * lampC * irr * 1.7 * lamps + (lampC * 2.8 + vec3(1., .82, .55) * em * 1.6) * em * lamps + lampC * irr * irr * .09 * lamps; // and the haze of their light
  // the pool, lit from within at night; the sun on it by day
  float water = max(0., 2. * mk.g - 1.), spill = min(1., 2. * mk.g);
  vec3 poolC = L(vec3(28., 186., 204.) / 255.);
  vec2 q = (pu - vec2(.15, .775)) * vec2(1., 2.8), q2 = (pu - vec2(.39, .745)) * vec2(1., 2.8), q3 = (pu - vec2(.655, .703)) * vec2(1., 2.8);
  float pl = .5 + 1.1 * exp(-dot(q, q) / .011) + .95 * exp(-dot(q2, q2) / .011) + .8 * exp(-dot(q3, q3) / .006);
  float ca = caustic(pu * vec2(70., 172.) + 3., still > .5 ? 7.3 : t * .5);
  float rip = clamp((la - .25) * 1.6, 0., 1.);
  vec3 poolN = poolC * pl * (.72 + .45 * ca + .08 * rip);
  col = mix(col, mix(col, poolN, .92), water * clamp(lamps, 0., 1.));
  col += alb * poolC * spill * (1. - water) * .85 * clamp(lamps, 0., 1.);
  float glint = water * smoothstep(.4, .85, h) * exp(-pow((P.x - uSun.x) / (r * 2.4), 2.)) * pow(ca, 3.) * 5.;
  col += vec3(1., .97, .9) * glint;

  // a rim of light where the sun stands just behind an edge of the house
  if (d < r * 7. && shown > .5 && uv.x >= 0. && uv.y >= 0.) {
    vec2 uo = clamp(uv + normalize(-dv + 1e-4) * 2.2 / uPlate.z, 0., 1.);
    float ao = textureLod(uMask, uo, max(0., lod - 1.)).r * key(textureLod(uPhoto, uo, lod).rgb);
    col += haloC * clamp(ao - a, 0., 1.) * exp(-e / (r * .9)) * (uL.w * 1.6 + 1.1 * dawn) * (1. - day);
  }

  // the sky goes in where the photograph has sky. By day, near the treeline and the tower, it is the photograph's own sky
  // that shows, so the leaves keep their own edges; higher up it fades into ours
  float own = smoothstep(.45, .85, day) * mix(smoothstep(.03, .14, uv.y), smoothstep(0., .3, uv.y), uM.z) * shown; // wide: from the top, slowly
  col = mix(col, mix(sky, alb, own) + air, a);
  float disc = 1. - smoothstep(r - 1., r + .7, d);
  col = mix(col, coreC * (1.15 - .4 * (d * d) / (r * r)) * mix(11., 13., day), disc * a);
  // the glare of a sun that can be seen, over the roof and the leaves as well
  col += mix(haloC * 1.3, vec3(1., .92, .78), .5 + .5 * day) * (corona * .9 + g2 * .16) * uSun.w;

  // a quiet vignette, then film's shoulder: bright warm light goes to white, not to yellow
  vec2 vg = (P - vec2(.5 * W, .46 * H)) / vec2(W, H);
  col *= 1. - .32 * smoothstep(.25, .9, dot(vg, vg) * 2.2) * (1. - .6 * day);
  col = mix(col, .8 + .2 * (1. - exp(-(col - .8) / .2)), step(.8, col)); // each channel bends over above .8: a burning orange goes yellow, then white
  vec3 outc = S(col) + (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) / 255.;
  o = vec4(outc, 1.);
}`;

export function makeScene(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['uPhoto', 'uMask', 'uExt', 'uExtM', 'uE', 'uRes', 'uDpr', 'uPlate', 'uSun', 'uL', 'uM']) U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.uPhoto, 0); gl.uniform1i(U.uMask, 1); gl.uniform1i(U.uExt, 2); gl.uniform1i(U.uExtM, 3);
  const tex = [gl.createTexture(), gl.createTexture(), gl.createTexture(), gl.createTexture()];
  const blank = new Uint8Array([3, 23, 26, 255]);
  tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank); });
  let ready = 0;
  function upload(i, im) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready |= 1 << i;
  }
  return {
    gl,
    get ready() { return (ready & 3) === 3; },
    upload,
    lost: () => gl.isContextLost(),
    draw(s) { // s: { w, h, dpr, plate:[x,y,size], sun:[x,y,r,vis], L:[h,lamps,t,halo], horizon, feather, still }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uDpr, s.dpr);
      gl.uniform3f(U.uPlate, ...s.plate); gl.uniform4f(U.uSun, ...s.sun); gl.uniform4f(U.uL, ...s.L);
      gl.uniform4f(U.uM, (ready & 3) === 3 ? 1 : 0, s.horizon, s.feather, s.still ? 1 : 0); gl.uniform1f(U.uE, (ready & 12) === 12 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
