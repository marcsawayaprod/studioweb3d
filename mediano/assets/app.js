/* The hand, the dial, the six notches, the words, the shots, the sound. The picture itself is in scene.js. */
(() => {
'use strict';
const $ = s => document.querySelector(s), doc = document.documentElement, TAU = Math.PI * 2, CRAN = TAU / 8, FIN = 6 * CRAN;
const scn = $('.scene'), vue = $('#vue'), motEl = $('.mot'), guide = $('.guide'), arc = $('.arc'), doigt = $('.doigt'), bloc = $('.bloc'), bSon = $('.son'), dit = $('[role=status]'), calme = matchMedia('(prefers-reduced-motion: reduce)');
const ETAPES = [...document.querySelectorAll('.etapes li')].map(l => [l.querySelector('h2').textContent, l.querySelector('p').textContent]);
const ORDRE = [0, 1, 2, 5, 3, 4];                                 // which eight lamps come on at which notch
const fixe = window.fixe; if (doc.classList.contains('fixe')) { window.enroute = 1; return; }                        // the page without 3D is in index.html, so that it also works when this file does not arrive
let S = null, W = 0, H = 0, dpr = 1, T = 0, avant = 0, raf = 0, dort = true;
let a = 0, om = 0, main = 0, vise = 0, mode = 'libre', N = 0, sw = 0, swv = 0, q = 0, verrou = 0, pid = null, px = 0, py = 0, touche = 0, guideA = 0, tenu = 0, prise = 0, vm = 0, tm = 0, sens = 0, debut = -1, fini = false;
let im = null, perdu = 0, tot = null;
const lv = new Float32Array(48), tour = new Float32Array(48);
const borne = (x, b, c) => Math.max(b, Math.min(c, x)), lisse = (b, c, x) => { const t = borne((x - b) / (c - b), 0, 1); return t * t * (3 - 2 * t); }, pause = ms => new Promise(r => setTimeout(r, ms));

/* ---------- words: they sit on a drum that turns with the dial. One weight of the letter for each step, from a thin line to a wall ---------- */
ETAPES.forEach(([m, l], k) => { const d = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p'); d.style.setProperty('--poids', (k + 2) * 100); b.textContent = m; p.textContent = l; d.append(b, p); d.style.visibility = 'hidden'; motEl.append(d); });
const mots = [...motEl.children]; let roule = 0;
function rouler(x) {
  if (calme.matches) x = Math.round(x); if (Math.abs(x - roule) < .0005) return; roule = x;
  mots.forEach((m, k) => { const o = k - x, v = Math.abs(o); m.style.visibility = v > .8 ? 'hidden' : 'visible'; if (v > .8) return;
    m.firstChild.style.opacity = borne(1.18 - v * 1.75, 0, 1); m.firstChild.style.transform = v < .001 ? 'none' : `translate3d(0,${(o * 74).toFixed(2)}%,0) rotateX(${(-o * 68).toFixed(2)}deg)`; m.lastChild.style.opacity = borne(1.15 - v * 5, 0, 1); });
}

/* ---------- sound: computed here, above 500 Hz so that a phone's small speaker gives it ---------- */
let son = null, veut = true, entendu = false, muet = null; const NOTES = [880, 987.8, 1174.7, 1318.5, 1568, 1760];
function ouvrir() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = new C(), out = c.createGain(), lim = c.createDynamicsCompressor(), b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; lim.threshold.value = -14; lim.ratio.value = 6; out.gain.value = 1.25; out.connect(lim); lim.connect(c.destination); return { c, out, b };
}
const joue = () => son && veut && son.c.state === 'running';
function note(f, t, g, d) { if (!joue()) return; t += son.c.currentTime; const o = son.c.createOscillator(), v = son.c.createGain(); o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(v); v.connect(son.out); o.start(t); o.stop(t + d + .02); }
function souffle(f, Q, t, g, d, at = .002) { if (!joue()) return; t += son.c.currentTime; const s = son.c.createBufferSource(), b = son.c.createBiquadFilter(), v = son.c.createGain(); s.buffer = son.b; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = Q; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + at); v.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(b); b.connect(v); v.connect(son.out); s.start(t, Math.random() * .9); s.stop(t + d + .03); }
const clic = g => { souffle(3400, 5, 0, .30 * g, .022); souffle(1150, 2.5, .004, .20 * g, .05); note(1500, 0, .10 * g, .04); };
const EFFET = [null,
  () => { for (let i = 0; i < 26; i++) souffle(2300 + Math.random() * 1500, 2.2, .15 + i * .104 + Math.random() * .04, (.13 + Math.random() * .11) * (1 - i * .022), .07 + Math.random() * .07, .025); },          // the pen on the paper, as long as the hand draws
  () => { for (let i = 0; i < 13; i++) { const t = .16 + i * .062 + Math.random() * .04; const g = 1 - i * .045; souffle(620 + Math.random() * 380, 2.2, t, .60 * g, .10); note(540 + Math.random() * 130, t, .17 * g, .085); } },            // the buildings, one after the other
  () => { for (let i = 0; i < 8; i++) { const t = .12 + i * .27 + Math.random() * .08; souffle(760 + Math.random() * 240, 11, t, .9, .20, .05); if (i % 2) note(2600 + Math.random() * 900, t + .05, .035, .12); } souffle(640, 1.4, 2.5, .95, .16); note(560, 2.5, .22, .14); },          // the slings creak, the chain rings, the crate comes to rest
  () => { for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const t = .18 + j * .62 + i * .058; souffle(3300 + i * 60, 5, t, .22, .018); souffle(1250, 3, t + .003, .15, .03); } note(1180, 2.1, .12, .12); souffle(900, 2, 2.1, .6, .07); },          // a ratchet, three turns, and the bolt is home
  () => { for (const t of [.35, 1.05, 1.22, 1.9]) { souffle(2600, 4, t, .34, .02); note(1900, t, .06, .05); } souffle(1500, .8, .5, .10, 1.5, .6); },          // the microscope's knobs, under two hands
  null];
const ouvre = () => { souffle(1100, .6, 0, .30, 2.9, 1.25); souffle(3200, .5, .25, .13, 2.5, 1.1); NOTES.forEach((f, i) => note(f * (i % 2 ? 1 : .5), 1.15 + i * .07, .07, 3.4)); };          // the light opens
function regler(on) {
  veut = on; bSon.setAttribute('aria-pressed', on); try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (_) {}     // an iPhone on silent mutes a page that does not say its sound was asked for
  if (on && !navigator.audioSession && !muet && matchMedia('(pointer: coarse)').matches) { const b = new Uint8Array(8044).fill(128), v = new DataView(b.buffer); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([p, x]) => v.setUint32(p, x)); [[4, 8036], [16, 16], [20, 0x10001], [24, 8000], [28, 8000], [32, 0x80001], [40, 8000]].forEach(([p, x]) => v.setUint32(p, x, true)); muet = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); muet.loop = true; } // older ones
  if (muet) on ? muet.play().catch(() => {}) : muet.pause(); if (on && !son) son = ouvrir(); if (!son) return; if (on) son.c.resume(); else setTimeout(() => { if (!veut) son.c.suspend(); }, 150); son.out.gain.setTargetAtTime(on ? 1.25 : 0, son.c.currentTime, .02);
}
function premier(e) { if (bSon.contains(e.target) || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) return; if (!entendu) { entendu = true; if (veut) { regler(true); son?.c.resume().then(() => { if (N && N < 6 && T - dernier < 1.5) { clic(.7); note(NOTES[N - 1], .012, .17, .9); EFFET[N]?.(); } }); } } else if (son && veut && son.c.state !== 'running' && !document.hidden) son.c.resume(); }   // a finger counts once it is lifted
['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(t => addEventListener(t, premier, { passive: true }));
bSon.addEventListener('click', () => { const on = bSon.getAttribute('aria-pressed') !== 'true'; entendu = true; regler(on); if (on && son) son.c.resume().then(() => clic(.8)); });
const vibre = m => { try { if (entendu || navigator.userActivation?.hasBeenActive) navigator.vibrate?.(m); } catch (_) {} };

/* ---------- the shots: four steps move. A shot starts when the light opens on it, plays once and settles on its last image, which is also the still ---------- */
const CLIPS = [1, 3, 5, 6], film = {};
function lancer(k) {
  const f = film[k], v = f.v, n = ++f.n; f.on = 1; f.t0 = T; try { v.currentTime = 0; } catch (_) {} const p = v.play(); if (p) p.then(() => { f.non = 0; }, () => { if (n === f.n) { f.on = 0; f.non = 1; } });       // a phone saving its battery may refuse: the still stays
  if (f.rv) { const suite = () => { if (!f.on || n !== f.n) return; f.neuf = 1; reveil(); v.requestVideoFrameCallback(suite); }; v.requestVideoFrameCallback(suite); }
}
function ranger(k) { const f = film[k]; f.on = 0; f.n++; f.v.pause(); if (f.sale && S && im.sc[k]) S.scene(k, im.sc[k]); f.sale = f.neuf = 0; }
function projeter(x) {
  for (const k of CLIPS) { const f = film[k]; if (!f) continue; const d = Math.abs(x - k);
    if (d > .97) { if (f.vu) { f.vu = 0; ranger(k); } } else if (d < .72 && !f.vu) { f.vu = 1; if (!calme.matches) lancer(k); }
    if (f.on && f.v.readyState > 1 && (f.neuf || (!f.rv && f.v.currentTime !== f.t))) { f.neuf = 0; f.t = f.v.currentTime; S.scene(k, f.v); f.sale = 1; } }
}
const tourne = () => CLIPS.some(k => film[k]?.on && !film[k].rv && !film[k].v.paused && !film[k].v.ended);

/* ---------- the dial ---------- */
let dernier = -9;                                                // when the last notch was crossed
function cran(k) {
  dernier = T;
  const monte = k > N; N = k; if (mode !== 'retour') tenu = T + .17; clic(monte ? 1 : .6); vibre(9);
  if (monte) { note(NOTES[k - 1], .012, .17, .9); note(NOTES[k - 1] * 2, .012, .035, .5); if (k < 6) EFFET[k]?.(); }
  vue.setAttribute('aria-valuenow', k); vue.setAttribute('aria-valuetext', k ? `étape ${k} sur 6` : 'La lampe est en veille.'); if (k && mode !== 'retour') dit.textContent = ETAPES[k - 1].join('. ');
}
function bloquer() {
  mode = 'verrou'; verrou = T; pid = null; vue.classList.remove('prise'); montrerGuide(false); vibre([16, 40, 34]);
  souffle(1300, 1.5, 0, .34, .07); note(760, 0, .17, .13); note(1140, 0, .10, .1); souffle(3000, 3, .07, .20, .03); NOTES.forEach((f, i) => note(f, .5 + i * .05, .085, 3.2));
}
let gestes = [];
function montrerGuide(on) { if (!!guideA === on) return; guide.classList.toggle('la', on); guideA = on ? 1 : 0; gestes.forEach(g => { if (on) { g.currentTime = 0; g.play(); } else g.pause(); }); }
function pas(dt) {
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; T += dt;
  for (let i = 0; i < n; i++) {
    let al; const t = T < tenu, ressort = (t ? 92 : 22) * Math.sin(TAU * a / CRAN);       // the notches: the dial falls into the nearest one, and each one holds it an instant, so no step is ever skipped
    if (mode === 'main') al = (t ? 58 : 250) * (main - a) - 26 * om - ressort;
    else if (mode === 'libre') al = -1.6 * om - ressort;
    else if (mode === 'touche') al = (t ? 40 : 150) * (vise - a) - 22 * om - (t ? ressort : 0);
    else if (mode === 'verrou') al = 900 * ((a < 0 ? -FIN : FIN) - a) - 52 * om;
    else al = q > .04 ? -8 * om : 26 * (borne(0, a - 1.1, a + 1.1) - a) * 1.6 - 9 * om;  // turning back to the start
    if (mode === 'libre' && Math.abs(a) > FIN + .1) al -= 300 * (a - Math.sign(a) * (FIN + .1));
    om += al * h; a += om * h;
    if (!calme.matches) { swv += (-46 * sw - 3.4 * swv - borne(al, -60, 60) * .0052) * h; sw = borne(sw + swv * h, -.032, .032); }   // the whole lamp answers the hand, and its light with it
  }
  const x = Math.abs(a) / CRAN, k = borne(Math.round(x), 0, 6);
  if (mode !== 'verrou' && k !== N && Math.abs(x - k) < .42) { const s = k > N ? 1 : -1; while (N !== k) cran(N + s); }
  if (mode !== 'verrou' && mode !== 'retour' && x > 5.7) { while (N < 6) cran(N + 1); bloquer(); }
  if (mode === 'touche' && Math.abs(vise - a) < .01 && Math.abs(om) < .05) mode = 'libre';
  if (mode === 'retour' && q === 0 && Math.abs(a) < .012 && Math.abs(om) < .05) { a = om = 0; mode = 'libre'; montrerGuide(true); }
  let lampes = 0;
  for (let i = 0; i < 48; i++) { const o = ORDRE[S.SET[i]], on = o < N, c = on ? 1 : N === 0 && o === 0 ? .48 * borne((T - debut) * 3.2 - tour[i] * 3, 0, 1) : 0; lv[i] += (c - lv[i]) * (1 - Math.exp(-dt / (on ? .035 + .05 * tour[i] : .10))); lampes = Math.max(lampes, Math.abs(c - lv[i])); }
  /* the end: the lamp goes up, its light opens on the whole room */
  if (mode === 'verrou' && q < 1 && T - verrou > 3.1) {
    if (!im.sc[7] && T - verrou > 9) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#E6EAEE'; g.fillRect(0, 0, 4, 4); im.sc[7] = c; S.scene(7, c); }        // the last picture did not come: the light is there all the same
    if (im.sc[7]) { if (q === 0) ouvre(); if (calme.matches) { if (!pas.coupe) { pas.coupe = true; vue.classList.add('flash'); setTimeout(() => { q = 1; pas.coupe = false; vue.classList.remove('flash'); reveil(); }, 240); } } else q = Math.min(1, q + dt / 2.9); }
  } else if (mode === 'retour') q = Math.max(0, q - dt / 1.1);
  if ((q > (S.lay.up ? .385 : .44)) !== fini) { scn.classList.toggle('fini', fini = !fini); $('[name=theme-color]').content = fini ? '#F7F8F9' : '#05070B'; }
  if (q > .74 && mode === 'verrou') fermer(true);
  if (mode === 'libre' && !guideA && N > 0 && N < 6 && T - touche > 5.5) montrerGuide(true);
  return pid !== null || mode === 'touche' || mode === 'retour' || (mode === 'verrou' && q < 1) || Math.abs(om) > .004 || Math.abs(Math.sin(TAU * a / CRAN)) > .02 || Math.abs(swv) > .0006 || Math.abs(sw) > .0005 || T - debut < 1.2 || lampes > .004;
}
function fermer(on) { if (bloc.classList.contains('la') === on) return; bloc.classList.toggle('la', on); bloc.inert = !on; vue.style.cursor = on ? 'default' : ''; if (on) { const v = 'Une salle d’opération terminée, en pleine lumière.'; dit.textContent = v + ' Clé en main. ' + $('.dit').textContent; vue.setAttribute('aria-valuetext', v); } }

/* ---------- the loop: asleep when nothing moves; a shot that plays wakes it for each of its images ---------- */
const temps = []; let mesure = 0, plein = 1, assez = false;
function image(t) {
  raf = 0; if (document.hidden || !S) { avant = 0; return; }
  const brut = avant ? (t - avant) / 1000 : 1 / 60; avant = t; const actif = pas(Math.min(brut, .05)), x = Math.min(6, Math.abs(a) / CRAN);
  projeter(x + q); rouler(q > 0 ? 6 + Math.min(1, q * 7) : x);
  S.draw({ x: q > 0 ? 6 + q : x, q: a, sw, lv, lift: H * .80 * lisse(.04, .62, q), T: calme.matches ? 4 : T });
  if (actif && brut < .2 && !assez) {                                           // a slower phone gets fewer pixels, never fewer gestures
    temps.push(brut); if (temps.length > 26) { temps.sort((x, y) => x - y); const m = temps[13]; temps.length = 0;
      if (mesure && m > mesure * .9) { assez = true; dpr = plein; S.size(W, H, dpr); }       // it did not help: the pace is the phone's own (low power mode), give the pixels back
      else if (m > .0235 && dpr > 1) { mesure = m; dpr = Math.max(1, dpr * .8); S.size(W, H, dpr); } else mesure = 0; }
  }
  dort = !actif && !tourne();
  if (!dort) raf = requestAnimationFrame(image); else { avant = 0; if (mode === 'libre' && !guideA && N > 0 && N < 6) { clearTimeout(image.g); image.g = setTimeout(() => { if (mode === 'libre' && pid === null && N > 0) montrerGuide(true); }, 2600); } }
}
function reveil() { dort = false; if (!raf && S) raf = requestAnimationFrame(image); }

/* ---------- the hand: a finger on the rim carries the rim with it, as the eye sees it, tilted ---------- */
let B = [0, 0, 1, 0, 0, 1], RX = 100;                              // the dial on the screen: its centre, and the matrix from css px to the dial's own circle
const rond = (x, y) => { x -= B[0]; y -= B[1]; return [x * B[2] + y * B[3], x * B[4] + y * B[5]]; };
function prendre(e) { if (!S) { tot = e.pointerId; return; } if (pid !== null || mode === 'verrou' || mode === 'retour' || (e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button)) return; tot = null; pid = e.pointerId; px = e.clientX; py = e.clientY; main = a; prise = Math.round(a / CRAN); vm = sens = 0; tm = e.timeStamp; mode = 'main'; vue.classList.add('prise'); try { vue.setPointerCapture(pid); } catch (_) {} montrerGuide(false); clearTimeout(image.g); reveil(); }
function tirer(e) {
  if (S && tot !== null && e.pointerId === tot) prendre(e);                                         // a finger that was already there when the lamp arrived
  if (!S || e.pointerId !== pid) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], m0 = main;
  (L.length ? L : [e]).forEach(v => {
    const [x, y] = rond(px, py), [u, w] = rond(v.clientX, v.clientY), dx = u - x, dy = w - y, r = Math.hypot(x, y) || 1, tan = (x * dy - y * dx) / r, rad = (x * dx + y * dy) / r; let d = tan / borne(r, .5, 1.3);
    if (r > 1.5 && Math.abs(rad) > 1.4 * Math.abs(tan)) { const m = v.clientY - py; sens = sens || Math.sign(prise) || (m < 0 ? 1 : -1); d = -m * .8 / RX * sens; }       // a stroke below the lamp, up or down, turns it too
    main = borne(main + d, -FIN - .12, FIN + .12); main = borne(main, a - 1.3, a + 1.3); px = v.clientX; py = v.clientY;
  }); const dt = Math.max(1, e.timeStamp - tm); tm = e.timeStamp; vm += ((main - m0) / dt * 1000 - vm) * Math.min(1, dt / 45); touche = T; reveil();
}
function lacher(e) { if (e.pointerId === tot) tot = null; if (e.pointerId !== pid) return; pid = null; touche = T; vue.classList.remove('prise'); reveil();
  for (const k of CLIPS) { const f = film[k]; if (f?.non) { if (f.vu && T - f.t0 < .9) lancer(k); else f.v.play().then(() => { f.non = 0; if (!f.on) f.v.pause(); }, () => {}); } }          // the finger that lifts is the permission a saving phone was waiting for
  if (mode !== 'main') return;
  const d = (main + (e.timeStamp - tm < 70 ? vm * .05 : 0)) / CRAN - prise, k = Math.abs(d) > .26 && Math.abs(d) < 1 ? Math.sign(d) : Math.round(d); vise = borne(prise + k, -6, 6) * CRAN; mode = 'touche';
  if (Math.abs(main - prise * CRAN) < .03) { swv += .06; if (N < 6) montrerGuide(true); }                                                               // a tap: the lamp answers, and the guide shows the gesture again
}
vue.addEventListener('pointerdown', prendre); vue.addEventListener('pointermove', tirer); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => vue.addEventListener(t, lacher));
function crans(s) { if (!S || mode === 'verrou' || mode === 'retour' || pid !== null) return; const sens = a < -.02 ? -1 : 1, d = mode === 'touche' ? Math.round(Math.abs(vise) / CRAN) : Math.round(Math.abs(a) / CRAN), k = borne(d + s, 0, 6); vise = sens * k * CRAN; mode = 'touche'; touche = T; montrerGuide(false); reveil(); }
addEventListener('keydown', e => { const f = document.activeElement; if (f && f !== document.body && f !== vue) return; const s = { ArrowRight: 1, ArrowUp: 1, Enter: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); if (!e.repeat || mode !== 'touche') crans(s); });
let roue = 0, roueT = 0, roueN = 0; vue.addEventListener('wheel', e => {                                                 // 90 px of wheel is a notch, never two at once
  e.preventDefault(); const t = e.timeStamp; if (t - roueT > 260) roue = 0; roueT = t; roue += (e.deltaY + e.deltaX) * (e.deltaMode ? 30 : 1); if (Math.abs(roue) < 90 || t - roueN < 300) return; roueN = t; crans(Math.sign(roue)); roue = 0;
}, { passive: false });
$('.refaire').addEventListener('click', e => { fermer(false); dit.textContent = 'La lampe est en veille.'; mode = 'retour'; pas.coupe = false; if (calme.matches) q = 0; if (e.detail) e.currentTarget.blur(); else vue.focus({ preventScroll: true }); reveil(); });   // by key, the focus goes back to the lamp; by finger, no ring

/* ---------- size ---------- */
function taille() {
  if (!S) return; W = vue.clientWidth; H = vue.clientHeight; S.size(W, H, dpr); habiller();
  const b = mots[0].firstChild, f = parseFloat(getComputedStyle(b).fontSize), haut = H - parseFloat(getComputedStyle(motEl).bottom) - mots[0].offsetHeight; S.bas = S.lay.up ? (W / H > .62 ? [haut - f * .95, haut + f * .22] : [haut - f * .62, haut + f * .55]) : [haut - f * (H < 480 ? .45 : .30), H * 1.0];            // the foot of the picture goes dark where the word begins, whatever the height of the screen
  const P = (x, y) => S.place(x, y, 1), [r, l, d, u] = [P(1, 0), P(-1, 0), P(0, 1), P(0, -1)], ex = [(r[0] - l[0]) / 2, (r[1] - l[1]) / 2], ey = [(d[0] - u[0]) / 2, (d[1] - u[1]) / 2], k = 1 / (ex[0] * ey[1] - ex[1] * ey[0]); B = [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, ey[1] * k, -ey[0] * k, -ex[1] * k, ex[0] * k]; RX = Math.hypot(...ex);
  /* the guide: a fingertip carries the near rim, from right to left */
  const n = 30, pts = Array.from({ length: n + 1 }, (_, i) => { const t = (24 + 124 * i / n) * Math.PI / 180; return P(1.10 * Math.cos(t), 1.10 * Math.sin(t)); }), pos = p => `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`, quand = i => .15 + .50 * (i / n < .5 ? 2 * (i / n) ** 2 : 1 - 2 * (1 - i / n) ** 2);
  arc.setAttribute('d', 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')); gestes.forEach(g => g.cancel()); gestes = []; doigt.style.transform = pos(pts[0]);
  if (doigt.animate && !calme.matches) {
    const o = { duration: 3800, iterations: Infinity }; gestes = [
      doigt.animate([{ offset: 0, transform: pos(pts[0]), opacity: 0 }, { offset: .12, transform: pos(pts[0]), opacity: 1 }, ...pts.map((p, i) => ({ offset: quand(i), transform: pos(p), opacity: 1 })), { offset: .78, transform: pos(pts[n]), opacity: 0 }, { offset: 1, transform: pos(pts[n]), opacity: 0 }], o),
      arc.animate([{ offset: 0, strokeDashoffset: 1, opacity: 0 }, { offset: .15, strokeDashoffset: 1, opacity: 1 }, ...pts.slice(1).map((p, i) => ({ offset: quand(i + 1), strokeDashoffset: 1 - (i + 1) / n, opacity: 1 })), { offset: .84, strokeDashoffset: 0, opacity: 0 }, { offset: 1, strokeDashoffset: 0, opacity: 0 }], o)];
    if (!guideA) gestes.forEach(g => g.pause());
  }
  reveil();
}

/* ---------- start ---------- */
const charger = u => new Promise((r, e) => { const i = new Image(); i.onload = () => r(i); i.onerror = e; i.src = 'assets/' + u; }), FORME = () => innerWidth / innerHeight < .9 ? '' : 'L';
async function obstine(u) { for (let essai = 0; ; essai++) try { const i = await charger(u + (essai ? '?' + essai : '')); await i.decode?.().catch(() => {}); return i; } catch (e) { if (essai > 1) throw e; await pause(800 + essai * 1600); } }          // three tries
let forme = null, serie = 0;
async function habiller() {                                      // the stills of this screen's shape, then its four shots, one after the other
  const p = S.lay.up ? '' : 'L'; if (p === forme) return; const premiere = forme === null; forme = p; const moi = ++serie;
  for (const k in film) { const f = film[k]; f.on = 0; f.n++; f.v.pause(); f.v.remove(); URL.revokeObjectURL(f.u); delete film[k]; }
  await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(async k => { if (premiere && im.sc[k]) return; try { const i = await obstine(p + k + '.webp'); if (moi !== serie) return; im.sc[k] = i; if (S) S.scene(k, i); reveil(); } catch (_) {} }));
  const c = navigator.connection; if (calme.matches || c?.saveData || /2g/.test(c?.effectiveType || '')) return;
  for (const k of CLIPS) try {
    if (moi !== serie) return; const r = await fetch(`assets/${p}${k}.mp4`); if (!r.ok) continue; const b = await r.blob(); if (moi !== serie) return;
    const v = document.createElement('video'), u = URL.createObjectURL(b.type.startsWith('video') ? b : new Blob([b], { type: 'video/mp4' })); v.muted = v.defaultMuted = v.playsInline = true; ['muted', 'playsinline', 'aria-hidden', 'disableremoteplayback'].forEach(n => v.setAttribute(n, n === 'aria-hidden' ? 'true' : '')); v.tabIndex = -1; v.className = 'plan'; v.preload = 'auto'; v.src = u; scn.append(v); v.load();
    await Promise.race([new Promise(r => v.addEventListener('loadeddata', r, { once: true })), pause(4000)]); if (moi !== serie) { v.remove(); URL.revokeObjectURL(u); return; }
    film[k] = { v, u, n: 0, rv: !!v.requestVideoFrameCallback, vu: Math.abs(Math.abs(a) / CRAN - k) < .97 ? 1 : 0 };
  } catch (_) {}
}
function monter() { S = window.makeScene(vue, im); if (!S) return false; im.sc.forEach((i, k) => S.scene(k, i)); for (const k in film) film[k].sale = 0; return true; }
async function partir() {
  try {
    const t = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false }); if (!t) return fixe(); t.getExtension('WEBGL_lose_context')?.loseContext();
    const p = FORME(), [corps, moyeu, plateau, lentilles, s0, s1] = await Promise.all(['corps.webp', 'moyeu.webp', 'plateau.webp', 'lentilles.webp', p + '0.webp', p + '1.webp'].map(charger)); if (doc.classList.contains('fixe')) return;
    im = { corps, moyeu, plateau, lentilles, sc: [] }; if (p === FORME()) { im.sc[0] = s0; im.sc[1] = s1; } dpr = plein = Math.min(devicePixelRatio || 1, 2); if (!monter()) return fixe();
  } catch (e) { console.error(e); return fixe(); }
  window.enroute = 2; S.LED.forEach((l, i) => { tour[i] = ((Math.atan2(l[1], l[0]) / TAU) + 1.25) % 1; });
  bloc.inert = true; debut = T; taille(); addEventListener('resize', taille); document.fonts?.ready.then(taille); vue.classList.add('la'); reveil(); setTimeout(() => { if (N === 0 && pid === null && mode === 'libre') montrerGuide(true); }, 700);
}
/* the graphics card can drop a page that slept in a pocket: it gives the picture back, and everything is where it was */
const guetter = () => { clearTimeout(perdu); if (im && !S && !document.hidden) perdu = setTimeout(() => { if (S) return; window.enroute = 1; fixe(); if (bloc.classList.contains('la')) bloc.scrollIntoView(); }, 4000); };
vue.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!im) return; S = null; pid = null; guetter(); });
vue.addEventListener('webglcontextrestored', () => { clearTimeout(perdu); if (!im || S || doc.classList.contains('fixe')) return; if (monter()) taille(); else { window.enroute = 1; fixe(); } });
document.addEventListener('visibilitychange', () => { avant = 0; if (document.hidden) { if (son) son.c.suspend(); if (muet) muet.pause(); for (const k in film) film[k].v.pause(); } else { if (son && veut && entendu) { son.c.resume(); if (muet) muet.play().catch(() => {}); } for (const k in film) if (film[k].on && !film[k].v.ended) film[k].v.play().catch(() => {}); guetter(); reveil(); } });
window.enroute = 1; partir();
})();
