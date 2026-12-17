// A.CONSTANT, « La vague » (version 2): the sea washes a name and a jewel off the sand, and leaves the next ones.
// The sand, the shell, the jewels and their names are photographs (design/photo/); the moving water is one short film
// (design/film/). Both meet here, in WebGL2: the sharp picture stays, the film only brings its water over it.
// Team only, after the #: k=1 starts on that piece · t=3.2 holds the film at that second · auto plays by itself · bare hides the words ·
// rec waits for a recorder, which moves the time itself (window.tick, design/film/record.mjs).

const $ = (id) => document.getElementById(id), root = document.documentElement;
const stage = $('stage'), words = $('words'), nameEl = $('name'), lineEl = $('line'), byEl = $('by'), sheet = $('sheet'), bell = $('sound');
const hp = new URLSearchParams(location.hash.slice(1));
const HOLD = hp.has('t') ? +hp.get('t') : -1, AUTO = hp.has('auto'), REC = hp.has('rec');
let virtual = 0; const clock = () => (REC ? virtual : performance.now());
if (hp.has('bare')) root.classList.add('bare');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const along = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return mix(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };

// ---------------- the four waves ----------------
const VIA = 'wa'; // 'tel' calls the boutiques' landlines instead of writing on WhatsApp: the one word to change
const SHOPS = { b1: { wa: '2250506250625', tel: '+2252721351009' }, b2: { wa: '2250709020909', tel: '+2252722442095' } };
const STORY = JSON.parse($('story').textContent);
const after = (k) => (k >= STORY.length - 1 ? 1 : k + 1);
let k = clamp(+(hp.get('k') || 0), 0, STORY.length - 1);

// ---------------- the picture and its place on the screen ----------------
const VIEWS = {
  phone: { w: 1152, h: 2048, cut: [.5, .7], word: [.14, .785] },     // cut: how much of what does not fit is taken from the left / the top
  desk: { w: 2048, h: 1152, cut: [.15, .5], word: [.058, .592] },   // word: where the name in the sand starts, and where it ends below
};
let view, V, M = [1, 1, 0, 0], vw = 0, vh = 0;
function place() {
  vw = root.clientWidth; vh = stage.clientHeight;
  const was = view; view = vw / vh >= .9 ? 'desk' : 'phone'; V = VIEWS[view];
  const s = Math.max(vw / V.w, vh / V.h), W = V.w * s, H = V.h * s, x = (W - vw) * V.cut[0], y = (H - vh) * V.cut[1];
  M = [vw / W, vh / H, x / W, y / H];
  root.style.setProperty('--wx', (V.word[0] * W - x).toFixed(1) + 'px'); root.style.setProperty('--wy', (V.word[1] * H - y).toFixed(1) + 'px');
  root.dataset.view = view; fit();
  return was && was !== view;
}
function fit() { // large letters (a phone's own setting) take all the room there is under the name, and no more
  const over = () => words.scrollHeight > words.clientHeight + 1 || [...words.children].some((e) => e.offsetWidth > words.clientWidth + 1);
  let f = 1; words.style.setProperty('--fit', f); words.classList.remove('tight'); if (!over()) return;
  words.classList.add('tight'); while (over() && f > .5) words.style.setProperty('--fit', f = +(f - .03).toFixed(2)); // the second hint goes first
}
place(); if (document.fonts) document.fonts.ready.then(fit);
const ext = /\.avif$/.test(stage.querySelector('img').currentSrc) ? 'avif' : 'webp'; // the browser has already chosen, for the first picture
const pic = (n) => `assets/img/${view}-${n}.${ext}`;

// ---------------- the words ----------------
function say(i) {
  const s = STORY[i]; nameEl.textContent = s.name; lineEl.textContent = s.line; byEl.textContent = s.by || ''; byEl.hidden = !s.by;
  words.dataset.k = i; stage.setAttribute('aria-label', s.alt); fit();
}
const talk = (on) => words.classList.toggle('in', on);

// ---------------- the boutiques ----------------
const link = (id) => (VIA === 'tel' ? 'tel:' + SHOPS[id].tel : 'https://wa.me/' + SHOPS[id].wa + '?text=' + encodeURIComponent(STORY[k].msg));
let open = false;
function openSheet() {
  for (const id of ['b1', 'b2']) { $(id).href = link(id); if (VIA === 'tel') $(id).removeAttribute('target'); }
  if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', '');
  requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('up')));
  open = true; try { history.pushState({ sheet: 1 }, ''); } catch (_) {}
}
function closeSheet(back) {
  if (!open) return; open = false; sheet.classList.remove('up');
  setTimeout(() => { if (sheet.open && sheet.close) sheet.close(); else sheet.removeAttribute('open'); $('write').focus({ preventScroll: true }); }, 260);
  if (!back) try { if (history.state && history.state.sheet) history.back(); } catch (_) {}
}
$('write').addEventListener('click', openSheet);
$('close').addEventListener('click', () => closeSheet());
sheet.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
sheet.addEventListener('click', (e) => { const r = sheet.getBoundingClientRect(); if (e.target === sheet && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) closeSheet(); });
addEventListener('popstate', () => closeSheet(true));

// ---------------- the sound of the sea, made here, off until asked for ----------------
let sea = null;
function makeSea(c) {
  const n = c.sampleRate * 6, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let a0 = 0, a1 = 0, a2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a0 = .997 * a0 + w * .029; a1 = .965 * a1 + w * .098; a2 = .57 * a2 + w * .30; d[i] = (a0 + a1 + a2 + w * .05) * .55; }
    for (let i = 0; i < 4000; i++) d[i] = mix(d[n - 4000 + i], d[i], i / 4000); // no click where it loops
  }
  const out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
  const band = (type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start(0, Math.random() * 3); return { fl, g }; };
  return { c, out, low: band('lowpass', 260, .3), mid: band('bandpass', 720, .35), top: band('highpass', 3200, .2) };
}
const swell = (w, time) => { // how loud its three voices are, w seconds into the film (-1: at rest)
  const lap = .5 + .5 * Math.sin(time * .85);
  return w < 0 ? [.30 + .12 * lap, .05 + .07 * lap, .008 + .012 * lap] : [along([[0, .4], [2, .55], [3, 1.1], [3.8, .95], [5, .5], [6.5, .35]], w), along([[0, .12], [1.2, .34], [2.4, .6], [3.1, 1], [4, .7], [5.2, .34], [6.5, .1]], w), along([[0, .03], [1, .07], [2.6, .13], [3.4, .30], [4.4, .34], [5.6, .20], [6.5, .02]], w)];
};
const voice = (s, at, w, time) => swell(w, time).forEach((x, i) => [s.low, s.mid, s.top][i].g.gain.setTargetAtTime(x, at, .12));
const hear = (time) => { if (sea) voice(sea, sea.c.currentTime, phase === 'rest' ? -1 : T, time); };
bell.addEventListener('click', () => {
  const on = bell.getAttribute('aria-pressed') !== 'true';
  const C = window.AudioContext || window.webkitAudioContext; if (on && !sea && C) sea = makeSea(new C()); if (!sea) return;
  sea.c.resume(); sea.out.gain.setTargetAtTime(on ? .8 : 0, sea.c.currentTime, on ? .5 : .15);
  bell.setAttribute('aria-pressed', on); bell.setAttribute('aria-label', on ? bell.dataset.off : bell.dataset.on);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && film && !film.own && phase !== 'rest' && phase !== 'stills') film.v.play().catch(() => {}); // the ordinary player was stopped with the page
  if (sea) document.hidden ? sea.c.suspend() : bell.getAttribute('aria-pressed') === 'true' && sea.c.resume();
});

// ---------------- without WebGL, without film, or without motion: the same pictures, one touch to the next ----------------
function stills() {
  if (phase === 'stills') return; root.classList.add('stills'); phase = 'stills';
  let img = stage.querySelector('img'), busy = false;
  const show = async (i) => {
    if (busy) return; busy = true; talk(false);
    const n = new Image(), cv = stage.querySelector('canvas'); n.className = 'over'; n.alt = STORY[i].alt; n.src = pic(STORY[i].id);
    try { await Promise.race([n.decode(), new Promise((_, no) => setTimeout(no, 12000))]); } catch (_) { // not here: the picture before stays, the next touch asks again
      n.src = ''; if (img.closest('picture')) { if (cv) cv.remove(); k = 0; say(0); } busy = false; return talk(true);
    }
    stage.append(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add('on')));
    setTimeout(() => { if (img.closest('picture')) img.closest('picture').remove(); else img.remove(); if (cv) cv.remove(); img = n; k = i; say(i); talk(true); busy = false; }, 420);
  };
  show(k || 1); stage.removeAttribute('role'); stage.removeAttribute('aria-label');
  stage.addEventListener('click', () => show(after(k)));
  addEventListener('keydown', (e) => { if (e.target === stage && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown')) { e.preventDefault(); show(after(k)); } });
  addEventListener('resize', () => { if (place()) show(k); });
}

// ---------------- the scene ----------------
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D A, B, F, F0, E;                    // the picture now, the next one, the film, the film at rest, fine bubbles
uniform vec4 M;
uniform float desk, t, run, pull, edge, roll, melt, swap, gleam, flow;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float grain(vec2 p){ vec3 q = fract(p.xyx*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float lum(vec3 c){ return dot(c, vec3(.30,.59,.11)); }
vec2 turn(vec2 u){ return desk>.5 ? 1.-u.yx : u; }    // picture to beach and back: on the beach, y runs from the sea to the dry sand
vec3 ground(vec2 b){ vec2 u = turn(b); return swap<.5 ? texture(A,u).rgb : texture(B,u).rgb; }
vec3 un(vec3 c){ return c*sqrt(c); }                  // the film is kept with its dark tones lifted, so that its compression spares them
vec3 reel(vec2 b, float l){ return un(textureLod(F,b,l).rgb); }
vec3 rest(vec2 b, float l){ return un(textureLod(F0,b,l).rgb); }
float film(vec2 b){ return lum(reel(b,3.)); }
void main(){
  vec2 b = turn(v*M.xy + M.zw);
  float calm = 1.-run;
  // the sea at rest: its edge laps, its surface drifts, the sun glitters on it
  vec2 q = b; bool sea = b.y < .35 && calm > 0.;
  if (sea) {
    float lap = .0042*sin(t*.85+b.x*2.3) + .0020*sin(t*1.43+b.x*6.1+1.);
    q.y -= (lap*calm*smoothstep(.326,.268,b.y) + pull*smoothstep(.350,.305,b.y))*smoothstep(-.01,.15,b.y);   // nothing moves at the very edge of the picture
    q += vec2(.0030,.0017)*(vec2(n(b*vec2(11,19)+t*.42), n(b*vec2(13,17)-t*.37+7.))-.5)*calm*smoothstep(.29,.12,b.y);
  }
  vec3 g = ground(q), c = g;
  if (sea) c *= 1. + smoothstep(.42,.80,lum(g))*smoothstep(.27,.16,b.y)*calm*(n(b*vec2(260,460)+vec2(t*2.1,-t*1.7))-.45)*1.1;
  if (run > 0.) {
    vec3 f = un(texture(F,b).rgb), fs = reel(b,1.4), fb = reel(b,2.2), f0 = rest(b,3.);
    float broad = lum(reel(b,4.));
    f = max(f + (f-fs)*.75, vec3(0.));
    // the film is small: its foam gets the bubbles it cannot hold, carried by the water
    vec2 e1 = b*vec2(2.057,3.657) - vec2(0.,flow);
    float bub = (texture(E,e1).r-.5)*.62 + (texture(E,e1*.47+.31).r-.5)*.5;
    float white = smoothstep(.20,.55,lum(fb));
    f *= 1. + bub*1.25*white;
    f += (grain(gl_FragCoord.xy)-.5)*.036*(1.-.7*white);    // and its dark water the grain of the photograph
    float wet = smoothstep(edge+.012, edge-.04, b.y);
    vec2 at = b;                                         // what lies under water moves with it
    if (wet > 0. && b.y > .28) {
      vec2 e = vec2(.011,.0062);
      at += vec2(film(b+vec2(e.x,0.))-film(b-vec2(e.x,0.)), film(b+vec2(0.,e.y))-film(b-vec2(0.,e.y)))*vec2(.022,.0125)*wet;
    }
    g = ground(at);
    float lip = smoothstep(.350,.326,b.y)*wet;           // the thin shadow the resting foam casts on the sand goes when water covers it
    if (lip > 0.) { vec2 u = turn(at); g = mix(g, max(g, min((swap<.5 ? textureLod(A,u,4.) : textureLod(B,u,4.)).rgb, vec3(.115,.160,.185))), lip); }
    float shine = smoothstep(.34,.66,lum(g));
    // the one pebble of the beach rolls away in the film: there, the light is read from around it
    float peb = smoothstep(.062,.030, length((b-vec2(.236,.592))*vec2(1.,1.778)));
    vec3 T = clamp(mix(fb, reel(b,5.5), peb)/max(mix(f0, rest(b,5.5), peb), vec3(.02)), .42, 1.5);
    float m = dot(T,vec3(.3333)); vec3 d = T-m;           // the shadow of the foam may be blue; where water brightens the sand it adds light, hardly a colour
    T = min(m, 1.12) + d*mix(1., min(1., .07/max(max(abs(d.r), max(abs(d.g), abs(d.b))), .001)), smoothstep(.72, 1.04, m));
    T = mix(T, vec3(clamp(dot(T,vec3(.333)), .55, .94)), .70*shine);
    float shade = smoothstep(.11,.24,fb.b-fb.r);
    f = mix(f, lum(f)*vec3(.93,1.01,1.10), .34*shade);     // foam in the shade of dusk: slate, not blue
    float foam = max(smoothstep(.06,.25,lum(f)-min(lum(f0),.24))*(1.-peb*(1.-smoothstep(.30,.42,broad))), shade);
    // thin foam is a veil (what lies under it stays visible), thick foam hides
    vec3 under = g*T, veil = under + f*(1.-under)*mix(1.,.30,shine);
    vec3 w = mix(mix(under, veil, foam), f, foam*max(max(smoothstep(.36,.54,broad), shade), 1.-shine));
    // the thick roll swallows the piece from the top down; the next one comes back first through the holes of the foam
    float thick = smoothstep(.16,.50,lum(reel(b,3.2)));
    float cover = smoothstep(roll-.04, roll-.13, b.y) * (1.-smoothstep(thick*.5, thick*.5+.5, melt));
    w = mix(w, f, cover);
    w = mix(w, f, smoothstep(.335,.285,b.y));
    c = mix(c, w, run);
  }
  float j = smoothstep(.31,.35,b.y)*smoothstep(.70,.64,b.y);
  c *= 1. + gleam*j*smoothstep(.52,.95,lum(c));
  o = vec4(c, 1.);
}`;
const VP = `#version 300 es
in vec3 s; uniform vec4 M; uniform float size; out float a;
void main(){ vec2 q=(s.xy-M.zw)/M.xy; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1); a=s.z; gl_PointSize=size*(.55+.45*min(1.,a)); }`;
const FP = `#version 300 es
precision mediump float; in float a; uniform vec3 tint; out vec4 o;
void main(){ vec2 d=abs(gl_PointCoord*2.-1.); float r=dot(d,d);
  float f=exp(-r*34.)*1.2 + .50*exp(-d.x*30.-d.y*4.6) + .50*exp(-d.y*30.-d.x*4.6); f*=1.-smoothstep(.55,1.,r); o=vec4(tint*f*a,0.); }`;

let gl, prog, stars, U = {}, US = {}, tex = {}, film, phase = 'rest', ready = { film: false }, want = 0, t0 = clock(), born = 0, run = 0, gleam = 0, pend = false, ended = 0, tilt = [0, 0], dpr = 1, T = 0, rate = 0, pull = 0;
const EDGE = [[0, .30], [.5, .44], [1, .56], [1.5, .66], [2, .71], [4.2, .73], [5, .64], [5.5, .53], [6, .42], [6.5, .29]];
const ROLL = [[1.9, -.12], [2.5, .28], [3, .55], [3.5, .95], [3.7, 1.12]];
const FLOW = [[1.9, 0], [3, 1.5], [3.7, 2.35], [4.4, 2.6], [5, 2.5], [6.5, 1.3]];
const SWAP = 3.95, TALK = 5.55, TURN = 1.9;

function shader(vs, fs) {
  const p = gl.createProgram();
  for (const [ty, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
}
function texture(src, old) {
  const x = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
  if (src.blank) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...src.blank, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D); return x;
}
const lately = []; // [when, bytes]: what came in the last two seconds
const net = () => { const t = performance.now(); while (lately.length && t - lately[0][0] > 2000) lately.shift(); return lately.length ? lately.reduce((n, x) => n + x[1], 0) / Math.max(.3, (t - lately[0][0]) / 1000) : 0; }; // bytes a second
async function load(url, tell) { // a phone's network stalls and drops: what has come is kept (and told), the rest is asked for again, six times in a row at most
  let b = new Uint8Array(0), have = 0;
  for (let bad = 0; ;) {
    const from = have, stop = new AbortController(); let bell; const watch = (ms) => { clearTimeout(bell); bell = setTimeout(() => stop.abort(), ms); };
    try {
      watch(8000 + 6000 * bad); const r = await fetch(url, { signal: stop.signal, headers: have ? { Range: `bytes=${have}-` } : {} }); if (!r.ok) throw new Error(r.status + ' ' + url);
      let at = r.status === 206 ? have : 0; const size = at + (+r.headers.get('content-length') || 0), body = r.body.getReader();
      for (;;) {
        const { done, value } = await body.read(); if (done) break; watch(5000); lately.push([performance.now(), value.length]);
        if (at + value.length > b.length) { const w = new Uint8Array(Math.max(size, at + value.length, b.length * 2)); w.set(b.subarray(0, have)); b = w; }
        b.set(value, at); at += value.length; if (at > have) { have = at; if (tell) tell(b, have); }
      }
      if (at < size) throw new Error('cut short ' + url); clearTimeout(bell); return b.subarray(0, have);
    } catch (e) { clearTimeout(bell); if (have > from) bad = 0; if (++bad > 5 || /^404/.test(e.message)) throw e; await new Promise((ok) => setTimeout(ok, Math.min(5000, 350 * 2 ** bad))); }
  }
}
async function image(url, tell) {
  const b = new Blob([await load(url, tell)], { type: 'image/' + ext });
  if (window.createImageBitmap) try { return await createImageBitmap(b); } catch (_) {}
  const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i;
}
const loads = {}, miss = {}; // miss: the bytes a piece still lacks, once it has begun to come
function piece(i) { const id = view + '-' + STORY[i].id; return loads[id] || (loads[id] = image(`assets/img/${id}.${ext}`, (b, n) => { miss[id] = b.length - n; }).then((im) => { tex[id] = texture(im); im.close && im.close(); return id; }, (e) => { setTimeout(() => { delete loads[id]; }, 3000); throw e; })); } // a later wave asks again
const has = (i) => tex[view + '-' + STORY[i].id];

// ---------------- the film, picture by picture, at the speed of the hand ----------------
// Its pictures are decoded one at a time and two neighbours are blended, so the water can follow even a slow finger.
// The first ones are enough to start: the sea answers the hand while the rest of the film is still on its way.
// A browser that cannot do that plays the same file as an ordinary film, at its own speed.
function unpack(buf) { // our own file (design/film/encode.swift): one H.264 track, whose few tables are read here
  const d = new DataView(buf), u = (p) => d.getUint32(p), name = (p) => String.fromCharCode(...new Uint8Array(buf, p, 4));
  const box = (n, [from, to]) => { for (let p = from; p < to && u(p) > 7; p += u(p)) if (name(p + 4) === n) return [p + 8, p + u(p)]; };
  const media = ['moov', 'trak', 'mdia'].reduce((at, n) => box(n, at), [0, buf.byteLength]), head = box('mdhd', media)[0], scale = u(head + (d.getUint8(head) ? 20 : 12));
  const at = ['minf', 'stbl'].reduce((b, n) => box(n, b), media), get = (n) => box(n, at);
  const runs = (n) => { const b = get(n), L = []; if (b) for (let i = 0; i < u(b[0] + 4); i++) for (let c = u(b[0] + 8 + i * 8); c--;) L.push(d.getInt32(b[0] + 12 + i * 8)); return L; };
  const step = runs('stts'), late = runs('ctts'), z = get('stsz')[0], c = get('stco')[0], m = get('stsc')[0], list = [];
  for (let k = 0, e = 0, i = 0, t = 0; k < u(c + 4); k++) {
    while (e + 1 < u(m + 4) && u(m + 20 + e * 12) <= k + 1) e++;
    for (let p = u(c + 8 + k * 4), n = u(m + 12 + e * 12); n-- && i < u(z + 8); i++) { const size = u(z + 4) || u(z + 12 + i * 4); list.push({ type: i ? 'delta' : 'key', timestamp: t + (late[i] || 0), at: p, size }); p += size; t += step[i]; }
  }
  const zero = Math.min(...list.map((x) => x.timestamp)); for (const x of list) x.timestamp = Math.round((x.timestamp - zero) / scale * 1e6);
  const e = get('stsd')[0] + 8, avcc = new Uint8Array(buf.slice(...box('avcC', [e + 86, e + u(e)])));
  return { list, config: { codec: 'avc1.' + [...avcc.slice(1, 4)].map((x) => x.toString(16).padStart(2, '0')).join(''), description: avcc, codedWidth: d.getUint16(e + 32), codedHeight: d.getUint16(e + 34) } };
}
const FB = `#version 300 es
precision mediump float; uniform sampler2D A, B; uniform float m; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = mix(texelFetch(A,p,0), texelFetch(B,p,0), m); }`;
async function frames(reel) { // reel: the file as it comes (b, its bytes; have, how many)
  const { list, config } = unpack(reel.b.buffer); if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('no H.264 here');
  const W = config.codedWidth, H = config.codedHeight, end = Math.max(...list.map((x) => x.timestamp)) / 1e6, total = Math.max(...list.map((x) => x.at + x.size));
  let n = 0, m = 0, out = 0, q = [], a = 0, b = -1, fail = null, was = '', dec = null;              // a and b: the times of the two pictures being blended
  const come = () => { while (m < list.length && list[m].at + list[m].size <= reel.have) m++; return m; }; // how many of its pictures are here
  const feed = () => { come(); while (!fail && n < m && dec.decodeQueueSize + q.length < 5) { const { type, timestamp, at, size } = list[n++]; dec.decode(new EncodedVideoChunk({ type, timestamp, data: new Uint8Array(reel.b.buffer, at, size) })); if (n === list.length) dec.flush().catch(() => {}); } };
  const blend = shader(VS, FB), ua = gl.getUniformLocation(blend, 'A'), ub = gl.getUniformLocation(blend, 'B'), um = gl.getUniformLocation(blend, 'm'), fbo = gl.createFramebuffer();
  const bare = (src, old) => { const x = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const f of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${f}_FILTER`], gl.NEAREST); return x; };
  const self = {
    own: true, end,
    get dead() { return !!fail || dec.state === 'closed'; },
    far: () => (come() === list.length ? 99 : (m - 2 - Math.max(3, n - out)) * end / (list.length - 1)), // the second up to which what is here can play
    lacks: () => Math.max(0, total - reel.have),
    rewind(fresh) { q.forEach((f) => f.close()); q = [];
      if (dec && !fresh && !self.dead) dec.reset(); else { if (dec && dec.state !== 'closed') dec.close(); fail = null; dec = new VideoDecoder({ output: (f) => { out++; q.push(f); }, error: (e) => { fail = e; } }); dec.ondequeue = feed; } // a phone may have taken the decoder back while the page was resting
      dec.configure(config); n = out = 0; a = 0; b = -1; was = ''; feed(); },
    show(T) { // puts the film at T on its texture; gives back the time it could reach
      while ((b < 0 || b < T) && q.length) { const f = q.shift(), t = f.timestamp / 1e6; [tex.a, tex.b] = [tex.b, tex.a]; tex.b = bare(f, tex.b); if (!tex.film0) tex.film0 = texture(f); f.close(); a = b < 0 ? t : b; b = t; }
      feed(); if (fail) throw fail; if (b < 0) return 0;
      T = Math.min(T, b); const m = b > a ? clamp((T - a) / (b - a), 0, 1) : 1, key = b + ' ' + m; if (key === was) return T; was = key;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.useProgram(blend); gl.bindBuffer(gl.ARRAY_BUFFER, prog.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.a || tex.b); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.b); gl.uniform1i(ua, 0); gl.uniform1i(ub, 1); gl.uniform1f(um, m); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.film); gl.generateMipmap(gl.TEXTURE_2D);
      return T;
    },
    async ahead(T) { for (let i = 0; i < 1500 && !fail && Math.max(b, ...q.map((f) => f.timestamp / 1e6)) < Math.min(T, end) - 1e-4; i++) { feed(); await new Promise((ok) => setTimeout(ok, 4)); } }, // for the recorder: decoded, not shown
    async reach(T) { for (let i = 0; i < 1500 && !fail && b < Math.min(T, end) - 1e-4; i++) { if (q.length) self.show(Math.min(T, end)); else { feed(); await new Promise((ok) => setTimeout(ok, 4)); } } if (fail) throw fail; },
  };
  tex.film = texture({ blank: [W, H] }); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.film, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  self.rewind(); for (let i = 0; i < 400 && !q.length && !fail && !reel.bad; i++) { feed(); if (n === m && m < list.length) i--; await new Promise((ok) => setTimeout(ok, 10)); } // four seconds, not counting the network's
  gl.getError(); if (q.length) self.show(0); if (fail || b < 0 || gl.getError()) { q.forEach((f) => f.close()); if (dec.state !== 'closed') dec.close(); throw fail || new Error('no picture came out'); }
  return self;
}
function ordinary(buf) { // the same file in a plain player
  return new Promise((ok, no) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; for (const x of ['muted', 'playsinline']) v.setAttribute(x, ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; stage.prepend(v);
    let seen = -1; const self = {
      own: false, v, get end() { return v.duration - .05; },
      rewind() { v.pause(); v.currentTime = 0; seen = -1; },
      show() { const t = v.currentTime; if (v.readyState > 1 && Math.abs(t - seen) > .004) { seen = t; tex.film = texture(v, tex.film); if (!tex.film0) tex.film0 = texture(v); } return v.ended ? v.duration : t; },
      async reach(T) { await new Promise((done) => { v.onseeked = done; v.currentTime = T; }); },
    };
    v.onerror = no; v.onloadeddata = () => ok(self); v.src = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' })); v.load();
    setTimeout(() => { if (v.readyState < 2) v.play().then(() => { v.pause(); v.currentTime = 0; ok(self); }).catch(no); }, 2500); // a phone may wait for a first play before it decodes anything
  });
}
async function loadFilm() { // done as soon as the film can start; film.reel.all, when all of it is here
  const wide = view === 'desk', reel = { b: null, have: 0 }; let some, f = null; const first = new Promise((ok) => { some = ok; });
  reel.all = load(wide ? 'assets/vague.mp4' : 'assets/vague-phone.mp4', (b, n) => { reel.b = b; reel.have = n; if (n > (wide ? 12e4 : 6e4)) some(); }); reel.all.catch((e) => { reel.bad = e; });
  if (window.VideoDecoder && !hp.has('player')) try { await Promise.race([first, reel.all]); f = await frames(reel); } catch (e) { if (reel.bad) throw e; console.info('La vague: ordinary player', e && e.message); tex.film = tex.film0 = null; }
  film = f || await ordinary(await reel.all); film.reel = reel; ready.film = true;
}

const soon = () => { const id = view + '-' + STORY[after(k)].id; return ready.film && (tex[id] ? 0 : film.own && id in miss ? miss[id] : 1e9) + (film.own ? film.lacks() : 0) <= 8 * net(); }; // what the wave still lacks will be here in time
let shy = false, stuck = 0; // shy: the ordinary player, on a phone saving its battery, starts only from a finished touch
function start(how, sure) { // a wave leaves; sure: straight from a finished touch, a click or a key
  if (phase !== 'rest' || open || (shy && !sure)) return;
  if (!has(after(k))) piece(after(k)).catch(() => {}); if (!soon()) { pend = true; return; }
  if (film.dead) film.rewind();
  pend = false; phase = film.own ? how : 'go'; T = 0; rate = how === 'drag' ? .2 : .7; want = 0; stuck = moved = clock(); talk(false); if (phase === 'drag') hand();
  if (!film.own) film.v.play().catch(() => { if (sure) return stills(); shy = true; phase = 'rest'; talk(true); });
}
function arrive(fresh) { // the water is back where it was
  k = after(k); phase = 'rest'; ended = born = clock(); film.rewind(fresh); piece(after(k)).catch(() => {});
}

// the hand
let down = null;
const hand = () => { if (!down) return; want = 0; for (let s = 0; s <= 2; s += .05) if (along(EDGE, s) <= .30 + down.d) want = s; if (want >= TURN) phase = 'go'; }; // the film's second where the sea reaches the finger
const axis = (e) => { const dx = (e.clientX - down.x) / vw * M[0], dy = (e.clientY - down.y) / vh * M[1]; return view === 'desk' ? Math.max(-dx, dy * .6) : dy; };
stage.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, y: e.clientY, at: performance.now(), d: 0 }; try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
stage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') tilt = [e.clientX / vw * 5, e.clientY / vh * 5];
  if (!down) return; const d = down.d = axis(e);
  if (phase === 'rest' && d > .012) start('drag');
  if (phase === 'drag') hand();
});
const up = () => { if (!down) return; const quick = performance.now() - down.at < 350; if (phase === 'drag') phase = 'go'; else if (phase === 'rest' && (quick || pend || shy)) start('go', true); down = null; };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
let wheel = 0;
addEventListener('wheel', (e) => { // a trackpad keeps rolling after the fingers have left: only a new push brings a new wave
  if (open || phase !== 'rest' || clock() - ended < 700) { wheel = 0; return; }
  wheel = Math.max(0, wheel + Math.max(e.deltaY, -e.deltaX)); if (wheel > 40) { wheel = 0; start('go', true); }
}, { passive: true });
addEventListener('keydown', (e) => { if (!open && (e.key === 'ArrowDown' || ((e.key === ' ' || e.key === 'Enter') && e.target === stage))) { e.preventDefault(); start('go', true); } });
if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) addEventListener('deviceorientation', (e) => { if (e.beta != null) tilt = [e.gamma / 9, e.beta / 9]; });

let FLASH = {}, rnd = [];
for (let i = 0; i < 64; i++) rnd.push([Math.random(), Math.random(), Math.random()]);
function flashes(time, level) {
  const P = FLASH[view + '-' + STORY[k].id]; if (!P || level < .02) return;
  const d = new Float32Array(P.length * 3);
  P.forEach((q, i) => {
    const r = rnd[i % 64], x = (time * (.10 + .10 * r[0]) + r[1] * 7 + tilt[0] * (.35 + r[2]) + tilt[1] * (.35 + r[0])) % 1, y = (x + 1) % 1;
    d.set([q[0] / 1000, q[1] / 1000, Math.exp(-(((y - .5) / .035) ** 2)) * (.5 + .7 * r[2]) * level], i * 3);
  });
  gl.useProgram(stars); gl.bindBuffer(gl.ARRAY_BUFFER, stars.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.uniform4fv(US.M, M); gl.uniform1f(US.size, 46 * dpr); gl.uniform3fv(US.tint, STORY[k].id === 'blue' ? [.86, .95, 1] : [1, .93, .78]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, P.length); gl.disable(gl.BLEND);
}
function resize() {
  const turned = place(); dpr = Math.min(devicePixelRatio || 1, cap, 2200 / Math.max(vw, vh));
  gl.canvas.width = Math.round(vw * dpr); gl.canvas.height = Math.round(vh * dpr); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  if (turned) piece(k).then(() => piece(after(k))).catch(() => {});
}
let beat = 0, slow = 0, cap = REC ? 3 : 2, last = 0, seen = 0, moved = 0, broke = 0;
function pace(d) { // a device that cannot keep up gets a slightly coarser picture, twice at most; 30 a second (33 ms) is a phone saving its battery, not a slow one
  if (phase === 'rest' || d > 200) return; slow = slow * .95 + d * .05;
  if (slow > 40 && cap > 1 && clock() - t0 > 3000) { cap = cap > 1.5 ? 1.5 : 1; slow = 16; resize(); }
}
const FULL = 3.8; // the second when the foam hides everything: there the sea can wait for the next piece
function flow(dt, now) { // the film's time: it runs after the finger, then at the sea's own speed, and never stops dead
  let room = 99; if (HOLD >= 0) T = film.show(HOLD);
  else if (film.own) {
    const aim = phase === 'drag' ? clamp((want - T) * 7, .14, 3) : T < TURN ? 1.15 : T > 5.4 ? .85 : 1;
    room = Math.min(film.far(), has(after(k)) ? 99 : FULL) - T; // on a slow network the water slows down rather than stop
    rate += (aim - rate) * (1 - Math.exp(-dt * (phase === 'drag' ? 16 : 6))); rate = Math.min(rate, Math.max(0, room * 2)); T = film.show(Math.min(T + rate * dt, film.end));
  } else { T = film.show(); if (T > .05) stuck = 0; else if (stuck && now - stuck > 3000) throw new Error('the film does not play here'); }
  if (Math.abs(T - seen) > .001) { seen = T; moved = now; } else if (HOLD < 0 && now - moved > (!film.own ? 4000 : room < .1 ? 9000 : 2500)) throw new Error('the film has stopped');
}
function draw(now) {
  if (phase === 'stills') return;
  if (HOLD < 0 && !REC) { requestAnimationFrame(draw); if (phase === 'rest' && run <= 0 && gleam < .02 && pull < .0005 && !down && now - t0 > 1400 && (beat = !beat)) return; pace(now - last); }
  const dt = clamp((now - last) / 1000, 0, .05), time = (now - t0) / 1000; if (now - last > 400) moved = now; last = now;
  if (phase !== 'rest') {
    let lost = false;
    try { flow(dt, now); } catch (e) { console.info('La vague:', e && e.message); if (!film.own || !has(after(k)) || ++broke > 2) return stills(); lost = true; }
    if ((lost || T > TALK) && !words.classList.contains('in')) { say(after(k)); talk(true); gleam = 1; }
    if (lost) try { arrive(true); } catch (_) { return stills(); } else if (HOLD < 0 && T >= film.end - .002) { broke = 0; arrive(); }
  } else if (HOLD < 0 && (pend || (root.dataset.ready && !AUTO && k === 0 && !down && now - born > 7000 && !open) || (AUTO && now - born > (k ? 4200 : 2600)))) start(down && down.d > .012 ? 'drag' : 'go');
  const on = phase !== 'rest', at = on ? T : 6.5;
  run = on ? (HOLD >= 0 ? 1 : Math.min(1, run + dt / .12)) : Math.max(0, run - dt / .55); gleam *= Math.exp(-dt * 1.7);
  const tug = on ? 0 : Math.max(down ? clamp(down.d * .4, 0, .03) : 0, pend ? .014 + .011 * Math.sin(time * 2.6) : 0); // before the film is there, the edge of the sea answers the finger, then swells until the wave can leave
  pull += (tug - pull) * (1 - Math.exp(-dt * 9));
  const now1 = has(k), next = on && has(after(k)) ? has(after(k)) : now1;
  if (now1) {
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, prog.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    [[now1, 'A'], [next, 'B'], [tex.film || now1, 'F'], [tex.film0 || tex.film || now1, 'F0'], [tex.foam || tex.plain, 'E']].forEach(([x, u], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(U[u], i); });
    gl.activeTexture(gl.TEXTURE0);
    for (const [u, x] of Object.entries({ desk: view === 'desk' ? 1 : 0, t: time, run: tex.film0 ? run : 0, pull, edge: along(EDGE, at), roll: along(ROLL, at), melt: on ? ease(4.15, 5.25, at) : 1, flow: along(FLOW, at), swap: on && at > SWAP ? 1 : 0, gleam: gleam * .55 })) gl.uniform1f(U[u], x);
    gl.uniform4fv(U.M, M); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!on) flashes(time, 1 - run);
  }
  hear(time);
}
async function scene() {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
  prog = shader(VS, FS); stars = shader(VP, FP);
  for (const u of ['A', 'B', 'F', 'F0', 'E', 'flow', 'pull', 'M', 'desk', 't', 'run', 'edge', 'roll', 'melt', 'swap', 'gleam']) U[u] = gl.getUniformLocation(prog, u);
  for (const u of ['M', 'size', 'tint']) US[u] = gl.getUniformLocation(stars, u);
  prog.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, prog.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); stars.buf = gl.createBuffer();
  gl.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); let again = false; try { again = Date.now() - (+sessionStorage.getItem('vague') || 0) > 60000; if (again) sessionStorage.setItem('vague', Date.now()); } catch (_) {}
    if (again) location.reload(); else { cv.remove(); stills(); }
  });
  resize(); addEventListener('resize', resize);
  tex.plain = texture(new ImageData(new Uint8ClampedArray([128, 128, 128, 255]), 1, 1));
  await piece(k); stage.append(cv);
  piece(after(k)).catch(() => {}); // the next piece is asked for before the film: GitHub sends one file after the other, and the first wave would wait for the whole film
  const foam = image('assets/img/ecume.' + ext).then((im) => { tex.foam = texture(im); for (const a of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + a], gl.REPEAT); }).catch(() => {});
  import('./points.js').then((m) => { FLASH = m.POINTS; }).catch(() => {});
  if (HOLD >= 0) {
    await loadFilm(); await film.reel.all; await piece(after(k)); await foam; phase = 'go'; if (!film.own) { await film.reach(.001); film.show(); } await film.reach(HOLD);
    draw(clock()); cv.classList.add('on'); root.dataset.held = 1; return;
  }
  t0 = born = last = clock(); draw(last); cv.classList.add('on'); // drawn once before it shows: a page opened in the background, or on a slow phone, never starts black
  if (REC) Object.assign(window, { makeSea, voice, tick: async (ms) => { if (phase !== 'rest') await film.ahead(T + ms / 300); virtual += ms; draw(virtual); return phase === 'rest' ? -1 : T; } });
  try { await loadFilm(); await Promise.all([film.reel.all, piece(after(k))]); } catch (e) { console.info('La vague: stills', e && e.message); return stills(); }
  await foam; born = Math.max(born, clock() - 4500); root.dataset.ready = 1;
}
say(k); if (HOLD < 0) talk(true);
if (still) stills(); else scene().catch((e) => { console.info('La vague: stills', e && e.message); stills(); });
