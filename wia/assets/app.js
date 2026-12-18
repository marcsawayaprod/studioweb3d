// Palais Wia, the demo. The sun is asleep in their house. A thumb lifts it out: it is heavy, it lags and hangs low, and the
// light of the whole garden follows its height. Let go, it falls back into the house and the house's lights come back on.
// Nothing moves the sun but a hand (or the phone's tilt, once « Gravité » is on). ?beat=1..4 freezes each beat for the look rounds.
import { makeScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const cv = $('scene'), body = document.body, fin = $('fin'), guideBox = $('guide'), verbe = $('verbe'), doigt = $('doigt'), son = $('son'), gravite = $('gravite'), consigne = $('consigne');
const logo = document.querySelector('.logo');
const SAY = { LEVEZ: 'Glissez le doigt vers le haut pour lever le soleil.', LANCEZ: 'Un geste rapide vers le haut lance le soleil.' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const q = /[?&]beat=([1-4])\b/.exec(location.search), BEAT = q ? +q[1] : 0;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = motion.matches;

// ---------------- where things are: the photograph, the roof, the sun's bed ----------------
// In the photograph's own pixels (1000 x 1000): the top edge of the roof's fascia, measured on 23 columns; the bed sits
// 6 px deeper than the sun's radius under that edge, above the middle of the arch.
const ROOF = (x) => -0.4748 * x + 521.37, BED = [655, 277], R_SRC = 54;
let W = 0, H = 0, dpr = 1, quality = 1, s = 1, plate = [0, 0, 1000], feather = 0, bed = [0, 0], r = 20, topY = 0, horizon = 0;
function layout() {
  W = innerWidth; H = innerHeight;
  if (W / H < 0.8) { // upright: the photograph fills the width, anchored at the bottom, the arch right of centre
    s = Math.max(W / 1000, Math.min(W / 770, 0.62 * H / 1000)); const size = 1000 * s;
    plate = [W - size, H - size, size]; feather = 0;
  } else { // wide: never enlarged past 1.25, anchored right like the phone, the words on their garden going on left of it; the pool's
    // near edge at the bottom of the screen (the chairs in front go below it), so the roof sits a little above the middle
    s = Math.min(1.25, Math.max(0.25, (H * 1.1) / 1000)); const size = 1000 * s;
    plate = [Math.max(0, W - size), H - 790 * s, size]; feather = size < W - 1 ? 1 : 0;
  }
  bed = [plate[0] + BED[0] * s, plate[1] + BED[1] * s]; r = R_SRC * s;
  // where the sun rises straight under their logo (phones), it stops below it; on a short screen (a phone turned sideways) it
  // stops below the logo and the toggles wherever it is, so its light never sits behind « Son »
  const lg = logo.getBoundingClientRect(), bar = Math.max(lg.bottom, son.getBoundingClientRect().bottom);
  topY = Math.max(r * 1.8, H * 0.1, bed[0] > lg.left - 2 * r && bed[0] < lg.right + 2 * r ? lg.bottom + 2 * r : 0, H < 520 ? bar + 2 * r : 0); horizon = plate[1] + 262 * s;
  dpr = Math.min(2, devicePixelRatio || 1) * quality;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
const roofAt = (x) => { const u = (x - plate[0]) / s; return u >= 531 && u <= 1000 ? plate[1] + ROOF(u) * s : u >= 499 && u < 531 ? plate[1] + 269.5 * s : Infinity; };
const height = (y) => clamp((bed[1] - y) / (bed[1] - topY), 0, 1);

// ---------------- the sky as the photograph has it, read once, so the sun knows when it can be seen ----------------
let skyA = null; const SK = 200;
function readSky(photo, mask) {
  try {
    const c = document.createElement('canvas'); c.width = SK; c.height = SK * 2; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(photo, 0, 0, SK, SK); g.drawImage(mask, 0, SK, SK, SK);
    const d = g.getImageData(0, 0, SK, SK * 2).data; skyA = new Float32Array(SK * SK);
    for (let i = 0; i < SK * SK; i++) {
      const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], l = 0.3 * R + 0.59 * G + 0.11 * B;
      skyA[i] = (d[(SK * SK + i) * 4] / 255) * smooth(150, 185, l) * smooth(12, 30, B - R);
    }
  } catch (_) { skyA = null; }
}
function skyAt(x, y) {
  const u = (x - plate[0]) / plate[2], v = (y - plate[1]) / plate[2];
  if (v < 0) return 1; if (u < 0 || u > 1 || v > 1) return y < horizon ? 1 : 0; if (!skyA) return y < roofAt(x) ? 1 : 0;
  return skyA[Math.min(SK - 1, Math.floor(v * SK)) * SK + Math.min(SK - 1, Math.floor(u * SK))];
}
function seen(x, y) { // the share of the disc that can be seen: its centre and two rings
  let a = skyAt(x, y), n = 1;
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2, k = i % 2 ? 0.85 : 0.5; a += skyAt(x + Math.cos(t) * r * k, y + Math.sin(t) * r * k); n++; }
  return a / n;
}

// ---------------- the sun: a mass on a spring to the thumb, under gravity ----------------
let sx = 0, sy = 0, vx = 0, vy = 0, mode = 'home', maxH = 0, flare = 0, stir = 0, peek = 0, ended = false, taught = 0, calm = 0, T = 0;
let pid = null, px0 = 0, py0 = 0, fx = 0, fy = 0, gx0 = 0, gy0 = 0, downAt = 0, moved = 0, keyHold = 0;
let tilt = null; // the phone's gravity on the screen, when « Gravité » is on
const grav = () => { const g = 1.35 * H; return tilt ? [tilt[0] * g, tilt[1] * g] : [0, g]; };
function physics(dt) {
  const [gx, gy] = grav();
  if (mode === 'home') { if (tilt && gy < 0.15 * 1.35 * H) { mode = 'free'; vy = -40; } else return; } // upside down, it falls out of the house
  if (mode === 'hold') {
    const tx = gx0 + (fx - px0) * 1.15, ty = clamp(gy0 + (fy - py0) * 1.45, topY, bed[1]);
    vx += (46 * (tx - sx) - 9 * vx + gx) * dt; vy += (46 * (ty - sy) - 9 * vy + gy) * dt;
  } else if (mode === 'free') {
    const down = clamp(gy / (1.35 * H), 0, 1); // the house calls it back only while the sky is up
    vx += (-3.2 * down * (sx - bed[0]) - 0.7 * vx + gx) * dt; vy += (gy - (tilt ? 0.6 * vy : 0)) * dt;
  } else if (mode === 'sink') { // home: one heavy settle
    vx += (30 * (bed[0] - sx) - 8.2 * vx) * dt; vy += (30 * (bed[1] - sy) - 8.2 * vy) * dt;
  } else return;
  const sp = Math.hypot(vx, vy), max = 2.6 * H; if (sp > max) { vx *= max / sp; vy *= max / sp; }
  sx += vx * dt; sy += vy * dt;
  if (sx < r) { sx = r; vx = Math.abs(vx) * 0.35; } else if (sx > W - r) { sx = W - r; vx = -Math.abs(vx) * 0.35; }
  if (sy < r * 1.2 && gy < 0) { sy = r * 1.2; vy = Math.max(0, vy); } // tilted upside down, it rests against the top: noon
  if (sy < -1.8 * H) { sy = -1.8 * H; vy = Math.max(0, vy); }
  if (mode === 'free' && vy > 0 && gy > 0 && sy > Math.min(roofAt(sx) - 0.2 * r, bed[1] - 1.4 * r)) { mode = 'sink'; cameHome(); }
  if (mode === 'sink' && Math.hypot(sx - bed[0], sy - bed[1]) < 0.8 && Math.hypot(vx, vy) < 10) { mode = 'home'; sx = bed[0]; sy = bed[1]; vx = vy = 0; }
}
function cameHome() { // the light comes back into the house: its lamps flare, a warm note, and the first time, the ending
  const was = maxH; flare = Math.min(0.55, 0.2 + was * 0.5); note(0.35 + 0.65 * clamp(Math.hypot(vx, vy) / (1.6 * H), 0, 1));
  if (!ended && was > 0.2) { ended = true; setTimeout(showEnd, 320); taught = T + 1.9; }
  maxH = 0;
}

// ---------------- the guide: one verb, and a point of light that makes the gesture on the scene ----------------
let guide = '', gT = 0, gOut = 0, vb = null; // vb: the verb's letters on screen, read once they have arrived
function showGuide(word) { guide = word; gT = 0; vb = null; verbe.textContent = word; consigne.textContent = SAY[word]; guideBox.hidden = false; guideBox.classList.remove('out'); verbe.classList.remove('arrive'); void verbe.offsetWidth; verbe.classList.add('arrive'); }
function hideGuide() { if (!guide) return; guide = ''; consigne.textContent = SAY.LEVEZ; guideBox.classList.add('out'); doigt.style.opacity = 0; stir = 0; peek = 0; clearTimeout(gOut); gOut = setTimeout(() => { if (!guide) guideBox.hidden = true; }, 300); }
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function guideStep(dt) { // LEVEZ: a slow lift from the roof; LANCEZ: a quick flick, let go at speed
  if (!guide) return; gT += dt;
  const lift = guide === 'LEVEZ', loop = lift ? 2.9 : 2.3, p = (gT - 0.9) % loop, live = gT > 0.9;
  let x = bed[0], y = bed[1] - 1.6 * r, op = 0, press = 0, k = 1;
  if (live) {
    const a = lift ? [0.25, 0.45, 1.55, 1.85] : [0.25, 0.42, 0.66, 0.9], up = lift ? 0.36 * H : 0.42 * H;
    const m = p < a[1] ? 0 : p < a[2] ? (lift ? ease((p - a[1]) / (a[2] - a[1])) : Math.pow((p - a[1]) / (a[2] - a[1]), 1.6)) : 1;
    y -= m * up; op = p < a[0] ? p / a[0] : p < a[2] ? 1 : Math.max(0, 1 - (p - a[2]) / (a[3] - a[2]));
    press = p > a[0] && p < a[2] ? smooth(a[0], a[1], p) : 0; k = 1 - 0.18 * press + (p > a[2] ? 0.35 * smooth(a[2], a[3], p) : 0);
  }
  if (!vb && gT > 0.7) { const g = document.createRange(); g.selectNodeContents(verbe); const b = g.getBoundingClientRect(); vb = [b.left, b.top, b.right, b.bottom]; }
  if (vb && x > vb[0] - 8 && x < vb[2] + 8) op *= 0.1 + 0.9 * smooth(0, 22, Math.max(vb[1] - y, y - vb[3], 0)); // it passes behind the word
  doigt.style.opacity = op.toFixed(3); doigt.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(3)})`;
  const near = clamp(1 - Math.max(0, bed[1] - 1.6 * r - 0.36 * H * 0.5 - y) / (0.4 * H), 0, 1);
  stir += (press * (0.1 + 0.08 * near) - stir) * (1 - Math.exp(-dt * 8)); peek += (press * 0.55 * r - peek) * (1 - Math.exp(-dt * 5)); // the halo stirs; the sun stays in
}

// ---------------- the ending ----------------
function showEnd(instant) { fin.classList.remove('off'); body.classList.add('fini'); if (!instant) fin.classList.add('on'); }

// ---------------- sound, made here, all of it above 500 Hz ----------------
let audio = null, silent = null, wanted = true;
function cricketBuffer(c) { // three crickets, about 4.5 kHz, chirps of three or four pulses, each at its own pace and place
  const sr = c.sampleRate, n = Math.floor(sr * 7.2), b = c.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
  [[4520, 0.84, 0.15, 0.7], [4780, 1.13, 0.55, 0.35], [4300, 0.97, 0.9, 0.22]].forEach(([f, per, pan, amp], k) => {
    for (let t0 = 0.11 * k; t0 < 7.2 - 0.2; t0 += per * (0.94 + 0.12 * Math.random())) {
      const pulses = 3 + (Math.random() < 0.4 ? 1 : 0);
      for (let p = 0; p < pulses; p++) { const s0 = Math.floor((t0 + p * 0.034) * sr), len = Math.floor(0.016 * sr);
        for (let i = 0; i < len && s0 + i < n; i++) { const e = Math.sin((Math.PI * i) / len) ** 2, v = amp * 0.16 * e * Math.sin(2 * Math.PI * (f + 60 * Math.sin(i * 0.004)) * i / sr); L[s0 + i] += v * (1 - pan); R[s0 + i] += v * pan; } }
    }
  });
  return b;
}
function birdBuffer(c) { // a few calls of garden birds, 2.5 to 6 kHz: quick sweeps and trills
  const sr = c.sampleRate, n = Math.floor(sr * 9), b = c.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
  const calls = [[0.4, 0.2, 'up'], [1.9, 0.8, 'trill'], [3.1, 0.35, 'down'], [4.4, 0.65, 'up'], [5.2, 0.5, 'trill'], [6.7, 0.15, 'down'], [7.6, 0.75, 'up']];
  for (const [at, pan, kind] of calls) {
    const notes = kind === 'trill' ? 7 : 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < notes; k++) {
      const st = at + k * (kind === 'trill' ? 0.055 : 0.13), dur = kind === 'trill' ? 0.04 : 0.07 + 0.04 * Math.random();
      const f0 = kind === 'up' ? 2700 + 300 * k : kind === 'down' ? 5600 - 250 * k : 4200, f1 = kind === 'up' ? 4300 + 300 * k : kind === 'down' ? 3000 : 4900;
      const s0 = Math.floor(st * sr), len = Math.floor(dur * sr); let ph = 0;
      for (let i = 0; i < len && s0 + i < n; i++) { const u = i / len, f = f0 + (f1 - f0) * u + 180 * Math.sin(2 * Math.PI * 38 * i / sr); ph += (2 * Math.PI * f) / sr; const e = Math.min(1, u * 14) * (1 - u) ** 1.5, v = 0.13 * e * Math.sin(ph); L[s0 + i] += v * (1 - pan); R[s0 + i] += v * pan; }
    }
  }
  return b;
}
function makeAudio() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const c = new C(), out = c.createGain(), hp = c.createBiquadFilter(), lid = c.createDynamicsCompressor();
  out.gain.value = 0; hp.type = 'highpass'; hp.frequency.value = 520; hp.Q.value = 0.7;
  lid.threshold.value = -14; lid.knee.value = 6; lid.ratio.value = 8; lid.attack.value = 0.004; lid.release.value = 0.25;
  out.connect(hp); hp.connect(lid); lid.connect(c.destination);
  const loop = (buf) => { const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(out); src.start(0, Math.random() * 3); return g; };
  return { c, out, night: loop(cricketBuffer(c)), day: loop(birdBuffer(c)) };
}
function note(v) { // the sun settles back into the house: a soft, warm chord, A5 C#6 E6
  if (!audio || !wanted || audio.c.state !== 'running') return; const c = audio.c, t = c.currentTime;
  [[880, 0.11], [1108.7, 0.07], [1318.5, 0.05], [1760, 0.02]].forEach(([f, a]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.002); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8); o.connect(g); g.connect(audio.out); o.start(t); o.stop(t + 1.9); });
}
function soundOn(on) {
  wanted = on; son.setAttribute('aria-pressed', on);
  try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (_) {} // an iPhone on silent mutes a page, unless it says its sound was asked for
  if (on && !navigator.audioSession && !silent) { // older iPhones believe it from an ordinary player, even one that plays silence
    const b = new Uint8Array(44 + 8000).fill(128), v = new DataView(b.buffer);
    [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([p, x]) => v.setUint32(p, x));
    [[4, 8036], [16, 16], [20, 0x10001], [24, 8000], [28, 8000], [32, 0x80001], [40, 8000]].forEach(([p, x]) => v.setUint32(p, x, true));
    silent = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silent.loop = true;
  }
  if (silent) on ? silent.play().catch(() => {}) : silent.pause();
  if (on && !audio) audio = makeAudio(); if (!audio) return;
  if (on) audio.c.resume();
  audio.out.gain.setTargetAtTime(on ? 0.9 : 0, audio.c.currentTime, on ? 0.2 : 0.12);
}
let heard = false;
function firstTouch() { if (heard) return; heard = true; if (wanted) soundOn(true); } // silent until the first touch, then on
son.addEventListener('click', () => { heard = true; soundOn(son.getAttribute('aria-pressed') !== 'true'); });
addEventListener('pointerup', (e) => { if (e.target !== son) firstTouch(); if (audio && wanted && audio.c.state !== 'running' && !document.hidden) audio.c.resume(); });
addEventListener('keyup', firstTouch);
document.addEventListener('visibilitychange', () => { if (!audio) return; if (document.hidden) { audio.c.suspend(); if (silent) silent.pause(); } else if (wanted) { audio.c.resume(); if (silent) silent.play().catch(() => {}); } });
function hear(h) { if (!audio || !wanted) return; const t = audio.c.currentTime; audio.night.gain.setTargetAtTime(0.9 * (1 - smooth(0.12, 0.55, h)), t, 0.25); audio.day.gain.setTargetAtTime(0.85 * smooth(0.3, 0.75, h), t, 0.25); }

// ---------------- the phone's tilt, once « Gravité » is on (an iPhone asks its owner first) ----------------
const asks = window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function';
function tipped(e) {
  if (e.beta == null || gravite.getAttribute('aria-pressed') !== 'true') return;
  const k = Math.PI / 180, x = Math.cos(e.beta * k) * Math.sin(e.gamma * k), y = Math.sin(e.beta * k), a = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  tilt = a === 90 ? [y, -x] : a === 180 ? [-x, -y] : a === 270 || a === -90 ? [-y, x] : [x, y];
}
gravite.addEventListener('click', async () => {
  const on = gravite.getAttribute('aria-pressed') !== 'true';
  if (on && asks) { try { if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return; } catch (_) { return; } }
  gravite.setAttribute('aria-pressed', on); if (on) addEventListener('deviceorientation', tipped); else { removeEventListener('deviceorientation', tipped); tilt = null; }
  if (on && mode === 'home') { vx = vy = 0; }
});

// ---------------- hands and keys ----------------
cv.addEventListener('pointerdown', (e) => {
  if (reduce || BEAT || !scene || e.button > 0 || pid !== null) return;
  pid = e.pointerId; fx = px0 = e.clientX; fy = py0 = e.clientY; downAt = performance.now(); moved = 0;
  try { cv.setPointerCapture(pid); } catch (_) {}
  hideGuide(); if (mode === 'home' || mode === 'sink') { sy = Math.min(sy, bed[1]); } gx0 = sx; gy0 = sy; mode = 'hold';
});
cv.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { moved = Math.max(moved, Math.hypot(ev.clientX - px0, ev.clientY - py0)); fx = ev.clientX; fy = ev.clientY; } });
function up(e) {
  if (e.pointerId !== pid) return; pid = null; mode = 'free';
  if (moved < 8 && performance.now() - downAt < 300 && sy > bed[1] - 2 * r) vy = -0.62 * H; // a tap: it peeks out and falls back
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('keydown', (e) => { // the keyboard: hold the up arrow to lift it, Enter or Space to throw it
  if (reduce || BEAT || !scene) return;
  if (e.key === 'ArrowUp' && !keyHold) { e.preventDefault(); hideGuide(); keyHold = 1; gx0 = sx; gy0 = Math.min(sy, bed[1]); px0 = fx = 0; py0 = fy = 0; mode = 'hold'; }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hideGuide(); mode = 'free'; vy = -1.9 * H; vx = 0.12 * H; }
});
cv.addEventListener('keyup', (e) => { if (e.key === 'ArrowUp' && keyHold) { keyHold = 0; mode = 'free'; } });

// ---------------- the frame ----------------
let scene = null, raf = 0, last = 0, slow = [], frames = 0, gauche = () => null;
function state(still) {
  const h = height(sy - (mode === 'home' ? peek : 0)), day = smooth(0.1, 0.82, h);
  const breath = still ? 1 : 0.86 + 0.14 * Math.sin((T * 2 * Math.PI) / 5);
  const halo = (0.3 * breath + stir) * (1 - smooth(0, 0.09, h)) + 0.5 * smooth(0, 0.09, h) * (1 - 0.7 * day);
  const lamps = 1 - smooth(0.3, 0.55, h) + flare;
  return { w: W, h: H, dpr, plate: [plate[0], plate[1], plate[2]], sun: [sx, sy - (mode === 'home' ? peek : 0), r, seen(sx, sy) * smooth(0.02, 0.2, h)], L: [h, lamps, still ? 0 : T, halo], horizon, feather, still, hh: h };
}
function frame(now) {
  raf = 0; if (!last) last = now; const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now; T += dt;
  if (!BEAT) {
    const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) physics(dt / n);
    if (keyHold) fy -= H * 1.1 * dt; // the held arrow key draws the hand upward
    if (mode === 'home') { sx = bed[0]; sy = bed[1]; }
    if (mode === 'hold' || mode === 'free') maxH = Math.max(maxH, height(sy));
    flare *= Math.exp(-dt / 0.8);
    guideStep(dt);
    if (ended && taught && T > taught && mode === 'home' && pid === null && !guide) { taught = 0; showGuide('LANCEZ'); }
  } else guideStep(dt);
  const st = state(false); scene.draw(st); drawn(); if ((frames & 7) === 0 || BEAT) hear(st.hh);
  if (!BEAT && frames < 150 && ++frames > 30) { slow.push(dt); if (frames === 150) adapt(); } else frames += frames >= 150 ? 1 : 0;
  raf = requestAnimationFrame(frame);
}
function adapt() { // a phone that cannot hold the frame rate gets fewer pixels, never a slower sun
  slow.sort((a, b) => a - b); const med = slow[slow.length >> 1];
  if (med > 0.024 && quality > 0.6) { quality = quality > 0.8 ? 0.75 : 0.6; layout(); frames = 0; slow = []; }
}
function stillFrame() { if (scene) { scene.draw(state(true)); drawn(); } }
let first = true; function drawn() { if (first) { first = false; performance.mark('scene-dessinee'); } } // a standard user-timing mark: when the scene is first on screen

function setBeat(n) { // 1 night at rest · 2 lifted, at dawn (the screenshot moment) · 3 back home, the ending · 4 thrown, noon
  hideGuide(); mode = 'pinned'; vx = vy = 0; stir = peek = 0; flare = 0;
  if (n === 1) { sx = bed[0]; sy = bed[1]; showGuide('LEVEZ'); }
  if (n === 2) { sx = bed[0]; sy = plate[1] + ROOF(BED[0]) * s + 0.06 * r; }
  if (n === 3) { sx = bed[0]; sy = bed[1]; showEnd(true); showGuide('LANCEZ'); }
  if (n === 4) { sx = bed[0]; sy = bed[1] - 0.72 * (bed[1] - topY); showEnd(true); } // thrown straight up: high, a whole day, its glow clear of the logo and « Son »
}
function stillMode() { // reduced motion: dawn, the sun halfway out of the roof, the ending in place, nothing moves
  hideGuide(); gravite.hidden = true; mode = 'pinned'; sx = bed[0]; sy = plate[1] + ROOF(BED[0]) * s + 0.06 * r; showEnd(true); stillFrame();
}
function fallback() { // no WebGL: our own render of the dawn, with the ending and the buttons
  cv.hidden = true; son.hidden = true; gravite.hidden = true; hideGuide(); showEnd(true);
  const p = document.createElement('picture'); p.innerHTML = '<source media="(min-aspect-ratio: 4/5)" srcset="assets/aube-paysage.jpg"><img class="still" src="assets/aube-portrait.jpg" width="780" height="1688" alt="Le Palais Wia côté jardin à l’aube, le soleil à moitié sorti du toit de l’arche.">';
  body.prepend(p);
}

addEventListener('resize', () => {
  const wasHome = mode === 'home', u = (sx - plate[0]) / s, v = (sy - plate[1]) / s; layout(); vb = null; if (feather && scene) gauche();
  if (wasHome) { sx = bed[0]; sy = bed[1]; } else { sx = plate[0] + u * s; sy = plate[1] + v * s; }
  if (BEAT) setBeat(BEAT); else if (reduce) stillMode();
  if (reduce) stillFrame();
});
motion.addEventListener('change', () => { // honoured live, both ways
  reduce = motion.matches; if (!scene) return;
  if (reduce) { cancelAnimationFrame(raf); raf = 0; stillMode(); }
  else { mode = 'home'; sx = bed[0]; sy = bed[1]; gravite.hidden = !tilts; if (!ended) { fin.classList.add('off'); body.classList.remove('fini'); showGuide('LEVEZ'); } last = 0; raf = requestAnimationFrame(frame); }
});

// ---------------- start ----------------
const tilts = matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window;
layout(); sx = bed[0]; sy = bed[1];
try { scene = makeScene(cv); } catch (_) { scene = null; }
if (!scene) fallback();
else {
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); scene = null; fallback(); });
  const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  // their garden going on left of the photograph: wide screens only, fetched once (on a turn to wide, when it is first needed)
  let gP = null; gauche = () => gP || (gP = Promise.all([load('assets/jardin-gauche.webp'), load('assets/masques-gauche.webp')]).then(([e, m]) => { if (scene) { scene.upload(2, e); scene.upload(3, m); } }, () => {}));
  if (tilts && !reduce) gravite.hidden = false;
  Promise.all([load('assets/jardin.webp'), load('assets/masques.webp'), feather ? gauche() : null]).then(([photo, mask]) => {
    if (!scene) return; scene.upload(0, photo); scene.upload(1, mask); readSky(photo, mask);
    if (BEAT) { setBeat(BEAT); raf = requestAnimationFrame(frame); }
    else if (reduce) stillMode();
    else { showGuide('LEVEZ'); raf = requestAnimationFrame(frame); }
  }, () => { scene = null; fallback(); });
}
