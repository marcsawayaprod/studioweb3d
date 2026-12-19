'use strict';
/* « Pincez », for Nushi Sushi: the hand, the weight, the words, the sound. scene.js draws. Centimetres and seconds, in the plane of the picture; (0, 0) is where the piece rests. */
const $ = (i) => document.getElementById(i), racine = document.documentElement, toile = $('scene'), mot = $('mot'), bas = $('bas'), commander = $('commander'), appeler = $('appeler'), boutonSon = $('son'), gravite = $('gravite'), voix = $('voix'), lieu = $('piece');
const large = matchMedia('(min-aspect-ratio: 17/25)'), calme = matchMedia('(prefers-reduced-motion: reduce)');
const borne = (v, a, b) => Math.min(b, Math.max(a, v)), mele = (a, b, t) => a + (b - a) * t, lisse = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, sortie = (t) => 1 - (1 - t) ** 3, attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const DEG = Math.PI / 180, TAN15 = Math.tan(15 * DEG), COS15 = Math.cos(15 * DEG);

// their menu, and the line under each photograph on which it lands
const CARTE = {
  saumon: { nom: 'Saumon', em: 3.25, plat: 'Sushi 1, saumon', prix: '4\u202f000\u00a0', voix: 'Un sushi au saumon sur une ardoise noire, des baguettes laquées au-dessus.', pied: 1.42, cime: 1.75, contour: [[-2.45, -1.42], [3.4, -1.42], [-3.3, -1.13], [-3.79, -.45], [3.71, -.87], [3, .6], [-.4, 1.7], [-2.2, 1.1]] },
  thon: { nom: 'Thon', em: 1.89, plat: 'Sushi 3, thon', prix: '3\u202f000\u00a0', voix: 'Un sushi au thon sur une ardoise noire, des baguettes laquées au-dessus.', pied: 1.42, cime: 1.6, contour: [[-3.5, -1.42], [2.1, -1.42], [-3.8, -1.28], [3.7, -.55], [2.9, .77], [.3, 1.57], [-1.8, .8]] },
  merou: { nom: 'Mérou', em: 2.73, plat: 'Sushi 12, mérou', prix: '3\u202f500\u00a0', voix: 'Un sushi au mérou sur une ardoise noire, des baguettes laquées au-dessus.', pied: 2.24, cime: 2.45, contour: [[-2.7, -2.24], [1.8, -2.24], [-3.5, -2], [3.6, -1.25], [2.6, 1], [-.6, 2.39], [-1.6, 2]] }
}, ORDRE = ['saumon', 'thon', 'merou'];
const DIT = { pincez: 'Appuyez sur le sushi\u202f: les baguettes le prennent.', goutez: 'Amenez le sushi vers le bas de l’écran pour le goûter.', glissez: 'Glissez sur le côté pour le sushi suivant.', vide: 'L’ardoise est vide, il reste quelques grains de riz.' };

// the weight: what to tune under a thumb
const POIDS = {
  main: 3, amorti: .8, brusque: 2600,       // the tips follow the finger: cycles a second, damping, the hardest pull (cm/s²)
  g: 300, bras: 3.6, inertie: 5.44,         // gravity; from the tips down to the weight; a body 7.5 by 3 cm
  elan: 1, frein: 1.5, colle: 1.8, pente: .73, // how much a pull throws it; friction in the tips, viscous then dry; how far off centre tilts it
  bute: 35 * DEG, secousse: 300, patience: .15, fuite: 6, // past this angle it slips; so does it when shaken this hard, this long; how fast (cm/s)
  leve: .8, dessus: 2.9,                    // a press alone lifts it; then the tips hang this far above a finger
  ferme: .12, berce: .35, frotte: .55       // closing time; what is left of the turn when it rocks from one foot to the other; friction on the slate
};

const P = { n: 'saumon', la: false, tenu: false, pose: false, assis: false, x: 0, y: 0, d: 0, a: 0, vx: 0, vy: 0, w: 0, gx: .4, gy: -.1, lacet: 0, vl: 0 }; // the piece
const T = { la: false, x: 4, y: 16, d: 0, vx: 0, vy: 0, ax: 0, ay: 0, ouvre: 1, lx: 0, ly: 0 };                                              // the tips of the chopsticks
let mode = 'attente', chemin = null, doigt = null, clavier = null, heure = 0, dernierGeste = 0, image = 0, sale = true, penche = null, secoue = 0, effort = 0, appui = -1, seul = 1, premier = true, touche1 = false, avale = 0, leveDepuis = 0, jamaisPris = true, W = 1, H = 1, bords = { g: -5, d: 5, h: 13, b: -8 };

// ---------------- the weight ----------------
const tip = () => Scene.avance(P.n, T.x, T.y, T.d);
function tenir() { const [x, y, d] = tip(), c = Math.cos(P.a), s = Math.sin(P.a); P.x = x - c * P.gx + s * P.gy; P.y = y - s * P.gx - c * P.gy; P.d = d; }
function avant(y) { const z = Scene.PIECES[P.n].repos[2], Z = z + y * COS15; return Z >= z + .25 ? 0 : Math.min(15.2, 40.5 * (1 - (12.082 - z) / (12.332 - Z))); } // below its place the slate is in the way: it comes towards the viewer
function balancer(dt) {
  const bx = (P.gx - .4) * POIDS.pente, h = POIDS.bras, I = POIDS.inertie + h * h + bx * bx, ax = borne(T.ax, -1900, 1900) * POIDS.elan, ay = borne(T.ay, -900, 900) * POIDS.elan, phi = penche ? penche.a : 0, a = P.a - phi;
  let f = (-(POIDS.g + ay) * (h * Math.sin(a) - bx * Math.cos(a)) - ax * (h * Math.cos(P.a) + bx * Math.sin(P.a))) / I - P.w * POIDS.frein;
  const trop = Math.abs(P.a) - POIDS.bute * .72; if (trop > 0) f -= Math.sign(P.a) * trop * 420 + P.w * 9;                                     // the tips hold harder as it turns further
  P.w += f * dt; const sec = POIDS.colle * dt; P.w = Math.abs(P.w) < sec ? 0 : P.w - Math.sign(P.w) * sec; P.a += P.w * dt;                    // dry friction: it stays, it does not float
  // shaken, or turned too far: it creeps through the tips, then goes
  effort = mele(effort, Math.hypot(T.ax, T.ay), 1 - Math.exp(-dt / .1)); secoue = effort > POIDS.secousse || Math.abs(P.a - phi) > POIDS.bute ? secoue + dt : Math.max(0, secoue - dt * 2.5);
  if (secoue > POIDS.patience && mode === 'doigt') { P.gy += POIDS.fuite * dt; if (P.gy > CARTE[P.n].cime * .62) lacher(); }
}
function tomber(dt) {
  if (P.assis) { // almost still: it only finishes lying down
    P.a *= Math.exp(-22 * dt); P.vx *= Math.exp(-30 * dt); P.x += P.vx * dt; P.y = mele(P.y, -P.d * TAN15, .2); if (Math.abs(P.a) < 6e-4 && Math.abs(P.vx) < .05) { P.a = P.w = P.vx = P.vy = 0; P.y = -P.d * TAN15; P.pose = true; P.assis = false; } return;
  }
  P.vy -= POIDS.g * dt; P.x += P.vx * dt; P.y += P.vy * dt; P.a += P.w * dt;
  const { contour, pied } = CARTE[P.n], sol = -P.d * TAN15, c = Math.cos(P.a), s = Math.sin(P.a), I = POIDS.inertie; let choc = 0, fond = 0, passe = false;
  for (let k = 0; k < 5 && !passe; k++) for (let i = 0; i < contour.length; i++) {
    const [px, py] = contour[i];
    const rx = px * c - py * s, ry = px * s + py * c, h = P.y + ry + pied - sol; if (h > 0) continue; fond = Math.min(fond, h);
    const v = P.vy + P.w * rx; if (v >= 0) continue; choc = Math.max(choc, -v);
    if (appui < 0 && Math.abs(P.a) < .03 && Math.abs(P.w) < 1) { P.vy = P.w = 0; passe = true; appui = 0; break; } // flat: a dull stop, nothing more
    if (i < 2 && appui === 1 - i && Math.abs(P.w) > 1 && Math.abs(P.a) < .07) { P.w *= POIDS.berce; P.vy = -P.w * rx; P.vx *= .5; appui = i; passe = true; break; } if (i < 2) appui = i; // it rocks: the other foot takes the weight
    const j = -v / (1 + rx * rx / I); P.vy += j; P.w += rx * j / I;
    const vt = P.vx - P.w * ry, jt = borne(-vt / (1 + ry * ry / I), -POIDS.frotte * j, POIDS.frotte * j); P.vx += jt; P.w -= ry * jt / I;
  }
  P.y -= fond * .5; if (choc > 7) atterrit(choc, Math.abs(P.a) > .05);
  if (fond < 0) { P.w *= Math.exp(-1.5 * dt); if (Math.abs(P.a) < .02 && Math.abs(P.w) < .7 && Math.abs(P.vy) < 4) P.assis = true; }
  const l = bords.d - 2.7; if (Math.abs(P.x) > l) { P.x = mele(P.x, Math.sign(P.x) * l, 1 - Math.exp(-dt / .07)); P.vx *= .97; } // it never lands where it could not be seen
}
function lacher() {
  if (!P.tenu) return; P.tenu = P.pose = P.assis = false; P.vx = borne(T.vx * .35, -11, 11); P.vy = Math.min(T.vy * .5, 8); P.w *= .6; secoue = 0; appui = -1; mode = 'repos'; doigt = null; clavier = null; racine.classList.remove('pris'); liberer();
}
function viser() { // where the tips want to be
  if (doigt) {
    const [x, y] = Scene.plan(P.n, doigt.x, doigt.y); doigt.loin = Math.max(doigt.loin, Math.hypot(x - doigt.x0, y - doigt.y0)); const m = lisse(.15, 3, doigt.loin), hy = doigt.souris ? doigt.oy : mele(1.5, POIDS.dessus, lisse(-5, .5, y)), hx = doigt.souris ? doigt.ox : 0;
    return [borne(x + mele(doigt.ox, hx, m), bords.g + .9, bords.d - .9), borne(y + mele(doigt.oy, hy, m), bords.b, bords.h - 1)];
  }
  if (clavier) return [clavier.x, clavier.y];
  const [x, y] = Scene.recule(P.n, P.x, P.y, P.d), v = seul * .045; return [x + 1.5 + v * Math.sin(heure * 1.35), y + 1.45 + v * Math.sin(heure * 1.9 + 1)];
}
function pas(dt) {
  heure += dt;
  if (chemin) {
    const c = chemin; c.t = Math.min(c.dur, c.t + dt); const q = c.f(c.t / c.dur, c.t); if (q) { const vx = (q[0] - T.x) / dt, vy = (q[1] - T.y) / dt; T.ax = mele(T.ax, (vx - T.vx) / dt, .25); T.ay = mele(T.ay, (vy - T.vy) / dt, .25); T.vx = vx; T.vy = vy; T.x = q[0]; T.y = q[1]; T.d = q[2] ?? T.d; }
    if (c.t >= c.dur && !c.fini) { c.fini = true; c.ok(); }
  } else if (T.la) {
    const libre = !P.tenu, [x, y] = viser(), w = 2 * Math.PI * (libre ? 1.7 : POIDS.main), z = libre ? 1 : POIDS.amorti, l = libre ? 900 : POIDS.brusque;
    T.ax = borne(w * w * (x - T.x) - 2 * z * w * T.vx, -l, l); T.ay = borne(w * w * (y - T.y) - 2 * z * w * T.vy, -l, l); T.vx += T.ax * dt; T.vy += T.ay * dt; T.x += T.vx * dt; T.y += T.vy * dt;
    const d = P.tenu ? avant(T.y + .1) : P.d; T.d = mele(T.d, d, 1 - Math.exp(-dt / (d > T.d ? .05 : .16))); T.ouvre = libre ? mele(T.ouvre, 1, 1 - Math.exp(-dt / .09)) : 0;
  }
  T.lx = mele(T.lx, borne(-T.vx * .035, -1.6, 1.6), 1 - Math.exp(-dt / .07)); T.ly = mele(T.ly, borne(-T.vy * .02, -1, 1), 1 - Math.exp(-dt / .07));           // the hand, far behind, is later still
  if (P.tenu) { balancer(dt); tenir(); } else if (P.la && !P.pose) tomber(dt);
  const l = P.tenu ? borne(-T.vx * .006 + (penche ? penche.x * .16 : 0), -8 * DEG, 8 * DEG) : 0; P.vl += (90 * (l - P.lacet) - 7.5 * P.vl) * dt; P.lacet = borne(P.lacet + P.vl * dt, -8 * DEG, 8 * DEG);
}

// ---------------- one loop, only while something moves ----------------
function dessine() {
  const c = Math.cos(P.a), s = Math.sin(P.a), k = CARTE[P.n]; let h = 9; for (const [x, y] of k.contour) h = Math.min(h, P.y + x * s + y * c + k.pied + P.d * TAN15);
  const [x, y, d] = tip(); Scene.dessiner({ piece: P.n, la: P.la, x: P.x, y: P.y, d: P.d, tour: P.a, lacet: P.lacet, pince: c * P.gx - s * P.gy, bas: Math.max(0, h) }, T.la ? { x, y, d, ouvre: T.ouvre, vide: !P.la, px: P.tenu || chemin ? P.gx - .4 : 0, main: [T.lx, T.ly] } : null);
}
let avantT = 0, reste = 0, parite = 0;
let finesse = 2, lent = 0;
function tour(t) {
  image = 0; const ecoule = avantT ? (t - avantT) / 1000 : 1 / 60, dt = Math.min(.05, ecoule); avantT = t; lent = ecoule > .023 && ecoule < .25 ? lent + 1 : Math.max(0, lent - .5); if (lent > 30 && finesse > 1.5) { finesse = 1.5; cadrer(); } // a phone that cannot keep up gets fewer pixels, not fewer frames
  reste += dt; while (reste >= 1 / 240) { pas(1 / 240); reste -= 1 / 240; }
  if (P.tenu && mode === 'doigt') { if (doigt && doigt.parti && heure - leveDepuis > .24) lacher(); else if (mode === 'doigt' && doigt && (doigt.y > Math.min(Scene.bord(), H * .9))) manger(); else if (clavier && clavier.y < Math.max(-4.8, bords.b + 1)) manger(); }
  if (mode === 'bouche') bouche(dt);
  const repos = !chemin && !P.tenu && (P.pose || !P.la) && Math.hypot(T.vx, T.vy) < .6 && T.ouvre > .995; if (repos && heure - dernierGeste > 22 && !premier) seul = Math.max(0, seul - dt / 2);
  if (!repos || sale || (parite ^= 1)) { dessine(); sale = false; }                                                                             // at rest, only the life of the hand: one frame in two
  if (!repos || (seul > 0 && T.la)) suite(); else avantT = 0;
}
function suite() { if (!image && mode !== 'fixe' && !document.hidden) image = requestAnimationFrame(tour); }
function reveiller() { dernierGeste = heure; seul = 1; sale = true; suite(); }
document.addEventListener('visibilitychange', () => { avantT = 0; suite(); });

// ---------------- the chopsticks on their own: a path, then the next ----------------
function aller(dur, f) { if (chemin && !chemin.fini) chemin.non(0); return new Promise((ok, non) => { chemin = { t: 0, dur, f, ok, non }; suite(); }); }
function liberer() { if (chemin) { const c = chemin; chemin = null; if (!c.fini) c.non(0); } }
const jouer = (f) => f().catch((e) => { if (e !== 0) throw e; });
function serrer(gx, montre) { P.tenu = true; P.pose = P.assis = false; P.gx = gx; P.gy = -.1; T.ouvre = 0; secoue = effort = 0; if (!montre) { clic(1); frisson(12); } } // the guide closes them without a sound
// the tips close on the piece, wherever it is
function pincer(gx) {
  const x0 = T.x, y0 = T.y, d0 = T.d, o = T.ouvre; return aller(POIDS.ferme, (u) => { const [x, y] = Scene.recule(P.n, P.x + gx, P.y - .1, P.d), e = u * u; T.ouvre = o * (1 - e); return [mele(x0, x, e), mele(y0, y, e), mele(d0, P.d, e)]; }).then(() => serrer(gx));
}
async function poser(dur, x0, y0, mots) { // brought in from outside, set down, let go; its word lands on the same beat, and from then on it can be taken
  Object.assign(T, { la: true, x: x0, y: y0, d: 0, vx: 0, vy: 0, ax: 0, ay: 0, ouvre: 0, lx: 0, ly: 0 }); Object.assign(P, { la: true, tenu: true, pose: false, assis: false, a: 0, w: 0, gx: .4, gy: -.1, lacet: 0, vl: 0 }); secoue = 0; tenir();
  await aller(dur, (u) => [mele(x0, .4, 1 - (1 - u) ** 2.6), -.1 + .16 + (y0 - .06) * (1 - lisse(0, 1, u ** .82)), 0]);
  P.tenu = false; P.vx = 0; P.vy = Math.min(0, T.vy * .5); mode = 'repos'; mots(); const x = T.x, y = T.y; await aller(.4, (u) => { T.ouvre = lisse(0, .5, u); const e = u * u * (3 - 2 * u); return [mele(x, 1.9, e), mele(y, 1.35, e), 0]; }); liberer();
}

// ---------------- the words ----------------
let parole = 0;
function dire(contenu, em, classe) { // set down, whole; the one before has left
  const j = ++parole, part = mot.classList.contains('la'); mot.classList.remove('la'); return attendre(part ? 165 : 0).then(() => { if (j !== parole || !contenu) return; mot.className = 'mot ' + (classe || ''); mot.style.setProperty('--em', em); mot.innerHTML = contenu; mot.getBoundingClientRect(); mot.classList.add('la'); });
}
const taire = () => { ++parole; mot.classList.remove('la'); petit.classList.remove('la'); }, annoncer = (t) => { voix.textContent = t; };
const petit = mot.cloneNode(); petit.id = 'mot2'; petit.className = 'mot tiers'; petit.textContent = 'Glissez'; for (const m of [mot, petit]) m.setAttribute('aria-hidden', 'true'); mot.after(petit);
function servir(n) { const c = CARTE[n], p = $('plat'); p.innerHTML = `<span>${c.plat}</span> <span>${c.prix}<span class="cap">FCFA</span>, servis par 2</span>`; toile.setAttribute('aria-label', c.voix); }
const bouge = (e, a, b, ms = 480, o = {}) => e.animate([a, b], { duration: ms, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both', ...o });
function plier(fin) { // « Commander » never leaves: at the end it opens to the left and « Appeler » takes its place
  if (bas.classList.contains('fin') === fin) return; const p = $('plat'), mesure = () => [commander, p].map((e) => e.getBoundingClientRect()), nom = commander.firstElementChild; for (const e of [commander, p, nom, appeler]) e.getAnimations().forEach((a) => a.cancel());
  bas.classList.remove('fin'); const [c0, p0] = mesure(); bas.classList.add('fin'); const [c1, p1] = mesure(), coupe = c1.width - c0.width, petitC = { transform: `translateX(${c0.right - c1.right}px)`, clipPath: `inset(0 0 0 ${coupe}px round 3px)` }, grandC = { transform: 'none', clipPath: 'inset(0 0 0 0 round 3px)' }, bougeP = { transform: `translateY(${p0.top - p1.top}px)` }, nomP = { transform: `translateX(${coupe / 2}px)` }, rien = { transform: 'none' };
  if (fin) { const t = [bouge(p, bougeP, rien, 380), bouge(commander, petitC, grandC, 480, { delay: 130 }), bouge(nom, nomP, rien, 480, { delay: 130 }), bouge(appeler, { opacity: 0 }, { opacity: 1 }, 300, { delay: 300 })]; /* the dish makes room first */ t.forEach((a) => a.finished.then(() => a.cancel(), () => {})); }
  else { bouge(appeler, { opacity: 1 }, { opacity: 0 }, 160); bouge(p, rien, bougeP, 320, { delay: 110 }); bouge(nom, rien, nomP, 320); bouge(commander, grandC, petitC, 320); p.getAnimations()[0].finished.then(() => { bas.classList.remove('fin'); for (const e of [commander, p, nom, appeler]) e.getAnimations().forEach((a) => a.cancel()); }, () => {}); }
}

// ---------------- the guide: the gesture itself, with two fingertips ----------------
const doigts = [0, 1].map(() => { const i = document.createElement('i'); i.className = 'doigt'; i.setAttribute('aria-hidden', 'true'); toile.after(i); return i; });
function bout(i, x, y, o, s = 1) { doigts[i].style.opacity = o.toFixed(3); doigts[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; }
const ranger = () => doigts.forEach((d) => { d.style.opacity = 0; });
let guide = '';
const guider = () => jouer(async () => { // « pincez »: the chopsticks really close, it rises 3 mm, it is put back
  guide = 'pincez'; await attendre(500);
  while (guide === 'pincez') {
    if (mode !== 'repos' || !P.pose || document.hidden) { await attendre(300); continue; }
    const doigtsA = (e, o) => { const [x, y] = Scene.ecran(P.n, P.x, P.y, P.d), u = Scene.cadre.w * (large.matches ? .0404 : .103), r = mele(3.5, 2.15, e) * u; bout(0, x - r * .5, y + r * .86, o, mele(1.08, .92, e)); bout(1, x + r * .5, y - r * .86, o, mele(1.08, .92, e)); };
    const x0 = T.x, y0 = T.y; await aller(.5, (u) => { const e = u < .55 ? 0 : ((u - .55) / .45) ** 2, [x, y] = Scene.recule(P.n, P.x + .4, P.y - .1, P.d); T.ouvre = 1 - e; doigtsA(lisse(.25, 1, u), lisse(0, .3, u)); return [mele(x0, x, e), mele(y0, y, e), P.d]; });
    serrer(.4, true); const x1 = T.x, y1 = T.y, d1 = T.d; await aller(.42, (u) => { doigtsA(1, 1); return [x1, y1 + .3 * lisse(0, 1, u), d1]; }); await aller(.36, (u) => { doigtsA(1, 1); return [x1, y1 + .3 * (1 - lisse(0, 1, u)), d1]; });
    P.tenu = false; P.pose = false; await aller(.36, (u) => { T.ouvre = lisse(0, .5, u); const e = lisse(0, 1, u); doigtsA(1 - e, 1 - lisse(.3, 1, u)); return [mele(x1, x1 + 1.1, e), mele(y1, y1 + 1.55, e), d1]; }); liberer(); ranger(); await attendre(760);
  }
});
async function montrer(nom) { // one fingertip that slides: down to taste, sideways for the next
  while (guide === nom) {
    const t0 = performance.now(), [x0, y0] = nom === 'goutez' ? Scene.ecran(P.n, P.x + 1.6, P.y - CARTE[P.n].pied, P.d) : [W * (large.matches ? .36 : .74), petit.offsetHeight ? petit.getBoundingClientRect().bottom + 22 : H * .42]; if (nom === 'goutez' && mode !== 'doigt' && !P.pose) { await attendre(250); continue; }
    await new Promise((ok) => { const f = (t) => { const u = (t - t0) / 1150; if (u >= 1 || guide !== nom) { ranger(); return ok(); } const e = lisse(.12, .86, u), o = lisse(0, .14, u) * (1 - lisse(.8, 1, u)); if (nom === 'goutez') bout(0, x0, mele(y0, H - 8, e), o, mele(1.06, .96, e)); else bout(0, mele(x0, x0 - W * (large.matches ? .16 : .48), e), y0, o, mele(1.06, .96, e)); requestAnimationFrame(f); }; requestAnimationFrame(f); }); await attendre(1150);
  }
}
function finGuide() { guide = ''; ranger(); }

// ---------------- taken, eaten, the next ----------------
function prendre(gx, par) {
  const cours = P.tenu; if (guide === 'pincez' || guide === 'goutez') finGuide(); taire(); liberer(); mode = 'doigt'; doigt = par.clavier ? null : par; leveDepuis = heure;
  const pris = () => { leveDepuis = heure; const [hx, hy] = [T.x, T.y]; if (par.clavier) { clavier = { x: hx, y: hy + 2.2 }; } else { par.ox = hx - par.x0; par.oy = hy - par.y0 + POIDS.leve; racine.classList.add('pris'); } liberer(); if (jamaisPris) { jamaisPris = false; annoncer(DIT.goutez); attendre(800).then(() => { if (mode === 'doigt' || (mode === 'repos' && P.la)) { guide = 'goutez'; dire('Goûtez', 2.73); montrer('goutez'); } }); } };
  if (cours) pris(); else jouer(() => pincer(gx).then(pris)); reveiller();
}
function manger() { mode = 'bouche'; avale = 0; if (guide) finGuide(); taire(); racine.classList.remove('pris'); clavier = { x: T.x * .75, y: T.y }; bouche.v = Math.max(12, -T.vy); doigt = null; }
function bouche(dt) { avale += dt; bouche.v += 70 * dt; clavier.y -= bouche.v * dt; if (Scene.ecran(P.n, P.x, P.y + CARTE[P.n].cime + .3, P.d)[1] > H + 14 || avale > 1.5) jouer(mange); }
async function mange() {
  P.la = P.tenu = false; mode = 'vide'; clavier = null; grains.classList.add('la'); const x = T.x, y0 = T.y, y = Math.min(y0, bords.b - 3), d = T.d; await aller(.3, (u) => [x, mele(y0, y, lisse(0, 1, u)), d]);
  await aller(.52, (u) => { const e = sortie(u); T.ouvre = mele(.3, 1, lisse(.45, .95, u)); return [mele(x, 1.5, e), mele(y, 2.5, e), mele(d, 0, e)]; }); await aller(.11, (u) => { T.ouvre = 1 - .7 * u * u; return [1.5, 2.5, 0]; }); clic(.55, true);
  let pose = false; const mots = () => { pose = true; dire('<span>Victime</span> <span>de son</span> <span>succès.</span>', 3.07, 'fin'); plier(true); annoncer('Victime de son succès. ' + DIT.vide); toile.setAttribute('aria-label', DIT.vide); };
  await aller(.1, () => [1.5, 2.5, 0]); await aller(.44, (u) => { const e = u ** 1.8; if (!pose && u > .74) mots(); return [mele(1.5, bords.d + 1.2, e), 2.5 + 1.1 * e, 0]; }); if (!pose) mots(); /* they leave to the right first: the words are set down on a clear wall */
  T.la = false; liberer(); sale = true; suite();
  if (premier) { premier = false; await attendre(760); if (mode === 'vide') { guide = 'glissez'; placer(); petit.classList.add('la'); annoncer(DIT.glissez); montrer('glissez'); } }
}
async function suivant(sens) { // the next one comes the way the finger goes
  if (mode !== 'repos' && mode !== 'vide') return; mode = 'service'; premier = false; finGuide(); taire(); reveiller(); let n = ORDRE[(ORDRE.indexOf(P.n) + 1) % 3], pret = Scene.charger(n); pret.catch(() => {}); grains.classList.remove('la'); plier(false);
  if (P.la) { T.la = true; await pincer(.4); const x = T.x, y = T.y, d = T.d, X = sens * (bords.d + 5); await aller(.56, (u) => [mele(x, X, u * u * (2 - u)), mele(y, 2.6, lisse(0, .5, u)), mele(d, 0, u)]); P.la = P.tenu = false; } else liberer();
  T.la = false; try { await pret; } catch (_) { n = P.n; } P.n = n; servir(n); annoncer(CARTE[n].voix); await poser(.98, -sens * (bords.d + 4.6), 3.4, () => dire(CARTE[n].nom, CARTE[n].em)); Scene.charger(ORDRE[(ORDRE.indexOf(n) + 1) % 3], libre).catch(() => {});
}

// ---------------- hands and keys ----------------
const mains = new Map(); let ecart = 0, balaye = null;
const milieu = () => { let x = 0, y = 0; for (const m of mains.values()) { x += m.x; y += m.y; } return { x: x / mains.size, y: y / mains.size }; };
const sansSaut = () => { const m = milieu(); doigt.dx = doigt.x - m.x; doigt.dy = doigt.y - m.y; }; // a finger more or a finger less does not move the piece
const surPiece = (x, y, marge) => { if (!P.la || (mode !== 'repos' && !(P.tenu && (mode === 'arrive' || mode === 'service')))) return null; const [a, b] = Scene.plan(P.n, x, y), [cx, cy] = Scene.recule(P.n, P.x, P.y, P.d), k = CARTE[P.n]; return Math.abs(a - cx) < 3.8 + marge && b - cy < k.cime + marge && cy - b < k.pied + marge * .8 ? { gx: borne(a - cx, -2, 2), x0: a, y0: b } : null; };
toile.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || mode === 'fixe') return; toile.setPointerCapture(e.pointerId); if (e.isPrimary) mains.clear(); /* a lift the phone never told us about */ mains.set(e.pointerId, { x: e.clientX, y: e.clientY }); reveiller(); if (mode === 'attente') return;
  if (mode === 'doigt') { if (doigt) sansSaut(); return; }
  const m = milieu(), souris = e.pointerType === 'mouse', s = surPiece(m.x, m.y, souris ? .3 : touche1 ? .9 : 1.5) || surPiece(e.clientX, e.clientY, souris ? .3 : .9); touche1 = true;
  if (mains.size === 2) { const [a, b] = [...mains.values()]; ecart = Math.hypot(a.x - b.x, a.y - b.y); }
  if (s && mode !== 'service') { balaye = null; prendre(s.gx, { ...s, x: m.x, y: m.y, loin: 0, souris }); } else if (mains.size === 1) { balaye = { x: e.clientX, y: e.clientY }; if (guide === 'pincez') manque(); }
});
toile.addEventListener('pointermove', (e) => {
  const p = mains.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; const m = milieu();
  if (doigt && !doigt.parti) { doigt.x = m.x + (doigt.dx || 0); doigt.y = m.y + (doigt.dy || 0); suite(); return; }
  if (mains.size === 2 && ecart) { const [a, b] = [...mains.values()], r = Math.hypot(a.x - b.x, a.y - b.y), s = r < ecart * .86 && surPiece(m.x, m.y, 1.2); if (s) { ecart = 0; balaye = null; prendre(s.gx, { ...s, x: m.x, y: m.y, loin: 0 }); } return; }
  if (balaye && mains.size === 1) { const dx = e.clientX - balaye.x, dy = e.clientY - balaye.y; if (Math.abs(dx) > 44 && Math.abs(dx) > 1.4 * Math.abs(dy)) { balaye = null; jouer(() => suivant(Math.sign(dx))); } }
});
function leve(e) {
  if (!mains.has(e.pointerId)) return; mains.delete(e.pointerId); ecart = 0;
  if (doigt && !doigt.parti) { if (mains.size) sansSaut(); else doigt.parti = true; }
  if (!mains.size) { balaye = null; setTimeout(() => { if (!mains.size) racine.classList.remove('pris'); }, 350); } suite();
}
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) toile.addEventListener(t, leve);
for (const t of ['gesturestart', 'gesturechange', 'contextmenu', 'dragstart']) lieu.addEventListener(t, (e) => e.preventDefault());
lieu.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
function manque() { finGuide(); taire(); attendre(2400).then(() => { if (jamaisPris && mode === 'repos' && P.n === 'saumon' && !guide) { dire('Pincez', 2.64); guider(); } }); } // touched beside it: the verb leaves, and is set down again if nothing was taken
toile.addEventListener('keydown', (e) => {
  const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!f && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); reveiller();
  if (!f) { if (e.repeat) return; if (mode === 'doigt' && clavier) lacher(); else if (mode === 'repos' && P.la) prendre(.4, { clavier: true, x0: 0, y0: 0, loin: 0 }); return; }
  if (mode === 'doigt' && clavier) { clavier.x = borne(clavier.x + f[0] * 1.1, bords.g + 1, bords.d - 1); clavier.y = Math.min(bords.h - 1.5, clavier.y + f[1] * 1.1); } else if (f[0] && (mode === 'repos' || mode === 'vide')) jouer(() => suivant(f[0]));
});

// ---------------- the sound: made here, all of it above 500 Hz ----------------
let son = null, veut = true, muet = null, entendu = false;
function ouvrirSon() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = new C(), out = c.createGain(), hp = c.createBiquadFilter(), lim = c.createDynamicsCompressor(), b = c.createBuffer(1, c.sampleRate * .25, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  hp.type = 'highpass'; hp.frequency.value = 520; lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = .002; out.connect(hp); hp.connect(lim); lim.connect(c.destination);
  // a lacquered stick 22 cm long, struck: the tones of a free bar (each 2.76, 5.4, 8.9… times the first), gone in a hundredth of a second
  const bois = (k) => { const n = Math.round(c.sampleRate * .09), w = c.createBuffer(1, n, c.sampleRate), e = w.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / c.sampleRate; let v = (Math.random() - .5) * Math.exp(-t / 6e-4); for (const [f, a, r] of [[1003, .5, .013], [1967, .42, .008], [3251, .26, .005], [4857, .13, .0035]]) v += a * Math.sin(2 * Math.PI * f * k * t) * Math.exp(-t / r); e[i] = v; } return w; };
  return { c, out, b, bois: [bois(1), bois(1.07)] };
}
function frappe(quand, modes, dure, force) { // a burst of noise through a few resonances
  if (!son || !veut || son.c.state !== 'running') return; const { c, out, b } = son, t = c.currentTime + quand, s = c.createBufferSource(); s.buffer = b; s.loop = false;
  for (const [f, q, a] of modes) { const r = c.createBiquadFilter(), g = c.createGain(); r.type = 'bandpass'; r.frequency.value = f; r.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * force * Math.sqrt(q), t + .0015); g.gain.exponentialRampToValueAtTime(1e-4, t + dure); s.connect(r); r.connect(g); g.connect(out); } s.start(t, Math.random() * .05, dure + .02);
}
function clic(v, leger) { // the two tips meet: one stick, then the other 12 ms later; with nothing between them, one light tap
  if (!son || !veut || son.c.state !== 'running') return; const { c, out, bois } = son, joue = (i, quand, f) => { const q = c.createBufferSource(), g = c.createGain(); q.buffer = bois[i]; q.playbackRate.value = (leger ? 1.2 : 1) * (.98 + Math.random() * .04); g.gain.value = f; q.connect(g); g.connect(out); q.start(c.currentTime + quand); };
  joue(0, 0, v * .62); if (!leger) joue(1, .012, v * .5);
}
const frisson = (ms) => { if (veut && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive && matchMedia('(pointer: coarse)').matches) navigator.vibrate(ms); }; // an Android phone feels the click and the landing, as long as « son » is on
let dernierChoc = -1;
function atterrit(v, coin) { if (heure - dernierChoc < .07) return; dernierChoc = heure; const f = borne(v / 60, .08, 1); frappe(0, [[640, 1.1, .55], [980, .9, .42], [1500, .8, .14]], .06 + .05 * f, f * 1.9); if (coin) frappe(0, [[3300, 24, .3], [4700, 26, .16]], .022, f * 1.5); frisson(Math.round(4 + 12 * f)); }
function regler(on) {
  veut = on; boutonSon.setAttribute('aria-pressed', on); try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (_) {}       // an iPhone on silent mutes a page that does not say its sound was asked for
  if (on && !navigator.audioSession && !muet && matchMedia('(pointer: coarse)').matches) { const b = new Uint8Array(8044).fill(128), v = new DataView(b.buffer); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([p, x]) => v.setUint32(p, x)); [[4, 8036], [16, 16], [20, 0x10001], [24, 8000], [28, 8000], [32, 0x80001], [40, 8000]].forEach(([p, x]) => v.setUint32(p, x, true)); muet = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); muet.loop = true; } // older ones believe it from a player, even a silent one
  if (muet) on ? muet.play().catch(() => {}) : muet.pause(); if (on && !son) son = ouvrirSon(); if (!son) return; if (on) son.c.resume(); else setTimeout(() => { if (!veut) son.c.suspend(); }, 150); /* off, it gives the speaker back to the visitor's own music */ son.out.gain.setTargetAtTime(on ? 1 : 0, son.c.currentTime, .02);
}
function premierSon(e) { if (mode === 'fixe' || boutonSon.contains(e.target) || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) return; /* a finger counts once it is lifted */ if (!entendu) { entendu = true; if (veut) regler(true); } else if (son && veut && son.c.state !== 'running' && !document.hidden) son.c.resume(); }
for (const t of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(t, premierSon, { passive: true });
boutonSon.addEventListener('click', () => { const on = boutonSon.getAttribute('aria-pressed') !== 'true'; entendu = true; regler(on); if (on && son) son.c.resume().then(() => clic(.6, true)); });
document.addEventListener('visibilitychange', () => { if (!son) return; if (document.hidden) { son.c.suspend(); if (muet) muet.pause(); } else if (veut && entendu) { son.c.resume(); if (muet) muet.play().catch(() => {}); } });

// ---------------- « Gravité »: down is where the phone's down is ----------------
function incline(e) {
  if (e.beta == null) return; const x = Math.cos(e.beta * DEG) * Math.sin(e.gamma * DEG), y = Math.sin(e.beta * DEG), o = (screen.orientation && screen.orientation.angle) || window.orientation || 0, [gx, gy] = o === 90 ? [y, -x] : o === 180 ? [-x, -y] : o === 270 || o === -90 ? [-y, x] : [x, y];
  const l = Math.hypot(gx, gy), a = borne(Math.atan2(gx, Math.max(.15, gy)), -40 * DEG, 40 * DEG) * lisse(.12, .45, l), q = penche ? .12 : 1; penche = { a: mele(penche ? penche.a : a, a, q), x: mele(penche ? penche.x : gx, gx, q) }; if (P.tenu) suite();
}
gravite.addEventListener('click', async () => {
  const on = gravite.getAttribute('aria-pressed') !== 'true', D = window.DeviceOrientationEvent; if (on && D && D.requestPermission) { try { if ((await D.requestPermission()) !== 'granted') return; } catch (_) { return; } }
  gravite.setAttribute('aria-pressed', on); gravite.setAttribute('aria-label', on ? 'Gravité' : 'Gravité. Inclinez le téléphone pour balancer le sushi.'); if (on) addEventListener('deviceorientation', incline); else { removeEventListener('deviceorientation', incline); penche = null; }
});

// ---------------- the frame, the fallback, the start ----------------
const placer = () => { const c = Scene.cadre; petit.style.top = Math.min(c.y + c.h * (large.matches ? .655 : .578), bas.getBoundingClientRect().top - petit.offsetHeight - 6) + 'px'; }; // « glissez », clear of the dish
const grains = new Image(); grains.className = 'grains'; grains.alt = ''; grains.draggable = false; mot.before(grains);
function cadrer() {
  W = lieu.clientWidth; H = lieu.clientHeight; Scene.cadrer(W, H, large.matches, Math.min(finesse, devicePixelRatio || 1)); const [x0, y0, x1, y1] = Scene.grains, c = Scene.cadre; Object.assign(grains.style, { left: c.x + x0 * c.w + 'px', top: c.y + y0 * c.h + 'px', width: (x1 - x0) * c.w + 'px', height: (y1 - y0) * c.h + 'px' });
  const g = Scene.plan(P.n, 0, H * .5), d = Scene.plan(P.n, W, H * .5); bords = { g: g[0], d: d[0], h: Scene.plan(P.n, W / 2, 0)[1], b: Scene.plan(P.n, W / 2, H)[1] }; const u = `assets/grains-${large.matches ? 'paysage' : 'portrait'}.webp`; if (mode !== 'attente' && !grains.src.endsWith(u)) grains.src = u; placer(); lieu.style.setProperty('--doigt', Math.round(c.w * (large.matches ? .0405 : .103) * 1.25) + 'px'); sale = true; suite();
}
function figer() { // no WebGL, a lost picture, or a visitor who wants stillness: the photograph of the moment, and everything that matters still works
  if (mode === 'fixe') return; mode = 'fixe'; parole++; guide = ''; ranger(); liberer(); cancelAnimationFrame(image); image = 0; racine.className = ''; bas.classList.remove('fin'); servir('saumon'); petit.className = 'mot tiers'; petit.style.display = 'none'; grains.classList.remove('la'); mot.className = 'mot'; mot.style.setProperty('--em', 3.25); mot.textContent = CARTE.saumon.nom; mot.removeAttribute('aria-hidden');
  if (!$('repli')) document.querySelector('.fond').insertAdjacentHTML('afterend', `<picture class="repli" id="repli"><source media="(min-aspect-ratio: 17/25)" srcset="assets/repli-paysage.webp" width="1440" height="900"><img src="assets/repli-portrait.webp" width="780" height="1690" alt="${CARTE.saumon.voix}"></picture>`);
}
const libre = async () => { while ((chemin || P.tenu) && mode !== 'service' && mode !== 'vide' && mode !== 'fixe') await attendre(50); };
async function commencer() {
  mode = 'attente'; racine.className = 'js'; petit.style.display = ''; mot.setAttribute('aria-hidden', 'true'); if ($('repli')) $('repli').remove(); mot.className = 'mot'; premier = true; jamaisPris = true; Object.assign(P, { n: 'saumon', la: false, tenu: false, x: 0, y: 0, d: 0, a: 0, w: 0 }); T.la = false; cadrer();
  try { await Scene.ouvrir(toile); } catch (_) { return figer(); } if (mode !== 'attente') return; cadrer(); mode = 'arrive'; jouer(async () => {
    await poser(.9, 1.6, bords.h + 2.4, () => { annoncer(DIT.pincez); dire('Pincez', 2.64); }); guider();
  }); await attendre(900); cadrer(); /* the grains too, even if the piece was caught on its way in */ for (const n of ORDRE) { if (mode === 'fixe') return; await Scene.charger(n, libre).catch(() => {}); }
}
if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window) gravite.hidden = false;
toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); figer(); }); toile.addEventListener('webglcontextrestored', () => { if (!calme.matches) commencer(); });
calme.addEventListener('change', () => (calme.matches ? figer() : commencer())); addEventListener('resize', () => {
  if (mode === 'fixe') return; const tourne = Math.abs(lieu.clientWidth - W) > 1; if (tourne && doigt && P.tenu) lacher(); cadrer();
  if (tourne && doigt) { doigt.parti = true; [doigt.x, doigt.y] = Scene.ecran(P.n, P.x, P.y, P.d); } // turned: where the finger was means nothing any more
});
if (calme.matches) figer(); else commencer();
