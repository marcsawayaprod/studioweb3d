// A.CONSTANT, the guide: how to play, shown and not explained. A point of light makes each gesture on the real beach; the sand it digs and the sea it pulls are
// those the visitor will dig and pull. One verb at a time, in huge letters that hang on springs and feel the finger. It never changes the jewel: that is
// left to the visitor. The first touch sends it away, with what it wrote; the rest waits for a calm moment, and what someone has already done is not shown again.

// « Didier », signed with one finger: a few points per stroke, in hundredths of a small letter's height, upwards from the line
const SIGN = [[70, 196, 64, 130, 58, 60, 52, 2], [-4, 164, 18, 196, 66, 210, 128, 190, 166, 140, 166, 72, 126, 14, 72, -3, 22, 6], [204, 52, 218, 78, 230, 102, 226, 54, 228, 12, 246, 2, 264, 22],
  [374, 88, 350, 104, 316, 98, 292, 60, 296, 14, 326, -2, 358, 12, 376, 44, 382, 96, 390, 150, 398, 208, 390, 150, 382, 96, 376, 44, 384, 6, 404, 2, 424, 36, 440, 102, 436, 50, 440, 10, 458, 2, 482, 24, 512, 48, 552, 70, 552, 104, 514, 112, 486, 72, 490, 18, 524, -3, 562, 28, 594, 104, 590, 50, 590, 0, 592, 56, 620, 98, 652, 104, 674, 84],
  [450, 150, 453, 148], [242, 150, 245, 148]];
const TAKES = [.30, .60, .28, 1.65, .05, .05], LIFTS = [0, .13, .14, .13, .17, .13]; // how long each stroke takes, and the way through the air before it
const WORDS = { write: ['Écrivez', 'dans le sable'], pull: ['Tirez', 'la mer sur le sable'], erase: ['Tirez', 'la mer pour effacer'], swipe: ['Glissez', 'vers le bijou suivant'] }, FIRST = 'vers le premier bijou';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function curve(F) { // a smooth line through a few points (Catmull-Rom, centripetal)
  const P = []; for (let i = 0; i < F.length; i += 2) P.push([F[i] / 100, -F[i + 1] / 100]); if (P.length < 3) return P;
  const ends = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]], Q = [ends(P[0], P[1]), ...P, ends(P[P.length - 1], P[P.length - 2])], out = [], mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  for (let i = 1; i < Q.length - 2; i++) {
    const [a, b, c, d] = Q.slice(i - 1, i + 3), s = Math.sqrt(dist(a, b)), t = s + Math.sqrt(dist(b, c)), u = t + Math.sqrt(dist(c, d));
    for (let n = 0; n < 12; n++) { const x = s + (t - s) * n / 12, A = mix(a, b, x / s), B = mix(b, c, (x - s) / (t - s)), C = mix(c, d, (x - t) / (u - t)); out.push(mix(mix(A, B, x / t), mix(B, C, (x - s) / (u - s)), (x - s) / (t - s))); }
  }
  return [...out, P[P.length - 1]];
}
function stroke(F, secs) { // gone through as a hand does: slower where the line turns (the two-thirds law), from rest to rest
  const C = curve(F), t = [0]; for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i], c = C[i + 1] || b, d = dist(a, b) || 1e-6, turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) || 1e-9)); t.push(t[i - 1] + d * Math.cbrt(.6 + turn / d)); }
  const end = t[t.length - 1]; return { secs, first: C[0], last: C[C.length - 1], at(x) { x = clamp(x / secs, 0, 1); x = (.82 * x + .18 * smooth(x)) * end; let i = 1; while (i < t.length - 1 && t[i] < x) i++; const f = clamp((x - t[i - 1]) / (t[i] - t[i - 1] || 1), 0, 1); return [C[i - 1][0] + (C[i][0] - C[i - 1][0]) * f, C[i - 1][1] + (C[i][1] - C[i - 1][1]) * f]; } };
}

export function makeGuide(app) {
  const $ = (id) => document.getElementById(id), box = $('guide'), verb = $('verb'), what = $('what'), tip = $('tip'), ring = $('ring'), tail = $('tail'), signed = SIGN.map((F, i) => stroke(F, TAKES[i]));
  let act = null, t = 0, gone = 0, letters = [], em = 80, score = null, todo = ['write', 'pull', 'swipe'], again = 3, force = false, asked = false, laps = 4, rested = 99, sweeping = false; // rested: the seconds since the last act
  const finger = { x: 0, y: 0, down: false, seen: 0, want: 0, vx: 0, vy: 0, ring: 9, size: 1 }, done = new Set();

  // what the finger does in each act: from the seconds since it began, where it is (in the window), whether it presses, whether it is seen
  const acts = {
    write({ zone: z, desk }) {
      const U = desk ? Math.min(z.w * 1.06 / 7.1, z.h * .5 / 2.3) : Math.min(z.w / 7.1, z.h * .88 / 2.3), X = desk ? z.l + .1 * U : z.l + (z.w - 6.72 * U) / 2, Y = z.t + (desk ? 2.45 * U : (z.h - 2.14 * U) * .45 + 2.1 * U), on = ([x, y]) => [X + x * U, Y + y * U];
      let s = .55; const S = signed.map((p, i) => { const a = s + LIFTS[i], b = a + p.secs; s = b; return { a, b, p }; });
      return { end: s + .55, size: .6, spread: s * .5, at(t) { for (let i = 0; i < S.length; i++) { const { a, b, p } = S[i]; if (t < a) { const q = i ? S[i - 1] : null, from = q ? q.p.last : [p.first[0] + .5, p.first[1] - .5], f = smooth((t - (q ? q.b : .25)) / (a - (q ? q.b : .25))); return [...on([from[0] + (p.first[0] - from[0]) * f, from[1] + (p.first[1] - from[1]) * f]), false, t > .25]; } if (t <= b) return [...on(p.at(t - a)), true, true]; } return [...on(S[S.length - 1].p.last), false, t < s + .12]; } };
    },
    pull({ sight, foot }) { const A = sight([.52, .455]), B = sight([.50, .99]); A[1] = Math.max(A[1], foot); return { end: 3.7, size: 1, wash: 1.75, at(t) { const f = smooth((t - .75) / .95); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, t > .6 && t < 1.72, t > .35 && t < 1.78]; } }; },
    erase({ sight, foot }) { const A = sight([.52, .40]), B = sight([.51, .68]), C = sight([.50, .99]), LAP = 2.9; if (foot > A[1]) { A[1] = foot; B[1] = Math.max(B[1], foot + 84); } return { end: 4 * LAP + 1.6, size: 1, wash: 3 * LAP + 1.75, at(t) { const n = Math.min(3, Math.floor(t / LAP)), s = t - n * LAP, to = n > 2 ? C : B, f = smooth((s - .75) / .95); return [A[0] + (to[0] - A[0]) * f, A[1] + (to[1] - A[1]) * f, s > .6 && s < 1.72, s > .35 && s < 1.78]; } }; },
    swipe({ sight, vw, desk, laps }) { const [, y] = sight([.5, .87]), x = desk ? sight([.5, .84])[0] : vw / 2, w = desk ? Math.min(230, vw * .15) : Math.min(vw * .29, sight([.75, .87])[0] - vw / 2), LAP = 2.8; return { end: laps * LAP + .2, size: 1, sweep: true, at(t) { const s = t % LAP - .45, f = smooth((s - .30) / .62); return [x + w - 2 * w * f, y - Math.sin(Math.PI * f) * 12, s > .22 && s < .98, s > 0 && s < 1.06]; } }; },
  };

  function begin(name) {
    const L = app.look(), [big, small] = WORDS[name]; act = name; t = 0; if (name === 'write') app.clear(true); sweeping = false; verb.textContent = ''; what.textContent = name === 'swipe' && !L.k ? FIRST : small;
    const foot = L.desk ? 0 : box.offsetTop + what.offsetTop + what.offsetHeight + 34; // upright, the words are over the sea: the light begins under them
    score = acts[name]({ ...L, sight: app.sight, foot, laps }); finger.size = score.size; [finger.x, finger.y] = score.at(.4); em = parseFloat(getComputedStyle(verb).fontSize);
    const from = { write: [0, .34], pull: [0, -.42], erase: [0, -.42], swipe: [1.5, 0] }[name]; // from just under their logo, never over it
    letters = [...big].map((c, i, all) => { const el = document.createElement('b'); el.textContent = c; verb.append(el); return { el, x: from[0] * em, y: from[1] * em, vx: 0, vy: 0, o: 0, born: name === 'write' ? .45 + score.spread * i / (all.length - 1) : .10 + i * .045 }; });
    box.className = 'guide on ' + name; box.style.setProperty('--late', (name === 'write' ? 1.3 : .55) + 's'); void box.offsetWidth; box.classList.add('say');
  }
  function leave() { // the verb goes the way of its gesture
    if (!act) return; if (finger.down) lift(); if (act === 'write' && t < .72) app.clear(false); if (sweeping) { sweeping = false; app.let_go(); } gone = .34; rested = 0; for (const l of letters) l.out = act; box.classList.remove('say'); act = null; finger.want = 0;
  }
  const lift = () => { finger.down = false; app.touch(null); };

  function draw(dt) { // the letters on their springs, the point of light, its tail and its ring
    const n = letters.length, X = finger.down ? finger.x - finger.x0 : 0, Y = finger.down ? finger.y - finger.y0 : 0;
    letters.forEach((l, i) => {
      if (!l.out && t < l.born) return; let tx = 0, ty = 0, K = 170, C = 12.5; const mid = (i - (n - 1) / 2) / (n * .34);
      if (l.out) { [tx, ty] = { write: [0, .3], pull: [0, .7], erase: [0, .7], swipe: [-1.3, 0] }[l.out].map((v) => v * em); K = 90; l.o = Math.max(0, l.o - dt / .24); }
      else { l.o = Math.min(1, l.o + dt / .22); if (act === 'pull' || act === 'erase') ty = clamp(Y * .24, 0, em * .62) * Math.exp(-mid * mid); else if (act === 'swipe') { tx = clamp(X * .16, -em * .55, em * .55) * (.45 + .75 * i / (n - 1)); K = 110 + 22 * i; } }
      for (let s = 0; s < 2; s++) { l.vx += (K * (tx - l.x) - C * l.vx) * dt / 2; l.vy += (K * (ty - l.y) - C * l.vy) * dt / 2; l.x += l.vx * dt / 2; l.y += l.vy * dt / 2; }
    });
    const heart = letters[n >> 1], falls = heart && /pull|erase/.test(heart.out || act); what.style.translate = `0 ${falls ? clamp(heart.y, 0, em).toFixed(1) : 0}px`;   // the small line hangs from the verb
    letters.forEach((l, i) => { const a = letters[Math.max(0, i - 1)], b = letters[Math.min(n - 1, i + 1)], lean = clamp((b.y - a.y) / (em * 1.05), -1, 1) * 30 - clamp(l.vx / em, -8, 8) * 1.1; l.el.style.opacity = l.o.toFixed(3); l.el.style.transform = `translate3d(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px,0) rotate(${(l.o && t >= l.born + .2 || l.out ? lean : 0).toFixed(1)}deg)`; });
    const f = finger; f.seen += (f.want - f.seen) * (1 - Math.exp(-dt * 16)); f.ring += dt; const k = f.size * (f.down ? .86 : 1.14), v = Math.hypot(f.vx, f.vy), long = act === 'write' || !f.down ? 0 : clamp(v * .22, 0, 190);
    f.k = f.k ? f.k + (k - f.k) * (1 - Math.exp(-dt * 20)) : k; f.long = (f.long || 0) + (long - (f.long || 0)) * (1 - Math.exp(-dt * (long > (f.long || 0) ? 16 : 7)));
    tip.style.opacity = (f.seen * (act === 'write' ? .9 : 1)).toFixed(3); tip.style.transform = `translate3d(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px,0) scale(${f.k.toFixed(3)})`;
    const r = clamp(f.ring / .55, 0, 1); ring.style.opacity = ((1 - r) * .8).toFixed(3); ring.style.transform = `scale(${(1 + 1.5 * (1 - (1 - r) ** 3)).toFixed(3)})`;
    if (v > 30) f.turn = Math.atan2(f.vy, f.vx); tail.style.opacity = clamp(f.long / 70, 0, 1).toFixed(3); tail.style.transform = `translate3d(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px,0) rotate(${(f.turn || 0).toFixed(3)}rad) translateX(-21px) scaleX(${(f.long / 190).toFixed(3)})`;
  }

  return {
    get on() { return !!act || gone > 0; },
    did(name) { done.add(name); todo = name === 'swipe' ? [] : todo.filter((x) => x !== name); }, // it is known by now
    ask() { if (done.has('swipe')) return; todo = ['swipe', ...todo.filter((x) => x !== 'swipe')]; force = asked = true; laps = 2; }, // someone touches the piece and waits: that lesson first, at once, and it is short
    replay() { if (act) leave(); todo = ['write', 'pull', 'swipe']; again = 0; laps = 3; force = true; asked = false; },
    stop() { force = asked = false; if (act) leave(); }, // between two gestures as well
    step(dt, { calm, rest, busy, written }) { // calm: the seconds since the last touch. busy: a finger, a sheet or a swipe has the page
      rested += dt; if (gone > 0) { gone -= dt; if (gone <= 0 && !act) { box.classList.remove('on'); letters = []; verb.textContent = ''; } draw(dt); if (gone > 0) return; }
      if (!act) {
        const { k } = app.look(); if (busy || (!rest && !force)) return;
        if (written && !force) { if (calm > 3.5) { todo = todo.filter((x) => x === 'swipe'); begin('erase'); } return; }   // what a visitor has written stays until they pull the sea, or for a good while
        if (!todo.length && k === 0 && again > 0 && !done.has('swipe') && Math.min(calm, rested) > 9) { again--; laps = 2; todo = ['swipe']; }
        if (todo.length && (force || (k === 0 && Math.min(calm, rested) > (todo.length === 3 ? 2.6 : 3.2)))) begin(todo.shift()); return;
      }
      t += dt; const f = finger, [x, y, down, seen] = score.at(t); if (dt > 0) { const g = 1 - Math.exp(-dt * 22); f.vx += ((x - f.x) / dt - f.vx) * g; f.vy += ((y - f.y) / dt - f.vy) * g; } if (f.want === 0 && seen) f.vx = f.vy = 0;
      f.x = x; f.y = y; f.want = seen ? 1 : 0; const was = f.down;
      if (down && !was) { f.down = true; f.x0 = x; f.y0 = y; if (act !== 'write') f.ring = 0; }
      if (score.sweep) { if (down) { sweeping = true; app.follow(x - f.x0); } else if (sweeping) { sweeping = false; app.let_go(); } f.down = down; }   // it only passes over the piece: the words, the thread and the sea answer, and nothing changes
      else if (down) { if (act === 'write' && was) for (let i = 1, n = Math.ceil(dt * 75); i < n; i++) { const p = score.at(t - dt + dt * i / n); if (p[2]) app.touch(p, false); } app.touch([x, y], act !== 'write'); } else if (was) lift();   // a slow phone draws fewer pictures, not a coarser hand
      if (score.wash && t > score.wash) { score.wash = 0; app.wash(); }
      draw(dt); if (t > score.end) { leave(); force = todo.length > 0 && !asked; asked = false; }
    },
  };
}
