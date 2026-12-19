/* The hand, the dial, the six notches, the words, the film, the sound. The picture itself is in scene.js. */
(() => {
'use strict';
const $ = s => document.querySelector(s), doc = document.documentElement, TAU = Math.PI * 2, CRAN = TAU / 6, FIN = TAU;                 // six notches, one whole turn: one notch for each module of the lamp
const scn = $('.scene'), vue = $('#vue'), motEl = $('.mot'), guide = $('.guide'), arc = $('.arc'), doigt = $('.doigt'), bloc = $('.bloc'), bSon = $('.son'), dit = $('[role=status]'), calme = matchMedia('(prefers-reduced-motion: reduce)');
const ETAPES = [...document.querySelectorAll('.etapes li')].map(l => [l.querySelector('h2').textContent, l.querySelector('p').textContent]);
const ORDRE = [2, 3, 4, 5, 0, 1], ENVERS = [2, 1, 0, 5, 4, 3];       // the module that a notch brings to the front is the one that lights; turned the other way, the other order
const fixe = window.fixe; if (doc.classList.contains('fixe')) { window.enroute = 1; return; }                        // the page without 3D is in index.html, so that it also works when this file does not arrive
let S = null, W = 0, H = 0, dpr = 1, T = 0, avant = 0, raf = 0, dort = true;
let a = 0, om = 0, main = 0, vise = 0, mode = 'libre', N = 0, sw = 0, swv = 0, q = 0, verrou = 0, pid = null, px = 0, py = 0, touche = 0, guideA = 0, tenu = 0, prise = 0, vm = 0, tm = 0, sens = 0, part = 0, debut = -1;
let im = null, perdu = 0, tot = null;
const lv = new Float32Array(6); let lum = 1, noir = calme.matches ? 1 : .34;                  // the first picture is the lamp switched off; its light comes on when the hand can take it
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
/* the film's own sound, one piece for each notch: chalk, resin, panels, crates, motors, footsteps */
const piste = {}, FORCE = [0, 1.5, 1.15, .85, 2.6, 2.4, 1.4, 3.2]; let bande = null;
function decoder(k) { const p = piste[k]; if (!son || !p?.brut) return; const d = p.brut; p.brut = null; son.c.decodeAudioData(d, b => { p.b = b; const f = film[k]; if (f?.on && !f.v.ended && !bande) bander(k); }, () => {}); }
function taire(t = .07) { if (!bande) return; const { s, v } = bande, n = son.c.currentTime; bande = null; v.gain.cancelScheduledValues(n); v.gain.setTargetAtTime(0, n, t); s.stop(n + t * 6); }
function bander(k) { taire(); const b = piste[k]?.b, de = film[k].v.currentTime; if (!joue() || !b || de > b.duration - .2) return; const n = son.c.currentTime, s = son.c.createBufferSource(), v = son.c.createGain(); s.buffer = b; v.gain.setValueAtTime(0, n); v.gain.linearRampToValueAtTime(FORCE[k], n + .03); s.connect(v); v.connect(son.out); s.start(n, de); const moi = bande = { s, v, k }; s.onended = () => { if (bande === moi) bande = null; }; }
const ouvre = () => { souffle(900, .7, .2, .16, 4.2, 2.0); NOTES.forEach((f, i) => note(f * (i % 2 ? 1 : .5), 2.6 + i * .09, .06, 3.8)); };          // the lamp goes up, the day comes in
function regler(on) {
  veut = on; bSon.setAttribute('aria-pressed', on); try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (_) {}     // an iPhone on silent mutes a page that does not say its sound was asked for
  if (on && !navigator.audioSession && !muet && matchMedia('(pointer: coarse)').matches) { const b = new Uint8Array(8044).fill(128), v = new DataView(b.buffer); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([p, x]) => v.setUint32(p, x)); [[4, 8036], [16, 16], [20, 0x10001], [24, 8000], [28, 8000], [32, 0x80001], [40, 8000]].forEach(([p, x]) => v.setUint32(p, x, true)); muet = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); muet.loop = true; } // older ones
  if (muet) on ? muet.play().catch(() => {}) : muet.pause(); if (on && !son) son = ouvrir(); if (!son) return; if (on) son.c.resume(); else setTimeout(() => { if (!veut) son.c.suspend(); }, 150); son.out.gain.setTargetAtTime(on ? 1.25 : 0, son.c.currentTime, .02);
}
function premier(e) { if (bSon.contains(e.target) || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) return; if (!entendu) { entendu = true; if (veut) { regler(true); son?.c.resume().then(() => { CLIPS.forEach(decoder); if (N && N < 6 && T - dernier < 1.5) { clic(.7); note(NOTES[N - 1], .012, .17, .9); } const k = CLIPS.find(k => film[k]?.on && !film[k].v.ended); if (k) bander(k); }); } } else if (son && veut && son.c.state !== 'running' && !document.hidden) son.c.resume(); }   // a finger counts once it is lifted
['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(t => addEventListener(t, premier, { passive: true }));
bSon.addEventListener('click', () => { const on = bSon.getAttribute('aria-pressed') !== 'true'; entendu = true; regler(on); if (on && son) son.c.resume().then(() => { CLIPS.forEach(decoder); clic(.8); const k = CLIPS.find(k => film[k]?.on && !film[k].v.ended); if (k && !bande) bander(k); }); });
const vibre = m => { try { if (entendu || navigator.userActivation?.hasBeenActive) navigator.vibrate?.(m); } catch (_) {} };

/* ---------- the film: one piece for each notch, then the sunrise. The camera never moves, so each piece starts on the image where the one before it stopped; it plays once and settles on its last image, which is also the still ---------- */
const CLIPS = [1, 2, 3, 4, 5, 6, 7], film = {}, ici = new Uint8Array(8), sale = new Uint8Array(8); let noirs = 0;                  // noirs: -1 once a film's image has been seen on the graphics card, 3 when three in a row came out black: then the stills do the work. sale: this step's picture on the card is not its finished one
/* a quick hand gets ahead of the film. When the line brings its piece within three seconds, the room stays in half-light until it is there, then the light comes up and it plays. On a slower line, or if it does not come, the finished step is shown */
const promis = new Set(), KO = [0, 94, 238, 542, 135, 317, 217, 352, 156, 95]; let att = 0, attT = 0, clin = 0, vain = false, cours = 0, coursT = 0, debit = 0, devant = 0;      // KO: the weight of each piece, then of the lamp's angles and of the stills (65 KB less: a still and a sound are added to each). cours: what is on its way. devant: what else comes before the first piece. debit: the line, in KB a second. vain: the last wait was for nothing
function bientot(k) { if (vain || !promis.has(k)) return false; if (!debit) return true; const fait = cours ? debit * (performance.now() - coursT) / 1000 : 0; return ((cours && cours !== k ? Math.max(0, KO[cours] + 65 - fait) : 0) + devant + KO[k] + 25 - (cours === k ? fait : 0)) / debit < 2.7; }
function montrer(k) { if (att === k) att = 0; if (!S || !im.sc[k]) return; if (q === 0 && !calme.matches && lum > .1 && k === borne(Math.round(Math.abs(a) / CRAN), 0, 6)) clin = k; else { S.scene(k, im.sc[k]); sale[k] = 0; } reveil(); }      // the finished step. In view, the picture changes in the dark of a blink
function lancer(k) {
  const f = film[k]; att = clin = 0; if (calme.matches || noirs > 2) return; if (!f) { if (k < 7 && bientot(k)) { att = k; attT = performance.now(); sale[k] = 1; S.scene(k, im.sc[k - 1] || im.sc[0]); } return; }
  const v = f.v, n = ++f.n; f.on = sale[k] = 1; f.neuf = f.vu = 0; f.t0 = T; S.scene(k, im.sc[k - 1] || im.sc[k]); try { v.currentTime = 0; } catch (_) {}
  const p = v.play(); if (p) p.then(() => { f.non = 0; f.ok = 1; if (n === f.n) bander(k); }, () => { if (n === f.n) { f.on = 0; f.non = 1; montrer(k); } });       // a phone saving its battery may refuse: the still takes its place
  if (f.rv) { setTimeout(() => { if (f.on && n === f.n && !f.vu && !v.paused) { f.rv = 0; reveil(); } }, 900); const suite = () => { if (!f.on || n !== f.n) return; f.neuf = f.vu = 1; reveil(); v.requestVideoFrameCallback(suite); }; v.requestVideoFrameCallback(suite); }
}
function ranger(k) { if (att === k) att = 0; if (clin === k) clin = 0; const f = film[k]; if (f) { f.on = f.neuf = 0; f.n++; f.v.pause(); if (bande?.k === k) taire(); } if (sale[k] && S && im.sc[k]) { S.scene(k, im.sc[k]); sale[k] = 0; } }
function projeter(x) {
  for (const k of CLIPS) { const d = k - x;
    if (k < 7 ? Math.abs(d) > .97 : q === 0) { if (ici[k]) { ici[k] = 0; ranger(k); } } else if (!ici[k] && (k === 7 || Math.abs(d) < .62)) { ici[k] = 1; if (mode !== 'retour' && (d > 0 || k === 7)) lancer(k); }       // forwards the step happens; backwards, or on the way back to the start, it is simply there
    const f = film[k]; if (f?.on && f.v.readyState > 1 && (f.neuf || (!f.rv && f.v.currentTime !== f.t))) { f.neuf = 0; f.t = f.v.currentTime; S.scene(k, f.v);
      if (noirs >= 0) { noirs = S.noire(k, f.v.videoWidth, f.v.videoHeight) ? noirs + 1 : -1; if (noirs > 2) { f.on = 0; f.v.pause(); if (im.sc[k]) S.scene(k, im.sc[k]); } } } }
}
const BORDS = { 3: 6.05, 4: 1.9, 6: .4, 7: 1.75 }, murs = k => film[k]?.on && BORDS[k] ? 1 - lisse(BORDS[k], BORDS[k] + .4, film[k].v.currentTime) : 0;      // how long something crosses the edges of the film (crates, arms, the technician)
const court = k => film[k]?.on && !film[k].v.ended, tourne = () => CLIPS.some(k => court(k) && !film[k].rv && !film[k].v.paused);

/* ---------- call-outs: a thin chalk line runs to the thing, its name comes after it. They wait until the thing is in its place ---------- */
const notes = [...document.querySelectorAll('.note')].map(g => ({ g, k: +g.dataset.k, des: +g.dataset.des, la: false }));
function noter(x) { for (const n of notes) { const f = film[n.k], la = q === 0 && mode !== 'retour' && att !== n.k && clin !== n.k && Math.abs(x - n.k) < .16 && (!f?.on || f.v.currentTime > n.des || f.v.ended); if (la !== n.la) n.g.classList.toggle('la', n.la = la); } }

/* ---------- the dial ---------- */
let dernier = -9;                                                // when the last notch was crossed
function cran(k) {
  dernier = T;
  const monte = k > N; N = k; if (mode !== 'retour') tenu = T + .17; clic(monte ? 1 : .6); vibre(9);
  if (monte) { note(NOTES[k - 1], .012, .17, .9); note(NOTES[k - 1] * 2, .012, .035, .5); }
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
    let al; const t = T < tenu, ressort = (t ? 92 : 24) * Math.sin(TAU * a / CRAN);       // the notches: the dial falls into the nearest one, and each one holds it an instant, so no step is ever skipped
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
  let lampes = 0; const age = T - debut, veille = calme.matches ? 1 : lisse(.25, 1.5, age);
  for (let i = 0; i < 6; i++) { const o = (a < -.02 ? ENVERS : ORDRE)[i], c = o < N ? 1 : N === 0 && o === 0 ? .46 * veille : 0; lv[i] += (c - lv[i]) * (1 - Math.exp(-dt / (c > lv[i] ? .06 : .11))); lampes = Math.max(lampes, Math.abs(c - lv[i])); }
  noir += ((mode === 'retour' && q > 0 ? lisse(.05, .45, q) : .34 + .66 * veille) - noir) * (1 - Math.exp(-dt / .09));
  if (att) { const k = att, f = film[k] && noirs < 3; if (f) lancer(k); else if (film[k] || !promis.has(k) || performance.now() - attT > 3500) { vain = !film[k] && promis.has(k); montrer(k); } if (!att && mode === 'verrou') verrou = f ? T : T - 1.2; }
  { const f = Math.abs(x - borne(Math.round(x), 0, 6)), c = clin ? 0 : (1 - .95 * lisse(.08, .40, f)) * (att ? .26 : 1); lum += (c - lum) * (1 - Math.exp(-dt / (c > lum ? .17 : .035))); lampes = Math.max(lampes, Math.abs(c - lum)); if (clin && lum < .08) { S.scene(clin, im.sc[clin]); sale[clin] = clin = 0; } }        // the light falls at once and comes back like a breath
  /* the end: the technician has closed the panel; the lamp goes up, the day comes in */
  if (mode === 'verrou' && q < 1 && !att && !clin && (q > 0 || film[7] || !bientot(7) || T - verrou > 9) && (calme.matches || !film[6] ? T - verrou > 3.1 : T - verrou > 2 && !court(6) || T - verrou > 9)) {
    if (im.sc[7]) { if (q === 0) ouvre(); if (calme.matches) { if (!pas.coupe) { pas.coupe = true; vue.classList.add('flash'); setTimeout(() => { q = 1; pas.coupe = false; vue.classList.remove('flash'); reveil(); }, 240); } } else q = Math.min(1, q + dt / 5.2); }
    else if (T - verrou > 9) { im.sc[7] = im.sc[6] || im.sc[0]; S.scene(7, im.sc[7]); }                        // the last picture did not come: the room stays as it is, and the last words are there all the same
  } else if (mode === 'retour') q = Math.max(0, q - dt / .9);
  scn.classList.toggle('leve', q > .01 && mode === 'verrou'); if (q > .4827 && mode === 'verrou') fermer(true);
  if (mode === 'libre' && !guideA && N > 0 && N < 6 && T - touche > 9 && !court(N)) montrerGuide(true);
  return pid !== null || att || clin || mode === 'touche' || mode === 'retour' || (mode === 'verrou' && q < 1) || Math.abs(om) > .004 || Math.abs(Math.sin(TAU * a / CRAN)) > .02 || Math.abs(swv) > .0006 || Math.abs(sw) > .0005 || age < 2 || lampes > .004;
}
function fermer(on) { if (bloc.classList.contains('la') === on) return; bloc.classList.toggle('la', on); scn.classList.toggle('fini', on); bloc.inert = !on; vue.style.cursor = on ? 'default' : ''; if (on) { const v = 'La salle d’opération terminée, le jour se lève.'; dit.textContent = v + ' Clé en main. ' + $('.dit').textContent; vue.setAttribute('aria-valuetext', v); } }

/* ---------- the loop: asleep when nothing moves; a shot that plays wakes it for each of its images ---------- */
const temps = []; let mesure = 0, plein = 1, assez = false, autre = false, net = false;
function image(t) {
  raf = 0; if (document.hidden || !S) { avant = 0; return; }
  const brut = avant ? (t - avant) / 1000 : 1 / 60; avant = t; const actif = pas(Math.min(brut, .05)), x = Math.min(6, Math.abs(a) / CRAN);
  if (autre) { autre = false; S.size(W, H, dpr); }                                  // a new size empties the canvas: it is set right before a picture is drawn, never after
  if (!net && Math.abs(a) > .004) { net = true; if (T - debut < 1) { vue.style.transition = 'none'; setTimeout(() => { vue.style.transition = ''; }, 900); } }       // a hand quicker than the fade of the first picture: no second lamp behind the one that turns
  projeter(x); noter(x); rouler(q > 0 ? 6 + Math.min(1, q * 5) : x);
  S.draw({ x, q, a, sw, lv, lift: (S.lay.y + S.lay.e) * lisse(.03, .56, q), T: calme.matches ? 4 : T, calme: calme.matches, souffle: noir, lum, mur: murs(q > 0 ? 7 : Math.round(x)), pose: S.depart ? borne((T - debut - .45) / .9, 0, 1) : 1, trace: q > 0 || N > 4 || (N === 4 && att !== 4 && (!film[4]?.on || film[4].v.currentTime > 2.7 || film[4].v.ended)) });
  if (actif && brut < .2 && !assez) {                                           // a slower phone gets fewer pixels, never fewer gestures
    temps.push(brut); if (temps.length > 26) { temps.sort((x, y) => x - y); const m = temps[13]; temps.length = 0;
      if (mesure && m > mesure * .9) { assez = true; dpr = plein; autre = true; }       // it did not help: the pace is the phone's own (low power mode), give the pixels back
      else if (m > .0235 && dpr > 1) { mesure = m; dpr = Math.max(1, dpr * .8); autre = true; } else mesure = 0; }
  }
  dort = !actif && !tourne();
  if (!dort) raf = requestAnimationFrame(image); else { avant = 0; if (mode === 'libre' && !guideA && N > 0 && N < 6) { clearTimeout(image.g); image.g = setTimeout(() => { if (mode === 'libre' && pid === null && N > 0) montrerGuide(true); }, 4200); } }
}
function reveil() { dort = false; if (!raf && S) raf = requestAnimationFrame(image); }

/* ---------- the hand: a finger on the rim carries the rim with it, as the eye sees it, tilted ---------- */
let B = [0, 0, 1, 0, 0, 1], RX = 100;                              // the dial on the screen: its centre, and the matrix from css px to the dial's own circle
const rond = (x, y) => { x -= B[0]; y -= B[1]; return [x * B[2] + y * B[3], x * B[4] + y * B[5]]; };
function prendre(e) { if (!S) { tot = e.pointerId; return; } if (pid !== null || mode === 'verrou' || mode === 'retour' || (e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button)) return; tot = null; pid = e.pointerId; px = e.clientX; py = e.clientY; main = a; prise = Math.round(a / CRAN); vm = sens = part = 0; tm = e.timeStamp; mode = 'main'; vue.classList.add('prise'); try { vue.setPointerCapture(pid); } catch (_) {} montrerGuide(false); clearTimeout(image.g); reveil(); }
function tirer(e) {
  if (S && tot !== null && e.pointerId === tot) prendre(e);                                         // a finger that was already there when the lamp arrived
  if (!S || e.pointerId !== pid) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], m0 = main;
  (L.length ? L : [e]).forEach(v => {
    const [x, y] = rond(px, py), [u, w] = rond(v.clientX, v.clientY), dx = u - x, dy = w - y, r = Math.hypot(x, y) || 1, tan = (x * dy - y * dx) / r, rad = (x * dx + y * dy) / r; let d = tan / borne(r, .5, 1.3);
    if (r > 1.5 && Math.abs(rad) > 1.4 * Math.abs(tan)) { const m = v.clientY - py; sens = sens || Math.sign(prise) || (m < 0 ? 1 : -1); d = -m * .8 / RX * sens; }       // a stroke below the lamp, up or down, turns it too
    main = borne(main + d, -FIN - .12, FIN + .12); main = borne(main, a - 1.3, a + 1.3); px = v.clientX; py = v.clientY;
  }); const dt = Math.max(1, e.timeStamp - tm); if (!part && Math.abs(main / CRAN - prise) > .1) part = tm || 1; tm = e.timeStamp; vm += ((main - m0) / dt * 1000 - vm) * Math.min(1, dt / 45); touche = T; reveil();
}
function lacher(e) { if (e.pointerId === tot) tot = null; if (e.pointerId !== pid) return; pid = null; touche = T; vue.classList.remove('prise'); reveil();
  for (const k of CLIPS) { const f = film[k]; if (f?.non && ici[k] && T - f.t0 < 1.2) lancer(k); }                                          // the finger that lifts is the permission a phone in low power mode waits for: the piece it refused starts now,
  if (!calme.matches) for (const k of [N + 1, N === 5 ? 7 : N + 2]) { const f = film[k]; if (f && !f.ok && !f.on) { f.ok = 1; f.v.play().then(() => { if (!f.on) { f.v.pause(); f.v.currentTime = 0; } }, () => { f.ok = 0; }); } }      // and the next ones are allowed in advance
  if (mode !== 'main') return;
  const d = (main + (e.timeStamp - tm < 70 ? borne(vm * .05, -.5, .5) : 0)) / CRAN - prise, s = Math.sign(d), m = Math.abs(d), vif = e.timeStamp - part < 700;       // one stroke, one step: however fast the thumb, no step and no film is skipped.
  vise = borne(prise + (m < .26 ? 0 : s * (vif || m < 1 ? Math.max(1, Math.round((a / CRAN - prise) * s)) : Math.round(m))), -6, 6) * CRAN; mode = 'touche';                // Only a hand that keeps turning takes the lamp through several
  if (Math.abs(main - prise * CRAN) < .03) { swv += .06; if (N < 6) montrerGuide(true); }                                                               // a tap: the lamp answers, and the guide shows the gesture again
}
vue.addEventListener('pointerdown', prendre); vue.addEventListener('pointermove', tirer); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => vue.addEventListener(t, lacher));
function crans(s) { if (!S || mode === 'verrou' || mode === 'retour' || pid !== null) return; const sens = a < -.02 ? -1 : 1, d = mode === 'touche' ? Math.round(Math.abs(vise) / CRAN) : Math.round(Math.abs(a) / CRAN), k = borne(d + s, 0, 6); vise = sens * k * CRAN; mode = 'touche'; touche = T; montrerGuide(false); reveil(); }
addEventListener('keydown', e => { const f = document.activeElement; if (f && f !== document.body && f !== vue) return; const s = { ArrowRight: 1, ArrowUp: 1, Enter: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); if (!e.repeat || mode !== 'touche') crans(s); });
let roue = 0, roueT = 0, roueN = -9999, roueM = 0, suite = false; vue.addEventListener('wheel', e => {       // a stroke on a trackpad and the run that follows it are one notch; a wheel that keeps turning gives about one a second
  e.preventDefault(); const t = e.timeStamp, d = (e.deltaY + e.deltaX) * (e.deltaMode ? 30 : 1), f = Math.abs(d), libre = t - roueT > 180; roueT = t;
  if (libre) { suite = false; roue = roueM = 0; } else if (suite && ((t - roueN > 450 && f > 1.7 * roueM + 5) || (t - roueN > 1100 && f > 60))) { suite = false; roue = 0; }
  roueM += (f - roueM) * .3; if (suite || t - roueN < 450) return; roue += d; if (Math.abs(roue) < 60) return; roueN = t; suite = true; crans(Math.sign(roue)); roue = 0;
}, { passive: false });
$('.refaire').addEventListener('click', e => { fermer(false); dit.textContent = 'La lampe est en veille.'; mode = 'retour'; pas.coupe = false; if (calme.matches) q = 0; if (e.detail) e.currentTarget.blur(); else vue.focus({ preventScroll: true }); reveil(); });   // by key, the focus goes back to the lamp; by finger, no ring

/* ---------- size ---------- */
function taille() {
  if (!S) return; W = vue.clientWidth; H = vue.clientHeight; S.size(W, H, dpr); habiller();
  const b = mots[0].firstChild, f = parseFloat(getComputedStyle(b).fontSize), haut = H - parseFloat(getComputedStyle(motEl).bottom) - mots[0].offsetHeight; S.bas = S.lay.up ? [haut - f * .95, haut + f * .50] : [haut - f * .70, haut + f * .26];            // the floor goes dark where the word stands, whatever the height of the screen
  const [fx, fy, fw, fh] = S.lay.film; notes.forEach(({ g }) => {
    const haut = S.lay.up || !g.dataset.l, [ax, ay, bx, by] = (haut ? g.dataset.p : g.dataset.l).split(' ').map(Number), X = fx + ax * fw, Y = fy + ay * fh, U = fx + bx * fw, V = fy + by * fh, t = g.querySelector('text'), tr = g.querySelectorAll('path'), pt = g.querySelectorAll('circle'), d = haut ? +g.dataset.sens : 1;
    const ligne = (e, x0, y0, x1, y1) => e.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`), point = (e, x, y) => { e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1)); };
    t.style.textAnchor = d ? d > 0 ? 'start' : 'end' : 'middle'; point(pt[0], X, Y); if (d) { ligne(tr[0], X, Y, U, V); t.setAttribute('x', U + 7 * d); t.setAttribute('y', V); }
    else { const l = t.getComputedTextLength() / 2 + 8, c = (X + U) / 2; point(pt[1], U, V); ligne(tr[0], X, Y, Math.max(X, c - l), Y); ligne(tr[1], U, V, Math.min(U, c + l), V); t.setAttribute('x', c); t.setAttribute('y', Y); } });
  const P = (x, y) => S.place(x, y), [r, l, d, u] = [P(1, 0), P(-1, 0), P(0, 1), P(0, -1)], ex = [(r[0] - l[0]) / 2, (r[1] - l[1]) / 2], ey = [(d[0] - u[0]) / 2, (d[1] - u[1]) / 2], k = 1 / (ex[0] * ey[1] - ex[1] * ey[0]); B = [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, ey[1] * k, -ey[0] * k, -ex[1] * k, ex[0] * k]; RX = Math.hypot(...ex);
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
const charger = u => new Promise((r, e) => { const i = new Image(); i.onload = () => r(i); i.onerror = e; i.src = 'v3/' + u; }), FORME = () => innerWidth / innerHeight < .9 ? '' : 'L';
async function obstine(u) { for (let essai = 0; ; essai++) try { const i = await charger(u + (essai ? '?' + essai : '')); await i.decode?.().catch(() => {}); return i; } catch (e) { if (essai > 1) throw e; await pause(800 + essai * 1600); } }          // three tries
let forme = null, serie = 0;
async function habiller() {                                      // the first still of this screen's shape, the lamp's other angles, then the film, piece after piece, each with its still and its sound: the one the hand is about to ask for goes first. On a slow line, all the stills before anything else
  const p = S.lay.up ? '' : 'L'; if (p === forme) return; const premiere = forme === null; forme = p; const moi = ++serie;
  for (const k in film) { const f = film[k]; f.on = 0; f.n++; f.v.pause(); f.v.remove(); URL.revokeObjectURL(f.u); delete film[k]; }
  const c = navigator.connection, leger = calme.matches || c?.saveData || /2g/.test(c?.effectiveType || ''); promis.clear(); att = clin = cours = 0; if (!leger) CLIPS.forEach(k => promis.add(k));
  let rang = Promise.resolve(); const still = async k => { if (premiere && im.sc[k]) return; try { const i = await obstine(p + k + '.webp'); await (rang = rang.then(() => pause(40))); if (moi !== serie) return; const neuve = !im.sc[k]; im.sc[k] = i; if (!film[k]?.on && att !== k) neuve || sale[k] ? montrer(k) : S?.scene(k, i); reveil(); } catch (_) {} };      // one at a time on the graphics card
  const mesurer = () => { const l = performance.getEntriesByType('resource').filter(e => e.startTime > coursT - 9 && e.encodedBodySize && e.name.includes('/v3/')); if (l.length) debit = l.reduce((s, e) => s + e.encodedBodySize, 0) / 1.024 / Math.max(20, Math.max(...l.map(e => e.responseEnd)) - Math.min(...l.map(e => e.responseStart))); };
  const passer = async (n, quoi) => { cours = n; coursT = performance.now(); devant = Math.max(0, devant - KO[n] - 65); await Promise.all(quoi()); if (moi !== serie) return; mesurer(); cours = 0; };
  mesurer(); const lent = leger || (debit && debit < 130); devant = (premiere ? 221 : 0) + (lent ? 160 : 0); await still(N || 1); if (lent) await passer(9, () => CLIPS.map(still)); if (premiere) await passer(8, () => [1, 5, 2, 4, 3].map(async n => { try { const [x, y] = await Promise.all(['a', 'b'].map(c => obstine(`t${n}${c}.webp`))); im.l[`t${n}b`] = y; im.l[`t${n}a`] = x; if (S) { S.lampe(`t${n}b`, y); S.lampe(`t${n}a`, x); } reveil(); } catch (_) {} }));
  if (leger) return;
  const morceau = async k => { const stop = new AbortController(), fin = setTimeout(() => stop.abort(), Math.max(12e3, 4e3 * KO[k] / (debit || 60))); cours = k; coursT = performance.now(); try {       // a server that no longer answers does not keep the other pieces waiting
    const r = await fetch(`v3/${p}${k}.mp4`, { signal: stop.signal }), b = r.ok && await r.blob(); if (moi !== serie || !b) return; mesurer();
    const v = document.createElement('video'), u = URL.createObjectURL(b.type.startsWith('video') ? b : new Blob([b], { type: 'video/mp4' })); v.muted = v.defaultMuted = v.playsInline = true; ['muted', 'playsinline', 'aria-hidden', 'disableremoteplayback'].forEach(n => v.setAttribute(n, n === 'aria-hidden' ? 'true' : '')); v.tabIndex = -1; v.className = 'plan'; v.preload = 'auto'; v.src = u; scn.append(v); v.load();
    await Promise.race([new Promise(r => v.addEventListener('loadeddata', r, { once: true })), pause(1200)]); if (moi !== serie) { v.remove(); URL.revokeObjectURL(u); return; } film[k] = { v, u, n: 0, rv: !!v.requestVideoFrameCallback }; vain = false;
  } catch (_) {} finally { clearTimeout(fin); if (moi === serie) promis.delete(k); } };
  const voix = async k => { if (!piste[k]) try { const s = await fetch(`v3/${k}.m4a`); if (s.ok) { piste[k] = { brut: await s.arrayBuffer() }; decoder(k); } } catch (_) {} }, tard = [];
  for (const reste = [...CLIPS]; reste.length;) { const k = reste.splice(Math.max(0, reste.findIndex(k => k >= (att || N + 1))), 1)[0]; await Promise.all([still(k), morceau(k)]); if (moi !== serie) return; if (N > k || (att && att !== k)) tard.push(k); else await voix(k); cours = 0; }       // the sound of a step already left comes last
  for (const k of tard) await voix(k);
}
/* the picture shown before the 3D: where it holds the film (x, y, width), the lamp's unit and its height, in parts of its own width. Written by design/tools/v3/repos.mjs */
const REPOS = { 'repos': [0, 0.0787, 1, 0.4932, 0.6267], 'repos-long': [-0.06, 0.1899, 1.12, 0.4944, 0.8311], 'repos-court': [0, -0.0414, 1, 0.4113, 0.5455], 'repos-tab': [0, -0.1803, 1, 0.3674, 0.4274], 'repos-tab2': [0, -0.1228, 1, 0.3965, 0.4711], 'repos-43': [0.2426, -0.0984, 0.5149, 0.2767, 0.1729], 'repos-large': [0.3119, -0.0719, 0.3762, 0.2022, 0.1263], 'repos-couche': [0.3172, -0.0997, 0.3656, 0.1706, 0.1053] };
function depuis() { const i = $('.fond img'), c = i && REPOS[i.currentSrc.split('/').pop().split('.')[0]], r = i?.getBoundingClientRect(); if (!c || !i.naturalWidth) return null; const l = r.width; return { film: [r.left + c[0] * l, r.top + c[1] * l, c[2] * l, c[2] * l * 16 / 9], e: c[3] * l, x: r.left + l / 2, y: r.top + c[4] * l }; }
function monter() { S = window.makeScene(vue, im); if (!S) return false; im.sc.forEach((i, k) => S.scene(k, i)); sale.fill(0); att = clin = 0; return true; }
async function partir() {
  try {
    const t = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false }); if (!t) return fixe(); t.getExtension('WEBGL_lose_context')?.loseContext();
    const p = FORME(), g = p && innerHeight * (devicePixelRatio || 1) > 1000 ? 'g' : '', L = ['t0a', 't0b', 'xa', 'xb', 'sa', 'sb'], [s0, ...l] = await Promise.all([p + '0.webp', ...L.map(n => (g && n[0] !== 's' ? g + n.replace('t', '') : n) + '.webp')].map(charger)); if (doc.classList.contains('fixe')) return;
    im = { l: {}, sc: [] }; L.forEach((n, i) => { im.l[n] = l[i]; }); if (p === FORME()) im.sc[0] = s0; dpr = plein = Math.min(devicePixelRatio || 1, 2); if (!monter()) return fixe();
  } catch (e) { console.error(e); return fixe(); }
  window.enroute = 2;
  bloc.inert = true; debut = T; taille(); S.depart = depuis(); addEventListener('resize', taille); document.fonts?.ready.then(taille); vue.classList.add('la'); reveil(); setTimeout(() => { if (N === 0 && pid === null && mode === 'libre') montrerGuide(true); }, 1500);
}
/* the graphics card can drop a page that slept in a pocket: it gives the picture back, and everything is where it was */
const guetter = () => { clearTimeout(perdu); if (im && !S && !document.hidden) perdu = setTimeout(() => { if (S) return; window.enroute = 1; fixe(); if (bloc.classList.contains('la')) bloc.scrollIntoView(); }, 4000); };
vue.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!im) return; S = null; pid = null; guetter(); });
vue.addEventListener('webglcontextrestored', () => { clearTimeout(perdu); if (!im || S || doc.classList.contains('fixe')) return; if (monter()) taille(); else { window.enroute = 1; fixe(); } });
document.addEventListener('visibilitychange', () => { avant = 0; if (document.hidden) { if (son) son.c.suspend(); if (muet) muet.pause(); for (const k in film) film[k].v.pause(); } else { if (son && veut && entendu) { son.c.resume(); if (muet) muet.play().catch(() => {}); } for (const k in film) if (film[k].on && !film[k].v.ended) film[k].v.play().catch(() => {}); guetter(); reveil(); } });
window.enroute = 1; partir();
})();
