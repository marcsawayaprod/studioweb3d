// A.CONSTANT, « La vague » (version 3): the sea washes a name and a piece off the sand, and leaves the next ones.
// The sand, the shell, the jewels and their names are pictures (design/photo/). The sea is computed live, with its weight and its slope
// (mer.js): a finger pulls it or digs in the sand, a tilt of the phone sends it to one side, and the shell is light enough to be carried off.
// Team only, after the #: k=1 starts on that piece · t=3.2 holds the wave at that second · auto plays by itself · bare hides the words ·
// rec waits for a recorder, which moves the time itself (window.tick, design/film/record.mjs) · info writes how this device is doing.

const $ = (id) => document.getElementById(id), root = document.documentElement;
const stage = $('stage'), words = $('words'), nameEl = $('name'), lineEl = $('line'), byEl = $('by'), sheet = $('sheet'), bell = $('sound'), level = $('level');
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
  desk: { w: 2048, h: 1152, cut: [.15, .5], word: [.058, .592] },   // word: where the name in the sand starts, and where it ends below. index.html says it too (--wx, --wy), for the first picture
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
const pic = (n) => `assets/img/${view}-${n}.${ext}`; // the still pictures, with the beach picture's own sea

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
// It is made for a phone's small speaker, which plays nothing under about 500 Hz: most of it is the hiss of the water and the bubbles of the foam.
let sound = null, lull = 0, ears = 0, silent = null, splash = 0, scratch = 0;
const LOUD = .86;
const noise = (() => { let made; return () => made || (made = [0, 1].map((kind) => [0, 1].map(() => { // six seconds, twice: moving water, then bursting bubbles
  const n = 264600, d = new Float32Array(n); let a = 0, b = 0, c = 0;
  if (!kind) for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; c = .57 * c + w * 1.0527; d[i] = (a + b + c + w * .1848) * .16; }
  else for (let k = 0; k < 3600; k++) { const o = 6.283 * 1500 * 6 ** Math.random() / 44100, r = Math.exp(-1 / (44100 * (.0009 + .003 * Math.random() ** 2))), m = 2 * r * Math.cos(o), q = r * r; let y = 0, z = Math.random() ** 2 * .42 * Math.sin(o); for (let i = Math.random() * (n - 1400) | 0, e = i + 1200; i < e; i++) { const x = m * z - q * y; d[i] += x; y = z; z = x; } }
  for (let i = 0; i < 4000; i++) d[i] = mix(d[n - 4000 + i], d[i], i / 4000); return d; // no click where it loops
}))); })();
function makeSound(c) {
  const [water, foam] = noise().map((two) => { const b = c.createBuffer(2, two[0].length, 44100); two.forEach((d, i) => b.getChannelData(i).set(d)); return b; });
  const out = c.createGain(), lid = c.createDynamicsCompressor(), end = c.createGain(); end.gain.value = .85; out.gain.value = 0; lid.threshold.value = -9; lid.knee.value = 6; lid.ratio.value = 12; lid.attack.value = .004; lid.release.value = .2; out.connect(lid); lid.connect(end); end.connect(c.destination);
  const band = (b, type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = b.duration - 4000 / 44100; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start(0, Math.random() * 3); return g; };
  return { c, out, all: [band(water, 'lowpass', 240, .3), band(water, 'bandpass', 620, .5), band(water, 'bandpass', 1700, .5), band(water, 'highpass', 4200, .3), band(foam, 'highpass', 900, .3), band(foam, 'bandpass', 3600, .7)] };
}
const ebb = [0, 0, 0], heed = () => { // the water as it moves on the screen: the small waves, the rush of a tilt, the foam they leave behind them
  const t = clock() / 1000, dt = clamp(t - ebb[0], 0, .25), go = sea && phase !== 'stills' ? sea.stir()[0] : .011 + .034 * (.5 + .5 * Math.cos((t - lull) * 1.31)) ** 1.6; ebb[0] = t; ebb[1] += (go - ebb[1]) * (1 - Math.exp(-dt * 9)); ebb[2] += (ebb[1] - ebb[2]) * (1 - Math.exp(-dt * 1.4));
  return [Math.max(clamp((ebb[1] - .011) / .034, 0, 1), ease(-.5, 0, t - lull) * (1 - ease(.2, 2.2, t - lull))), clamp((ebb[1] - .052) / .085, 0, 1), clamp((ebb[2] - .011) / .03, 0, 1.7)];
};
const swell = (w) => { // how loud its five voices are (rumble, body, wash, air, bubbles), w seconds into the big wave (-1: at rest)
  const [lap, rush, froth] = heed(), calm = [.20 + .12 * lap + .18 * rush, .22 + .66 * lap + 1.1 * rush, .14 + .56 * lap + 1.1 * rush, .015 + .07 * lap + .12 * rush, .16 + .50 * froth]; if (w < 0) return calm;
  const f = ease(0, 1, T) * (1 - ease(OVER - .8, OVER, T)); return [along([[0, .3], [2, .6], [3, 1.1], [3.8, 1], [5, .5], [6.5, .3]], w), along([[0, .4], [1.2, 1.1], [2.4, 1.7], [3.1, 2.4], [4, 1.8], [5.2, .9], [6.5, .3]], w), along([[0, .3], [1, .8], [2.6, 1.2], [3.4, 1.9], [4.4, 1.6], [5.6, .9], [6.5, .2]], w), along([[0, .03], [1.2, .08], [2.6, .14], [3.4, .28], [4.6, .24], [5.8, .12], [6.5, .03]], w), along([[0, .2], [1.5, .5], [3.4, .9], [4.6, 1.5], [5.8, 1.2], [6.5, .4]], w)].map((x, i) => mix(calm[i], x, f));
};
const STEPS = [[0, 0], [.9, .5], [1.2, .8], [1.5, 1.5], [1.9, 2.4], [2.4, 3.3], [3, 3.9], [3.6, 4.5], [4.3, 5.1], [5, 5.8], [5.8, 6.5]]; // the seconds of the real wave, on the curves above
const levels = () => { const v = swell(phase === 'wave' ? along(STEPS, T) : -1); v[1] += .5 * splash; v[2] += .9 * splash; v[3] += .05 * splash; v[4] += .8 * splash; return [...v, 1.5 * scratch]; }; // the hand adds its own: water it stirs, sand it scratches
const voice = (s, at, v) => v.forEach((x, i) => s.all[i].gain.setTargetAtTime(x, at, i > 4 ? .03 : .12));
const curl = bell.querySelector('.wave'), curve = (v) => { curl.style.transform = `scaleY(${clamp(.3 + .65 * v[2], .3, 1.5).toFixed(2)})`; return v; }, hear = () => { if (sound) voice(sound, sound.c.currentTime, curve(levels())); }; // the button's small wave is as high as what is heard
bell.hidden = !(window.AudioContext || window.webkitAudioContext); bell.addEventListener('animationend', () => bell.classList.remove('ask')); // and it ripples, as an invitation, when a wave is called and nothing is heard yet
bell.addEventListener('click', () => {
  const on = bell.getAttribute('aria-pressed') !== 'true', C = window.AudioContext || window.webkitAudioContext; bell.classList.remove('ask'); if (!sound && !C) return;
  try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (_) {} // an iPhone on silent mutes a page, unless it says that its sound was asked for
  if (on && !navigator.audioSession && !silent) { // an older one believes it from an ordinary player, even if what it plays is silence
    const b = new Uint8Array(44 + 8000).fill(128), v = new DataView(b.buffer); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([p, x]) => v.setUint32(p, x)); [[4, 8036], [16, 16], [20, 0x10001], [24, 8000], [28, 8000], [32, 0x80001], [40, 8000]].forEach(([p, x]) => v.setUint32(p, x, true));
    silent = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silent.loop = true;
  }
  if (silent) on ? silent.play().catch(() => {}) : silent.pause();
  if (on && !sound) sound = makeSound(new C()); if (!sound) return;
  if (on) { lull = clock() / 1000 + .5; sound.c.resume(); ears = ears || setInterval(hear, 60); hear(); } // the first thing heard is a small wave
  sound.out.gain.setTargetAtTime(on ? LOUD : 0, sound.c.currentTime, on ? .12 : .15); if (!on) setTimeout(() => { if (bell.getAttribute('aria-pressed') !== 'true') { sound.c.suspend(); clearInterval(ears); ears = 0; } }, 900);
  bell.setAttribute('aria-pressed', on); bell.setAttribute('aria-label', on ? bell.dataset.off : bell.dataset.on);
});
const wake = () => { if (sound && !document.hidden && bell.getAttribute('aria-pressed') === 'true' && sound.c.state !== 'running') sound.c.resume(); };
addEventListener('pointerup', wake); // after a call, a phone gives the sound back only to a finger
document.addEventListener('visibilitychange', () => {
  if (sound) document.hidden ? sound.c.suspend() : wake(); if (silent && document.hidden) silent.pause(); else if (silent && bell.getAttribute('aria-pressed') === 'true') silent.play().catch(() => {});
});

// ---------------- without a live sea, or without motion: the same pictures, one touch to the next ----------------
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
  let from = null; stage.addEventListener('click', () => show(after(k)));
  stage.addEventListener('pointerdown', (e) => { from = e; }); stage.addEventListener('pointerup', (e) => { if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 24) show(after(k)); from = null; }); // a swipe does it too
  addEventListener('keydown', (e) => { if (e.target === stage && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown')) { e.preventDefault(); show(after(k)); } });
  addEventListener('resize', () => { if (place()) show(k); });
}

// ---------------- the pictures, from the network to the graphics chip ----------------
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
const loads = {}, miss = {}, tex = {}; // miss: the bytes a picture still lacks, once it has begun to come
const grab = (name) => loads[name] || (loads[name] = image(`assets/img/${name}.${ext}`, (b, n) => { miss[name] = b.length - n; }).then((im) => { const t = texture(im, name === 'ecume'); im.close && im.close(); return (tex[name] = t); }, (e) => { setTimeout(() => { delete loads[name]; }, 3000); throw e; })); // a later wave asks again
const names = (i) => ['pose', 'forme'].map((x) => `${x}-${view}-${STORY[i].id}`), piece = (i) => Promise.all(names(i).map(grab)), has = (i) => names(i).every((n) => tex[n]);
function texture(im, data) { // data: the foam, whose points are measures and are read one by one
  const t = gl.createTexture(), f = data ? gl.NEAREST : gl.LINEAR; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, data ? f : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); for (const x of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + x], gl.CLAMP_TO_EDGE); if (!data) gl.generateMipmap(gl.TEXTURE_2D); return t;
}

// ---------------- the wave ----------------
const BIG = .05, SHOW = [2.3, 4], TALK = 4.4, OVER = 5.7; // its height, when it uncovers the next piece, when the words come back, when the sea is calm again
let waves = 0, gl, sea = null, phase = 'rest', T = 0, pend = -1, t0 = clock(), born = 0, ended = -1e9, touched = -1e9, gleam = 0, drew = 0, late = 0; const on = { wide: 1080 }; // on: the pictures on the screen
function put(i) { // piece i lies on the beach
  [on.a, sea.here] = names(i).map((n) => tex[n]); on.b = sea.then = sea.none; on.s = tex['sable-' + view]; on.wide = V.w === 2048 ? 2048 : 1080; sea.tall = [i ? .0035 : .012, .0035, .006]; sea.show = sea.bury = sea.wipe = 0; sea.lay(!i);
}
const nib = () => { sea.nib = view === 'desk' ? [.013, .0105] : [.020, .015]; }; // how wide and how deep the finger goes into the sand
const soon = (i) => names(i).reduce((n, x) => n + (tex[x] ? 0 : x in miss ? miss[x] : 1e9), 0) <= 1.8 * net(); // what the wave still lacks will be here when it needs it
function start(x = .5, finger) { // a wave leaves, where the finger called it
  if (phase !== 'rest' || open) return;
  const n = after(k); if (!has(n)) piece(n).catch(() => {}); if (!soon(n)) { pend = x; return; }
  pend = -1; phase = 'wave'; root.dataset.waves = ++waves; sea.bury = 1; T = late = drew = 0; talk(false); sea.wave(BIG * (1 + .18 * ease(1.35, 1.66, low)), x, .1, .32); low = 0; if (finger && !sound && !REC) bell.classList.add('ask'); if (finger && navigator.vibrate) try { navigator.vibrate(12); } catch (_) {}
}
function tide(dt) { // it runs by itself: up the beach, over the piece, and back
  const n = after(k), here = has(n); T += dt; if (here) [on.b, sea.then] = names(n).map((x) => tex[x]);
  if (!here && T > SHOW[0]) { T = SHOW[0]; if (!(late % 180)) piece(n).catch(() => {}); if (++late === 400) talk(true); return; } // the network let go: the beach stays bare until the piece is there
  if (here && late > 60) { late = 0; T = 0; talk(false); sea.wave(BIG * .9, .5, .1, .32); } late = 0;
  sea.show = ease(...SHOW, T); sea.wipe = T > SHOW[0] && T < TALK ? 1.6 : 0;                          // the sand is soaked by now: what was written in it slumps, even where the wave did not go
  if (T > TALK && !words.classList.contains('in')) { say(n); talk(true); gleam = 1; }
  if (T > OVER) { k = n; put(k); phase = 'rest'; ended = born = clock(); if (drew < ended - (OVER - TALK) * 1000) drew = 0; // what was written before the words came back has gone with the wave
    piece(after(k)).catch(() => {}); }
}

// ---------------- the hand ----------------
// What begins in the water pulls the water; what begins on the sand digs in it. Near enough to the piece, the big wave follows.
const spot = (e) => { const u = e.clientX / vw * M[0] + M[2], w = e.clientY / vh * M[1] + M[3]; return view === 'desk' ? [1 - w, (1 - u) * 16 / 9] : [u, w * 16 / 9]; }; // from the screen to the beach
let hand = null, over = null, tilt = [0, 0], lift = 0, low = 0, inked = -1e9; // low: how far down the beach something is written; the next wave goes and gets it. inked: when the last stroke was
stage.addEventListener('pointerdown', (e) => {
  if (e.button || hand) return; const [x, y] = spot(e); hand = { id: e.pointerId, finger: e.pointerType !== 'mouse', x, y, px: x, py: y, dx: x, dy: y, y0: y, vx: 0, vy: 0, way: 0, at: performance.now(), on: Math.hypot(x - .5, y - .83) < .25, wet: sea ? Math.max(sea.wet(x, y), sea.wet(x, y - .06)) > .35 : y < .56 }; lift = hand.wet ? .10 : 0;
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
});
const line = [], dig = (x, y) => { const h = hand, d = Math.hypot(x - h.dx, y - h.dy); if (h.wet || d < .006) return; if (d < .5) line.push([h.dx, h.dy, x, y]); h.dx = x; h.dy = y; }; // its path in the sand, point by point
stage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') tilt = [e.clientX / vw * 5, e.clientY / vh * 5]; const [x, y] = spot(e);
  if (hand && e.pointerId === hand.id) {
    for (const c of (!hand.wet && e.getCoalescedEvents && e.getCoalescedEvents()) || []) dig(...spot(c)); dig(x, y); hand.way += Math.hypot(x - hand.x, y - hand.y); hand.x = x; hand.y = y;
  } else if (!hand && e.pointerType === 'mouse') { over = over || { px: x, py: y, vx: 0, vy: 0 }; over.x = x; over.y = y; }
});
stage.addEventListener('pointerleave', () => { over = null; });
const up = (e) => { // a touch, or a throw of the water, calls the wave
  if (!hand || e.pointerId !== hand.id) return; const h = hand, t = clock(), quick = performance.now() - h.at < 350, dot = h.way < .012, sand = !h.wet && !h.on, writes = sand && t - inked < 1200; hand = null; touched = t; if (dot) line.length = 0;
  if (dot && writes) { line.push([h.x - .002, h.y, h.x + .002, h.y]); drew = inked = t; }                                             // the dot on an i
  else if (sand && (h.way > .03 || (writes && !dot))) { drew = quick && phase === 'rest' && t - inked > 4000 ? t - 2500 : t; inked = t; } // a swipe, or the first stroke of a letter? the wave waits a moment for the next one
  else if (quick || (h.wet && (h.vy > .5 || h.y - h.y0 > .12))) start(clamp(h.x, .15, .85), h.finger);
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
const pace2 = (h, dt) => { const f = 1 - Math.exp(-dt * 26), c = (v) => clamp(v, -2.4, 2.4); h.vx += (c((h.x - h.px) / dt) - h.vx) * f; h.vy += (c((h.y - h.py) / dt) - h.vy) * f; return Math.hypot(h.vx, h.vy); };
function reach(dt) { // what the hand does to the water and to the sand, this picture
  const h = hand || over; let v = 0, wet = 0; sea.grip = [0, 0, 0, .1];
  if (line.length && !(hand && hand.way < .012)) { sea.strokes = line.splice(0, 6); for (const s of sea.strokes) low = Math.max(low, s[3]); }
  if (h) {
    v = pace2(h, dt); sea.hand = [h.x, h.y, h.vx, h.vy]; wet = sea.wet(h.x, h.y); lift = Math.max(0, lift - dt);
    if (!hand) sea.grip = [7 * clamp(v * 2, 0, 1), 0, 0, .05];                     // a mouse that passes leaves a wake
    else if (h.wet) { // the water comes with the finger, all the more as it is drawn fast; a first touch makes a ring
      sea.grip = h.way > .012 ? [14, 9, mix(.013, .030, clamp(h.vy / .9, 0, 1)), .09] : [0.01, lift > 0 ? 26 : 0, .040, .035];
      if (phase === 'rest' && h.y > .66 && h.y - h.y0 > .06 && h.vy > .05) start(clamp(h.x, .15, .85), h.finger);
    } else { sea.grip = [6, 0, 0, .05]; if (h.way > .06 && phase === 'rest') talk(false); } // the words leave the sand to whoever writes in it
    h.px = h.x; h.py = h.y;
  }
  const f = 1 - Math.exp(-dt * 14), dry = hand && !hand.wet && hand.way > .012; splash += (clamp(v / 1.1, 0, 1) * (hand ? hand.wet ? 1 : wet : wet * .6) - splash) * f; scratch += ((dry ? clamp(v / .8, 0, 1) * (1 - wet) : 0) - scratch) * Math.min(1, f * 1.8);
}
let wheel = 0;
addEventListener('wheel', (e) => { // a trackpad keeps rolling after the fingers have left: only a new push brings a new wave
  if (open || phase !== 'rest' || clock() - ended < 700) { wheel = 0; return; }
  wheel = Math.max(0, wheel + Math.max(e.deltaY, -e.deltaX)); if (wheel > 40) { wheel = 0; start(); }
}, { passive: true });
addEventListener('keydown', (e) => { if (phase !== 'stills' && !open && (e.key === 'ArrowDown' || ((e.key === ' ' || e.key === 'Enter') && e.target === stage))) { e.preventDefault(); start(); } });

// ---------------- the phone itself: tilted, it sends the sea to one side ----------------
// What counts is the change: however the phone is held, after a few seconds that is level. An iPhone asks its owner first, so there the button does.
let tip = null, flat = null; const calm = [0, 0], bar = $('bar'), asks = window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission;
const press = (yes) => { level.setAttribute('aria-pressed', yes); level.setAttribute('aria-label', yes ? level.dataset.off : level.dataset.on); flat = null; };
function tipped(e) {
  if (e.beta == null || phase === 'stills') return; if (!tip) { level.hidden = false; press(true); } const r = Math.PI / 180, x = Math.cos(e.beta * r) * Math.sin(e.gamma * r), y = Math.sin(e.beta * r), a = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  tip = a === 90 ? [y, -x] : a === 180 ? [-x, -y] : a === 270 || a === -90 ? [-y, x] : [x, y]; tilt = [tip[0] * 6, tip[1] * 6];
}
level.addEventListener('click', async () => {
  const yes = level.getAttribute('aria-pressed') !== 'true';
  if (yes && asks && !tip) { try { if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') throw 0; } catch (_) { level.hidden = true; } return; } // granted, the first measure presses the button
  press(yes);
});
if (!still) { level.hidden = !(asks && matchMedia('(pointer: coarse)').matches); addEventListener('deviceorientation', tipped); } // where nothing has to be asked, the button comes with the first measure
function lean(dt) {
  let x = 0, y = 0; if (tip && level.getAttribute('aria-pressed') === 'true') { flat = flat || [...tip]; const f = 1 - Math.exp(-dt / 8); flat[0] += (tip[0] - flat[0]) * f; flat[1] += (tip[1] - flat[1]) * f; x = tip[0] - flat[0]; y = tip[1] - flat[1]; bar.style.transform = `rotate(${clamp(x * 60, -20, 20).toFixed(1)}deg)`; }
  const now = view === 'desk' ? [-y, -x] : [x, y], f = 1 - Math.exp(-dt * 9), most = [[-.62, .62], [-.30, .24]];
  now.forEach((v, i) => { calm[i] += (v - calm[i]) * f; sea.pull[i] = clamp((calm[i] + 3.5 * (v - calm[i])) * 2, ...most[i]); }); // a quick tilt throws the water, a slow one lets it run
}

// ---------------- picture after picture ----------------
let FLASH = {}, rnd = []; for (let i = 0; i < 64; i++) rnd.push([Math.random(), Math.random(), Math.random()]);
function flashes(i, time, level) { // the stones
  const P = FLASH[view + '-' + STORY[i].id]; if (!P || level < .02) return; const d = new Float32Array(P.length * 3);
  P.forEach((q, i) => {
    const r = rnd[i % 64], x = (time * (.10 + .10 * r[0]) + r[1] * 7 + tilt[0] * (.35 + r[2]) + tilt[1] * (.35 + r[0])) % 1, y = (x + 1) % 1;
    d.set([q[0] / 1000, q[1] / 1000, Math.exp(-(((y - .5) / .035) ** 2)) * (.5 + .7 * r[2]) * level], i * 3);
  });
  sea.glint([M[0], M[1], M[2], M[3]], d, 46 * dpr, STORY[i].id === 'blue' ? [.86, .95, 1] : [1, .93, .78]);
}
let dpr = 1, cap = REC ? 3 : 2, slow = 16, last = 0, beat = 0, count = 0, busy = 0;
function resize() {
  const turned = place(); dpr = Math.min(devicePixelRatio || 1, cap, 2200 / Math.max(vw, vh)); gl.canvas.width = Math.round(vw * dpr); gl.canvas.height = Math.round(vh * dpr);
  if (turned) { gl.canvas.classList.remove('on'); hand = over = null; show().catch(() => {}); } // the other view has its own pictures; until they are here, the first picture stands in
}
async function show() { // the phone has been turned: the same beach, seen the other way. A wave that was running has done its work meanwhile
  const v = view, ran = phase === 'wave', i = ran ? after(k) : k; await Promise.all([grab('sable-' + view), piece(i), grab('ecume')]); if (v !== view || phase === 'stills') return;
  sea.turned = view === 'desk'; nib(); if (ran) { k = i; phase = 'rest'; ended = born = clock(); gleam = 1; say(k); talk(true); } put(k); if (!ran && phase === 'wave') sea.bury = 1; paint(0); gl.canvas.classList.add('on'); piece(after(k)).catch(() => {});
}
function pace(d) { // a device that cannot keep up gets a slightly coarser picture, twice at most; 30 a second (33 ms) is a phone saving its battery, not a slow one
  if (d > 200) return; slow = slow * .95 + d * .05;
  if (slow > 40 && cap > 1 && clock() - t0 > 3000) { cap = cap > 1.5 ? 1.5 : 1; slow = 16; resize(); }
}
function paint(time) {
  sea.draw(M, gl.canvas.width, gl.canvas.height, on);
  if (phase === 'rest') flashes(k, time, 1 + gleam); else if (T > TALK) flashes(after(k), time, 1 + gleam);
}
function draw(now) {
  if (phase === 'stills') return;
  if (!REC) {
    requestAnimationFrame(draw); if (now - last < 11) return; // a screen that asks for 120 pictures a second gets 60
    if (phase !== 'rest' || hand || splash > .02 || Math.hypot(...sea.pull) > .02) busy = now; if (now - busy > 1200 && now - t0 > 1400 && (beat = !beat)) return; if (now - busy < 1000) pace(now - last);
  }
  const dt = clamp((now - last) / 1000, .001, .05), time = (now - t0) / 1000; last = now; if (!gl.canvas.classList.contains('on')) return;
  reach(dt); lean(dt); gleam *= Math.exp(-dt * 1.7);
  if (phase === 'wave') tide(dt);
  else if (!hand && !open && (pend >= 0 || (root.dataset.ready && !AUTO && ((k === 0 && now - born > 7000 && now - touched > 3200) || (drew && now - drew > 3200))) || (AUTO && now - born > (k ? 4200 : 2600)))) start(pend >= 0 ? pend : .5);
  if (pend >= 0 && !hand && now - drew > 6000) talk(true);                                 // the network is slow: the words come back meanwhile
  sea.lap[0] += ((pend >= 0 ? .011 : .0045) - sea.lap[0]) * (1 - Math.exp(-dt * 2));     // until the next piece is there, the sea swells and waits
  sea.step(dt); if (!(count++ & 3)) sea.feel(); paint(time); if (note) tell(now);
}
const note = hp.has('info') && document.body.appendChild(Object.assign(document.createElement('output'), { style: 'position:fixed;left:8px;bottom:8px;padding:4px 7px;font-size:12px;background:#000b' })), heard = [];
function tell(now) { heard.push(now); while (now - heard[0] > 2000) heard.shift(); if (heard.length % 30 === 1) note.textContent = [Math.round((heard.length - 1) * 1000 / (now - heard[0] || 1)) + ' images/s', root.dataset.sea, root.dataset.ink + ' en ' + gl.canvas.width + '×' + gl.canvas.height, sea.fine ? sea.soft ? 'A' : 'B' : 'C', sound ? 'son ' + sound.c.state : 'sans son'].join(' · '); }
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), turn = () => (document.hidden ? 0 : new Promise((ok) => requestAnimationFrame(ok)));
const took = (f, n) => { sea.wait(); const a = performance.now(); for (let i = 0; i < n; i++) f(); sea.wait(); return (performance.now() - a) / n; };
async function warm(makeSea) { // the sea is set going behind the first picture. The time that takes says how fine this device can have it.
  const c = { phone: [128, 96], desk: [160, 128, 96] }[view]; let left; const step = () => { if (left > 0) { left--; sea.step(1 / 60); } };
  for (let i = 0; ; i++) {
    sea = makeSea(gl, { cells: c[i] }); left = 120; took(step, 3); let each = took(step, 8); if (each > 5) { await nap(30); each = Math.min(each, took(step, 8)); } // a chip that was asleep needs a moment
    root.dataset.sea = c[i] + ' cells, ' + each.toFixed(1) + ' ms';
    if (each > 5 && i + 1 < c.length) { sea.drop(); continue; } if (each > 24) throw new Error('too slow: ' + each.toFixed(0) + ' ms'); // no graphics chip worth the name: the still pictures
    for (const n = clamp(Math.round(9 / each), 1, 14); left > 0;) { await turn(); for (let j = 0; j < n; j++) step(); } return; // the first two seconds of the sea, the same on every device, without holding the page up
  }
}
async function scene() {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); let again = false; try { again = Date.now() - (+sessionStorage.getItem('vague') || 0) > 60000; if (again) sessionStorage.setItem('vague', Date.now()); } catch (_) {}
    if (again) location.reload(); else { cv.remove(); stills(); }
  });
  const base = Promise.all([grab('sable-' + view), piece(k), grab('ecume')]); base.catch(() => {});
  await warm((await import('./mer.js')).makeSea); await base; sea.skin(tex.ecume, 768); gl.deleteTexture(tex.ecume); sea.turned = view === 'desk'; nib(); put(k); sea.step(1 / 60);
  resize(); for (const ink = () => took(() => paint(0), 3); ; resize()) { // the same for the picture: a slower chip draws it a little coarser
    took(() => paint(0), 1); let ms = ink(); if (ms > 13) ms = Math.min(ms, ink()); root.dataset.ink = ms.toFixed(1) + ' ms'; if (REC || ms < 13 || cap <= 1) break; cap = cap > 1.5 ? 1.5 : cap > 1.2 ? 1.2 : 1;
  }
  addEventListener('resize', resize); stage.append(cv); paint(0); cv.classList.add('on'); // drawn once before it shows: a page opened in the background, or on a slow phone, never starts black
  piece(after(k)).then(() => { root.dataset.ready = 1; born = Math.max(born, clock() - 4500); }).catch(() => {}); import('./points.js').then((m) => { FLASH = m.POINTS; }).catch(() => {});
  if (HOLD >= 0) { await piece(after(k)); if (HOLD > 0) start(); for (let t = 0; t < HOLD; t += 1 / 60) { if (phase === 'wave') tide(1 / 60); sea.step(1 / 60); } paint(1); root.dataset.held = 1; return; }
  t0 = born = last = busy = clock(); draw(last);
  if (REC) Object.assign(window, { makeSound, voice, tick: (ms) => { virtual += ms; draw(virtual); return [phase === 'rest' ? -1 : T, curve(levels()), sea.stir()]; } });
}
say(k); if (HOLD < 0) talk(true);
if (still) stills(); else scene().catch((e) => { console.info('La vague: stills', e && e.message); stills(); });
