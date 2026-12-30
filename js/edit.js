/* WireItUp — working on the bench: selecting, dragging, wiring and moving the view, and the motion that goes with it.
   The circuit itself only ever changes in whole holes. While something is in your hand, or settling into place, only its picture moves. */
'use strict';
const grp = new Set();                              // several selected things. One selected thing is `sel`
let band = null, boxMode = false, space = false;    // the selection box
const isOn = id => sel === id || grp.has(id) || !!band?.hits.has(id), chosen = () => grp.size ? [...grp] : sel ? [sel] : [];
const choose = ids => { ids = [...new Set(ids)]; grp.clear(); sel = ids.length === 1 ? ids[0] : null; if (ids.length > 1) ids.forEach(i => grp.add(i)); if (sel && boards().length > 1 && DEF[part(sel)?.t]?.brain) useBoard(sel) }; // clicking a board also opens its code

/* ---------- Motion ---------- */
const held = new Map(), heldWires = new Map();      // where a part or wire is drawn right now, when that differs from where it is
let settling = null;
const poseOf = (p, o) => { const { x, y, r, s, gx, gy } = { x: p.x, y: p.y, r: 0, s: 1, gx: 0, gy: 0, ...o }; return `translate(${(x * P).toFixed(2)},${(y * P).toFixed(2)})` + (r ? ` rotate(${r.toFixed(2)} ${gx * P} ${gy * P})` : '') + (p.r ? ` rotate(${p.r * 90})` : '') + (s !== 1 ? ` translate(${midOf(p)}) scale(${s.toFixed(3)}) translate(${midOf(p).map(v => -v)})` : '') };
const midOf = p => { const b = DEF[p.t].body; return [(b[0] + b[2]) / 2 * P, (b[1] + b[3]) / 2 * P] };
const pose = (p, o) => { const g = $('g-' + p.id); if (g) { g.setAttribute('transform', poseOf(p, o)); g.style.opacity = o && o.a < 1 ? o.a : '' } if (o) held.set(p.id, o); else held.delete(p.id) };
function setWire(w, q, keep) {
  if (keep) heldWires.set(w.id, q); else heldWires.delete(w.id); const g = $('w-' + w.id); if (!g || !q.length) return; const d = roundPath(q), a = q[0], b = q[q.length - 1]; let n = 0;
  for (const e of g.children) if (e.tagName === 'path') e.setAttribute('d', d); else { const c = n++ < 2 ? a : b; e.setAttribute('cx', c[0]); e.setAttribute('cy', c[1]) }
}
/* Stop any movement and draw everything where it belongs */
function rest() { settling = null; for (const p of S.parts) if (held.has(p.id)) pose(p, null); for (const w of S.wires) if (heldWires.has(w.id)) setWire(w, wirePts(w)); held.clear(); heldWires.clear() }
/* Everything as it is drawn at this moment */
const shot = () => ({ p: new Map(S.parts.map(p => [p.id, { r: 0, ...held.get(p.id), x: held.get(p.id)?.x ?? p.x, y: held.get(p.id)?.y ?? p.y, q: p.r }])), w: new Map(S.wires.map(w => [w.id, heldWires.get(w.id) || wirePts(w)])) });
const evenly = (q, n = 44) => { const L = [0]; for (let i = 1; i < q.length; i++)L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const T = L[L.length - 1] || 1, out = []; let k = 0; for (let i = 0; i <= n; i++) { const t = T * i / n; while (k < q.length - 2 && L[k + 1] < t) k++; const f = (t - L[k]) / (L[k + 1] - L[k] || 1); out.push([q[k][0] + (q[k + 1][0] - q[k][0]) * f, q[k][1] + (q[k + 1][1] - q[k][1]) * f]) } return out };
const samePath = (a, b) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) + Math.abs(p[1] - b[i][1]) < .01);
/* Let everything travel from how it was drawn in `from` to where it belongs now. Short hops land with a small spring, like a leg finding its hole */
function settle(from, ms = 240) {
  rest(); if (calm.matches || page !== 'build') return; const ps = [], ws = [];
  for (const p of S.parts) { const f = from.p.get(p.id); if (!f) { if (from.pop) ps.push({ p, dx: 0, dy: -.5, dr: 0, ds: -.35, fade: 1, spring: 1 }); continue } const dx = f.x - p.x, dy = f.y - p.y, dr = (((f.q - p.r) * 90 + (f.r || 0)) % 360 + 540) % 360 - 180; if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) + Math.abs((f.s || 1) - 1) > .002) ps.push({ p, dx, dy, dr, gx: f.gx, gy: f.gy, ds: (f.s || 1) - 1, spring: Math.hypot(dx, dy) < 2 }) }
  for (const w of S.wires) { const f = from.w.get(w.id), q = wirePts(w); if (f && q.length && f.length > 1 && !samePath(f, q)) ws.push({ w, q, A: evenly(f), B: evenly(q) }) }
  if (!ps.length && !ws.length) return; const me = settling = {}, t0 = performance.now();
  const go = now => {
    if (settling !== me) return; const t = Math.min(1, Math.max(0, now - t0) / ms), out = 1 - (1 - t) ** 3, hop = 1 - Math.exp(-6.5 * t) * Math.cos(8 * t);
    for (const m of ps) { const k = 1 - (m.spring ? hop : out); pose(m.p, t < 1 ? { x: m.p.x + m.dx * k, y: m.p.y + m.dy * k, r: m.dr * (1 - out), gx: m.gx, gy: m.gy, s: 1 + m.ds * k, a: m.fade ? Math.min(1, t * 3) : 1 } : null) }
    for (const m of ws) setWire(m.w, t < 1 ? m.A.map((a, i) => [a[0] + (m.B[i][0] - a[0]) * out, a[1] + (m.B[i][1] - a[1]) * out]) : m.q, t < 1);
    if (t < 1) requestAnimationFrame(go); else settling = null;
  }; go(t0);
}
/* Do something to the circuit, and show it happening */
const smoothly = (fn, ms, pop) => { const f = shot(); f.pop = pop; fn(); settle(f, ms) };
/* Removed parts shrink away instead of vanishing */
function vanish(ids) { if (calm.matches || page !== 'build') return; const x = $('gX'); x.innerHTML = ''; for (const i of ids) { const g = $('g-' + i) || $('w-' + i); if (!g) continue; const c = g.cloneNode(true); c.removeAttribute('id'); c.classList.remove('on', 'up'); x.append(c) } x.getAnimations?.().forEach(a => a.cancel()); x.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in' }).finished.then(() => { x.innerHTML = '' }, () => { }) }

/* ---------- The view ---------- */
let aim = null, drift = null, viewing = 0;          // where the view is heading, and how fast it is coasting
function viewLoop() {
  if (viewing) return; let was = performance.now(); const go = now => {
    const dt = Math.min(.05, (now - was) / 1000); was = now; viewing = 0;
    if (aim) { const k = 1 - Math.exp(-dt * 17); view.x += (aim.x - view.x) * k; view.y += (aim.y - view.y) * k; view.k += (aim.k - view.k) * k; if (Math.abs(aim.x - view.x) + Math.abs(aim.y - view.y) < .3 && Math.abs(aim.k / view.k - 1) < .001) { view = aim; aim = null } }
    else if (drift) { view.x += drift[0] * dt; view.y += drift[1] * dt; const f = Math.exp(-dt * 6); drift = [drift[0] * f, drift[1] * f]; if (Math.hypot(...drift) < 12) drift = null }
    pan(); tip(); if (aim || drift) viewing = requestAnimationFrame(go);
  }; viewing = requestAnimationFrame(go);
}
const viewStop = () => { aim = drift = null; if (viewing) { cancelAnimationFrame(viewing); viewing = 0 } };
function lookAt(v, now) { if (now || calm.matches) { viewStop(); view = v; pan(); tip() } else { drift = null; aim = v; viewLoop() } }
function zoom(f, cx, cy, now) {
  if (page !== 'build') return (page === 'sch' ? Schematic : page === 'pcb' ? Pcb : View3D).zoom(f); const r = cv.getBoundingClientRect(), v = aim || view; cx = (cx ?? r.left + r.width / 2) - r.left; cy = (cy ?? r.top + r.height / 2) - r.top;
  const k = Math.max(.25, Math.min(4, v.k * f)); f = k / v.k; lookAt({ x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f, k }, now);
}
function fit(now) {
  if (page !== 'build') return (page === 'sch' ? Schematic : page === 'pcb' ? Pcb : View3D).fit(); const w = cv.clientWidth, h = cv.clientHeight - (cv.clientHeight > 420 ? 44 : 0); if (!w || h <= 0) return; let [x0, y0, x1, y1] = bounds(); for (const w of S.wires) for (const c of corners(w.cells || [])) { x0 = Math.min(x0, c[0] / 2); x1 = Math.max(x1, c[0] / 2); y0 = Math.min(y0, c[1] / 2); y1 = Math.max(y1, c[1] / 2) } const W = (x1 - x0 + 4) * P, H = (y1 - y0 + 4) * P, k = Math.max(.42, Math.min(1.8, w / W, h / H)), v = { k, x: w / 2 - (x0 + x1) / 2 * P * k, y: h / 2 - (y0 + y1 - .6) / 2 * P * k };
  if (W * k > w + 2) { const b = kind('bb')[0]; if (b) v.x = Math.min(12 - x0 * P * k, w - (b.x + 31.5) * P * k) } lookAt(v, now === true);
}

/* ---------- What is under the pointer ---------- */
const cv = $('cv'), world = (X, Y) => { const r = cv.getBoundingClientRect(); return [(X - r.left - view.x) / view.k / P, (Y - r.top - view.y) / view.k / P] }, at = e => world(e.clientX, e.clientY);
function nearPin(x, y, d, only) { let best = null, m = d; for (const q of pinMap.values()) { if (only && !only(q)) continue; const l = Math.hypot(q.x - x, q.y - y) - (DEF[q.p.t].big ? 0 : .05); if (l < m) { m = l; best = q.key } } return best }
const nearLoose = (x, y, d, but) => { let best = null, m = d; for (const w of S.wires) if (w !== but && isLoose(w)) { const l = Math.hypot(w.e[0] - x, w.e[1] - y); if (l < m) { m = l; best = w } } return best };
const onWire = (w, x, y) => (w.cells || []).some(c => Math.hypot((c % GX) / 2 - x, ((c / GX) | 0) / 2 - y) < .36);
function hit(x, y, touch) {
  const l = nearLoose(x, y, touch ? .9 : .6); if (l && !nearPin(x, y, Math.hypot(l.e[0] - x, l.e[1] - y))) return { plug: l, keep: l.a, loose: true }; const sw = S.wires.find(w => w.id === sel);
  if (sw && sw.cells) { const q = corners(sw.cells), n = q.length - 1; for (const [e, o] of [[q[0], 'b'], [q[n], 'a']]) if (Math.hypot(e[0] / 2 - x, e[1] / 2 - y) < .5) return { plug: sw, keep: sw[o] }; if (onWire(sw, x, y)) return { wire: sw } }
  let k = nearPin(x, y, .42, q => !DEF[q.p.t].big); if (k) return { pin: k }; const rev = [...S.parts].reverse(), p = rev.find(p => !DEF[p.t].big && inBox(bodyOf(p), x, y)); if (p) return { part: p };
  k = nearPin(x, y, touch ? .55 : .4); if (k) return { pin: k }; const w = [...S.wires].reverse().find(w => onWire(w, x, y)); if (w) return { wire: w }; const b = rev.find(p => DEF[p.t].big && inBox(bodyOf(p), x, y)); return b ? { part: b } : {};
}

/* ---------- Wiring ---------- */
/* draw: a = the pin it starts from, re = the wire being changed, fix = the path already laid, q = where the end is now, to or join = what it would connect to */
function preview(x, y) {
  const d = draw, near = nearPin(x, y, .75), n = near && pinMap.get(near), o = d.a[0] === '@' ? null : nearLoose(x, y, n ? Math.min(.75, Math.hypot(n.x - x, n.y - y)) : .75, d.re); d.join = o; d.home = !o && near === d.a; d.to = o || d.home ? null : near; hover = o ? o.b : d.to;
  const [mx, my] = onMat(x, y), q = d.q = o ? { x: o.e[0], y: o.e[1] } : d.to ? n : { x: mx, y: my }, laid = d.fix && cellsOf(d.fix), back = laid ? laid.lastIndexOf(q.y * 2 * GX + q.x * 2) : -1;
  if (back > 0) { d.cells = laid.slice(0, back + 1); return } const s = d.fix ? d.fix[d.fix.length - 1].map(v => v / 2) : [spot(d.a).x, spot(d.a).y], c = route(s[0], s[1], q.x, q.y); d.cells = laid ? [...laid, ...c.slice(1)] : c;
}
/* The end of the wire was put down here. up: by letting go after a drag, not by a click */
function putDown(x, y, up) {
  preview(x, y); const d = draw, { a, re, to, join, q } = d, s = spot(a); if (d.home && up) return;
  const busy = !to && !join && !d.home && (S.wires.some(w => w !== re && onWire(w, q.x, q.y)) || S.parts.some(p => !DEF[p.t].big && inBox(bodyOf(p), q.x, q.y)));
  if (busy) { toast('Click a pin to connect, or an empty spot to leave the wire there.'); marks(); return }
  draw = null; hover = null;
  if (to) addWire(a, to, re, d.fix && d.cells); else if (join) joinWire(d, join); else if (a[0] === '@') toast('One end of a wire has to stay connected.'); else if (!d.home && Math.hypot(q.x - s.x, q.y - s.y) >= 1 && !(re && isLoose(re) && q.x === re.e[0] && q.y === re.e[1])) parkWire(d);
  marks(); inspector(); tip();
}
/* Slide one straight section of a wire sideways, snapping to the lanes between holes */
function nearSeg(w, x, y) { const q = corners(w.cells); let best = 0, m = 1e9; for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]], cx = Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), x * 2)), cy = Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), y * 2)), d = Math.hypot(cx - x * 2, cy - y * 2); if (d < m) { m = d; best = i } } return { q, i: best, flat: q[best][1] === q[best + 1][1] } }
function startSlide(w, x, y, before) {
  let { q, i, flat } = nearSeg(w, x, y); const n = q.length - 1, ax = flat ? 0 : 1, len = Math.abs(q[i][ax] - q[i + 1][ax]); if (!len) return;
  const dir = Math.sign(q[i + 1][ax] - q[i][ax]), stp = (p, k) => { const r = [...p]; r[ax] += k; return r }, A = q[i], B = q[i + 1], stub = len >= 3 ? 1 : 0; if (i + 1 === n) q.splice(n, 1, stp(B, -dir * stub), stp(B, -dir * stub), B); if (i === 0) { q.splice(0, 1, A, stp(A, dir * stub), stp(A, dir * stub)); i = 2 }
  indexPins(); buildOcc(new Set([w])); drag = { slide: w, q, i, flat, ax: flat ? 1 : 0, from: flat ? y * 2 : x * 2, at: q[i][flat ? 1 : 0], before, moved: false, ids: new Set() };
}
function moveSlide(x, y) {
  const d = drag, v = Math.max(0, Math.min(d.ax ? GY - 1 : GX - 1, Math.round(d.at + (d.ax ? y : x) * 2 - d.from))); if (v === d.v || (d.v === undefined && v === d.at)) return; const m = d.q.map(p => [...p]); m[d.i][d.ax] = m[d.i + 1][d.ax] = v;
  const lane = cellsOf([m[d.i], m[d.i + 1]]); if (lane.length > 1 && lane.some(c => occ[d.flat ? 0 : 1][c])) return; const f = shot(); d.v = v; d.moved = true; d.slide.m = simplify(m); d.slide.cells = cellsOf(d.slide.m); d.guide = S.wires.some(w => w !== d.slide && w.cells && corners(w.cells).some((p, i, q) => i && p[d.ax] === v && q[i - 1][d.ax] === v)) ? v : undefined;
  setWire(d.slide, wirePts(d.slide)); marks(); settle(f, 110);
}

/* ---------- Dragging parts ---------- */
/* ids: what moves. A breadboard brings the parts on it along. (gx, gy) is where it is held */
function startDrag(ids, main, gx, gy, before) {
  ids = new Set(ids); for (const b of kind('bb')) if (ids.has(b.id)) { const r = bodyOf(b); S.parts.forEach(q => { if (!DEF[q.t].big && inBox(r, q.x, q.y)) ids.add(q.id) }) }
  const items = S.parts.filter(p => ids.has(p.id)), b = items.map(boxOf), lim = [Math.max(...b.map(q => 1 - q[0])), Math.min(...b.map(q => WX - 1 - q[2])), Math.max(...b.map(q => 1 - q[1])), Math.min(...b.map(q => WY - 1 - q[3]))];
  drag = { ids, items, p: main, gx, gy, before, lim, moved: false, tx: 0, ty: 0, x: 0, y: 0, turn: 0, s: 1, was: performance.now() };
}
const clampTo = (v, a, b) => a > b ? 0 : Math.max(a, Math.min(b, v));
const landing = d => [clampTo(Math.round(d.tx), Math.ceil(d.lim[0]), Math.floor(d.lim[1])), clampTo(Math.round(d.ty), Math.ceil(d.lim[2]), Math.floor(d.lim[3]))];
/* A wire follows the part it is plugged into. Its shape stays, and only the section at the moving end stretches */
function stretch(q, a, b, dx, dy) {
  if (a && b) return q.map(p => [p[0] + dx, p[1] + dy]); let r = q.map(p => [...p]); if (r.length === 2) { const [u, v] = r, flat = u[1] === v[1], m = flat ? (u[0] + v[0]) / 2 : (u[1] + v[1]) / 2; r = flat ? [u, [m, u[1]], [m, v[1]], v] : [u, [u[0], m], [v[0], m], v] }
  const n = r.length - 1, e = a ? 0 : n, k = a ? 1 : n - 1, flat = Math.abs(r[e][1] - r[k][1]) < .01; r[e][0] += dx; r[e][1] += dy; if (flat) r[k][1] = r[e][1]; else r[k][0] = r[e][0]; return r;
}
function liftOff() {
  const d = drag; d.moved = true; rest(); hover = null; marks(); inspector(); tip(); cv.style.cursor = 'grabbing'; $('gF').style.visibility = 'hidden';
  const lone = d.items.length === 1; d.swing = lone && !DEF[d.p.t].big ? 1 : 0; const top = d.items.length > 8 ? d.items.filter(p => DEF[p.t].big) : d.items; for (const p of d.items) { const g = $('g-' + p.id); if (g) { g.parentNode.append(g); if (top.includes(p)) g.classList.add('up') } }
  d.wires = touching(d.ids).map(w => ({ w, q: wirePts(w), a: d.ids.has(w.a.split(':')[0]), b: d.ids.has(w.b.split(':')[0]) || (isLoose(w) && grp.has(w.id)) })).filter(w => w.q.length > 1);
  /* Where it will land: rings on the holes its legs will go into, or an outline for a board */
  const taken = new Set(); for (const q of pinMap.values()) if (!d.ids.has(q.p.id) && q.p.t !== 'bb') taken.add(q.x * 1000 + q.y); d.holes = new Map(); for (const q of pinMap.values()) if (!d.ids.has(q.p.id) && q.p.t === 'bb') d.holes.set(q.x * 1000 + q.y, taken.has(q.x * 1000 + q.y)); d.legs = [];
  $('gL').innerHTML = d.items.map(p => { if (DEF[p.t].big) { const b = bodyOf(p); return `<rect x="${b[0] * P}" y="${b[1] * P}" width="${(b[2] - b[0]) * P}" height="${(b[3] - b[1]) * P}" rx="6"/>` } if (d.items.length > 12) return ''; return pinsOf(p).map(q => { d.legs.push([q.x, q.y]); return `<circle cx="${q.x * P}" cy="${q.y * P}" r="5"/>` }).join('') }).join(''); $('gL').classList.remove('land'); $('gL').style.transition = 'none'; $('gL').style.transform = ''; d.rings = [...$('gL').querySelectorAll('circle')]; d.at = null; dragLoop();
}
function moveDrag(x, y) {
  const d = drag; if (d.slide) return moveSlide(x, y); d.tx = clampTo(x - d.gx, d.lim[0], d.lim[1]); d.ty = clampTo(y - d.gy, d.lim[2], d.lim[3]); if (!d.moved && Math.hypot(d.tx, d.ty) * view.k * P > 3) liftOff();
}
let pointer = null;                                 // the pointer, in page pixels
/* Near the edge of the stage, the view follows along */
function edgePan(dt) { if (!pointer) return false; const r = cv.getBoundingClientRect(), e = 34, f = (v, a, b) => v < a + e ? Math.min(1, (a + e - v) / e) : v > b - e ? -Math.min(1, (v - b + e) / e) : 0, dx = f(pointer[0], r.left, r.right), dy = f(pointer[1], r.top, r.bottom); if (!dx && !dy) return false; viewStop(); view.x += dx * 620 * dt; view.y += dy * 620 * dt; pan(); return true }
function dragLoop() {
  const d = drag; d.was = performance.now(); const go = now => {
    if (drag !== d) return; const dt = Math.min(.05, (now - d.was) / 1000); d.was = now; if (!d.fresh && edgePan(dt) || d.inside && edgePan(dt)) moveDrag(...world(...pointer));
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 42), vx = (d.tx - d.x) * k; d.x += vx; d.y += (d.ty - d.y) * k; const lean = d.swing && !calm.matches ? Math.max(-9, Math.min(9, vx / Math.max(dt, .004) * .16)) : 0; d.turn += (lean - d.turn) * (1 - Math.exp(-dt * 11)); d.s += ((d.swing ? 1.05 : 1.012) - d.s) * (1 - Math.exp(-dt * 16));
    for (const p of d.items) pose(p, { x: p.x + d.x, y: p.y + d.y, r: Math.abs(d.turn) > .05 ? d.turn : 0, gx: d.gx - p.x, gy: d.gy - p.y, s: d.items.length === 1 ? d.s : 1 });
    for (const m of d.wires) setWire(m.w, stretch(m.q, m.a, m.b, d.x * P, d.y * P), true);
    const l = landing(d); if (!d.at || l[0] !== d.at[0] || l[1] !== d.at[1]) { const first = !d.at; d.at = l; const g = $('gL'); g.style.transform = `translate(${l[0] * P}px,${l[1] * P}px)`; if (first) requestAnimationFrame(() => { g.style.transition = '' }); d.rings.forEach((c, i) => { const h = d.holes.get((d.legs[i][0] + l[0]) * 1000 + d.legs[i][1] + l[1]); c.setAttribute('class', h === undefined ? 'free' : h ? 'taken' : '') }) }
    requestAnimationFrame(go);
  }; go(d.was);
}
const drop = () => { const g = $('gL'); cv.style.cursor = ''; $('gF').style.visibility = ''; document.querySelectorAll('.up').forEach(e => e.classList.remove('up')); if (!g.firstChild) return; if (calm.matches) { g.innerHTML = ''; return } g.classList.add('land'); setTimeout(() => { if (!drag?.moved) { g.innerHTML = ''; g.classList.remove('land') } }, 260) };
function endDrag() {
  if (!drag) return; const d = drag; if (d.slide) { drag = null; if (d.moved) { tapped = {}; commit(d.before) } else { marks(); inspector() } return }
  if (d.moved || d.fresh) { const [dx, dy] = landing(d), f = shot(); drag = null; drop(); if (!dx && !dy && !d.fresh) { render(); inspector(); settle(f, 260); return } d.items.forEach(p => { p.x += dx; p.y += dy }); for (const w of S.wires) if (isLoose(w) && grp.has(w.id) && d.ids.has(w.a.split(':')[0])) w.e = onMat(w.e[0] + dx, w.e[1] + dy); reroute([...touching(d.ids), ...crossing(d.ids)]); commit(d.before); settle(f, 260) }
  else { drag = null; if (d.solo) choose([d.p.id]); if (d.p.t === 'sw' && !d.solo) { d.p.c.on = d.p.c.on ? 0 : 1; commit(d.before) } marks(); inspector() }
}
/* Esc: put it back */
function cancelDrag() { if (!drag) return; const d = drag; if (d.slide || d.fresh) { drag = null; drop(); place = null; const f = shot(); open(d.before, true); if (d.slide) settle(f); return } const f = shot(); drag = null; drop(); render(); inspector(); settle(f, 280) }

/* ---------- The selection box ---------- */
function startBand(e, x, y) { band = { X: e.clientX, Y: e.clientY, x, y, keep: new Set(e.shiftKey ? chosen() : []), hits: new Set(e.shiftKey ? chosen() : []), shift: e.shiftKey, moved: false }; bandLoop() }
function moveBand() {
  const b = band, r = cv.getBoundingClientRect(), [x, y] = world(...pointer), sx = b.x * P * view.k + view.x, sy = b.y * P * view.k + view.y, ex = pointer[0] - r.left, ey = pointer[1] - r.top; if (!b.moved) { if (Math.hypot(pointer[0] - b.X, pointer[1] - b.Y) < 4) return; b.moved = true; sel = null; grp.clear(); inspector(); $('band').className = 'show' }
  Object.assign($('band').style, { left: Math.min(sx, ex) + 'px', top: Math.min(sy, ey) + 'px', width: Math.abs(ex - sx) + 'px', height: Math.abs(ey - sy) + 'px' });
  const q = [Math.min(b.x, x), Math.min(b.y, y), Math.max(b.x, x), Math.max(b.y, y)], hits = new Set(b.keep), over = c => Math.max(0, Math.min(q[2], c[2]) - Math.max(q[0], c[0])) * Math.max(0, Math.min(q[3], c[3]) - Math.max(q[1], c[1]));
  /* Small parts need only be touched. A board has to be mostly inside, so that picking parts on a breadboard does not pick the breadboard */
  for (const p of S.parts) { const c = bodyOf(p); if (DEF[p.t].big ? over(c) > .7 * (c[2] - c[0]) * (c[3] - c[1]) : over(c) > 0) hits.add(p.id) }
  for (const w of S.wires) if (w.cells?.length && w.cells.every(c => inBox(q, (c % GX) / 2, ((c / GX) | 0) / 2))) hits.add(w.id);
  if (hits.size !== b.hits.size || [...hits].some(i => !b.hits.has(i))) { b.hits = hits; marks() }
}
function bandLoop() { const b = band; let was = performance.now(); const go = now => { if (band !== b) return; const dt = Math.min(.05, (now - was) / 1000); was = now; if (b.moved && edgePan(dt)) moveBand(); requestAnimationFrame(go) }; requestAnimationFrame(go) }
function endBand(e) {
  const b = band; band = null; $('band').className = ''; if (b.moved) choose(b.hits); else if (e) { const h = hit(...at(e), e.pointerType === 'touch'), i = (h.part || h.wire || h.plug)?.id || (h.pin && pinMap.get(h.pin).p.t !== 'bb' ? pinMap.get(h.pin).p.id : null); if (b.shift) { if (i) choose(b.keep.has(i) ? [...b.keep].filter(k => k !== i) : [...b.keep, i]) } else choose(i ? [i] : []) } marks(); inspector();
}

/* ---------- Copying ---------- */
let clip = null;
const copyOut = () => { const ids = new Set(chosen()), parts = S.parts.filter(p => ids.has(p.id)); if (!parts.length) return false; const inn = k => ids.has(k.split(':')[0]); clip = JSON.stringify({ parts, wires: S.wires.filter(w => inn(w.a) && inn(w.b)).map(({ a, b, s, c, m }) => ({ a, b, s, c, m })) }); return true };
function paste() {
  if (!clip) return; const c = JSON.parse(clip); if (boards().length + c.parts.filter(p => DEF[p.t].brain).length > MAXBOARDS) { c.parts = c.parts.filter(p => !DEF[p.t].brain); toast(`A circuit can have up to ${MAXBOARDS} boards that run code, so the board wasn’t copied.`) } if (!c.parts.length) return;
  const old = S.parts.map(p => [boxOf(p), !!DEF[p.t].big]), mine = c.parts.map(p => [boxOf(p), !!DEF[p.t].big]), fits = (dx, dy) => mine.every(([b, big]) => b[0] + dx >= 1 && b[1] + dy >= 1 && b[2] + dx <= WX - 1 && b[3] + dy <= WY - 1 && !old.some(([q, B]) => B === big && b[0] + dx < q[2] + .4 && b[2] + dx > q[0] - .4 && b[1] + dy < q[3] + .4 && b[3] + dy > q[1] - .4));
  const on = c.parts.every(p => !DEF[p.t].big) && kind('bb').find(b => c.parts.every(p => inBox(bodyOf(b), p.x, p.y))), stay = (dx, dy) => !on || c.parts.every(p => pinsOf({ ...p, x: p.x + dx, y: p.y + dy }).every(q => pinIndexAt(on, q.x, q.y)));
  let best = null; for (const rule of [(x, y) => fits(x, y) && stay(x, y), fits]) { let m = 1e9; for (let dy = -WY; dy < WY; dy++)for (let dx = -WX; dx < WX; dx++) { const l = Math.abs(dx) + Math.abs(dy) * 1.2 + (dx < 0 || dy < 0 ? .5 : 0); if (l && l < m && rule(dx, dy)) { m = l; best = [dx, dy] } } if (best) break } if (!best) return toast('There is no room on the mat for a copy.');
  smoothly(() => {
    const before = pack(), id = new Map(), key = k => { const [a, ...b] = k.split(':'); return id.get(a) + ':' + b.join(':') }; const ps = c.parts.map(p => { const n = 'p' + S.n++; id.set(p.id, n); if (DEF[p.t].brain) { S.codes = { ...S.codes, [n]: part(p.id) ? codeOf(p.id) : BLANK }; if (S.built?.[p.id]) S.built = { ...S.built, [n]: S.built[p.id] } } return { ...p, id: n, x: p.x + best[0], y: p.y + best[1] } }); S.parts.push(...ps); indexPins();
    const ws = c.wires.filter(w => id.has(w.a.split(':')[0]) && id.has(w.b.split(':')[0])).map(w => ({ ...w, id: 'w' + S.n++, a: key(w.a), b: key(w.b), m: w.m?.map(q => [q[0] + best[0] * 2, q[1] + best[1] * 2]) })); S.wires.push(...ws); reroute([...ws, ...crossing(new Set(ps.map(p => p.id)))]); choose([...ps, ...ws].map(q => q.id)); commit(before);
  }, 260, true); clip = JSON.stringify({ parts: S.parts.filter(p => grp.has(p.id) || p.id === sel), wires: S.wires.filter(w => grp.has(w.id)).map(({ a, b, s, c, m }) => ({ a, b, s, c, m })) });
}
const pinIndexAt = (b, x, y) => { x -= b.x; y -= b.y; return bbPins.some(q => q[1] === x && q[2] === y) };
const duplicate = () => { const was = clip; if (copyOut()) { paste(); clip = was } };
function nudge(dx, dy) { const ids = chosen().filter(i => part(i)); if (!ids.length) return; startDrag(ids, part(ids[0]), 0, 0, pack()); const d = drag; drag = null; d.tx = dx; d.ty = dy; const [x, y] = landing(d); if (!x && !y) return; smoothly(() => { d.items.forEach(p => { p.x += x; p.y += y }); reroute([...touching(d.ids), ...crossing(d.ids)]); commit(d.before) }, 130) }

/* ---------- Mouse, pen and touch ---------- */
const pts = new Map(); let pinch = null, slip = null, raf = 0, last = null, downPin = null, playing = null;
/* Using a part while the circuit runs: pressing a button or a key, moving a joystick */
const hand = (p, x, y, on, first) => { if (DEF[p.t].play(p, x - p.x, y - p.y, on, first) === false) return false; rebuild(); if (page === 'build') paint(); return true }, letGo = () => { const p = playing; playing = null; if (sim.on) hand(p, 0, 0, false); render() };
const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; const [x, y, t] = last; if (draw) { preview(x, y); marks(); tip(); return } if (drag) return moveDrag(x, y); const h = hit(x, y, t), was = hover; hover = h.pin || (h.loose ? h.plug.b : null); cv.style.cursor = space ? 'grab' : probing || boxMode ? 'crosshair' : h.loose ? 'crosshair' : h.plug ? 'grab' : h.pin ? 'crosshair' : h.wire ? (nearSeg(h.wire, x, y).flat ? 'ns-resize' : 'ew-resize') : h.part ? (sim.on && DEF[h.part.t].play ? 'pointer' : 'grab') : 'default'; if (was !== hover) marks(); tip() }) };
const grabView = e => { viewStop(); slip = { x: e.clientX, y: e.clientY, t: e.timeStamp, v: [0, 0] }; cv.style.cursor = 'grabbing' };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.button > 2) return; document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); pointer = [e.clientX, e.clientY]; if (e.button || space) { if (!drag && !band) grabView(e); return } pts.set(e.pointerId, pointer); viewStop();
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; if (drag) cancelDrag(); draw = slip = null; if (band) { band = null; $('band').className = '' } marks(); return }
  const [x, y] = at(e), touch = e.pointerType === 'touch', h = hit(x, y, touch);
  if (probing) { const k = nearPin(x, y, .75); if (k) { const before = pack(); S.pr = { ...S.pr, [probing]: k }; probing = null; commit(before) } else probing = null; measure(); learn(); return }
  if (draw) return putDown(x, y); const mine = h.part && grp.has(h.part.id);
  if (e.shiftKey || (boxMode && !mine)) return startBand(e, x, y); if (mine) { startDrag(grp, h.part, x, y, pack()); drag.solo = true; return }
  if (h.plug) { draw = { a: h.keep, cells: [], re: h.plug, grab: h.loose && corners(h.plug.cells) }; downPin = [x, y]; choose([]); indexPins(); buildCost(); buildOcc(new Set([h.plug])); preview(x, y); inspector(); marks(); return } choose([]);
  if (h.pin) { indexPins(); buildCost(); buildOcc(new Set()); draw = { a: h.pin, cells: [] }; downPin = [x, y] }
  else if (h.wire) { sel = h.wire.id; const twice = tapped.id === sel && e.timeStamp - tapped.t < 400; tapped = { id: sel, t: e.timeStamp }; if (twice) { tapped = {}; autoPath(); return } startSlide(h.wire, x, y, pack()) }
  else if (h.part && sim.on && DEF[h.part.t].play && hand(h.part, x, y, true, true)) playing = h.part; else if (h.part) { sel = h.part.id; startDrag([sel], h.part, x, y, pack()) } else if (touch) grabView(e); else return startBand(e, x, y); marks(); inspector();
});
cv.addEventListener('pointermove', e => {
  if (e.isPrimary !== false) pointer = [e.clientX, e.clientY]; if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; view.x += x - pinch.x; view.y += y - pinch.y; zoom(d / pinch.d, x, y, true); pinch = { d, x, y }; return }
  if (slip) { const dx = e.clientX - slip.x, dy = e.clientY - slip.y, dt = Math.max(4, e.timeStamp - slip.t) / 1000; view.x += dx; view.y += dy; slip = { x: e.clientX, y: e.clientY, t: e.timeStamp, v: [slip.v[0] * .6 + dx / dt * .4, slip.v[1] * .6 + dy / dt * .4] }; pan(); tip(); return }
  if (playing) { hand(playing, ...at(e), true); return } if (band) return moveBand(); last = [...at(e), e.pointerType === 'touch']; later();
});
cv.addEventListener('pointerup', e => {
  pts.delete(e.pointerId); if (pinch) { if (!pts.size) pinch = null; return } if (slip) { const s = slip; slip = null; cv.style.cursor = space ? 'grab' : ''; if (e.timeStamp - s.t < 60 && Math.hypot(...s.v) > 160 && !calm.matches) { drift = s.v; viewLoop() } return } if (band) return endBand(e);
  if (playing) letGo();   if (draw && downPin) { const [x, y] = at(e); if (Math.hypot(x - downPin[0], y - downPin[1]) > .6) putDown(x, y, true); else if (draw.grab) { draw.fix = draw.grab; buildOcc(new Set()); preview(x, y); marks() } } downPin = null; if (drag && (last || drag.moved)) moveDrag(...at(e)); endDrag();
});
cv.addEventListener('pointercancel', () => { pts.clear(); pinch = slip = draw = null; downPin = null; if (band) { band = null; $('band').className = '' } if (playing) letGo(); if (drag) cancelDrag(); marks() });
cv.addEventListener('pointerleave', () => { if (!draw && !drag && hover) { hover = null; marks(); tip() } });
cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaX) < 1) zoom(Math.exp(-e.deltaY * (e.ctrlKey && Math.abs(e.deltaY) < 40 ? .009 : .0016)), e.clientX, e.clientY); else { viewStop(); view.x -= e.deltaX; view.y -= e.deltaY; pan(); tip() } }, { passive: false });
addEventListener('keyup', e => { if (e.key === ' ') { space = false; cv.style.cursor = '' } }); addEventListener('blur', () => { space = false });

/* ---------- Taking a part from the list ---------- */
let place = null; const box = $('parts');
const carry = (e, first) => { const c = $('carry'); if (first) { const s = place.b.querySelector('svg'), r = s.getBoundingClientRect(); c.innerHTML = s.outerHTML; Object.assign(c.style, { width: r.width + 'px', height: r.height + 'px', display: 'block' }); place.size = [r.width, r.height]; place.b.classList.add('taken') } c.style.transform = `translate(${e.clientX - place.size[0] / 2}px,${e.clientY - place.size[1] / 2}px) scale(1.12)` }, uncarry = () => { $('carry').style.display = 'none'; place?.b.classList.remove('taken') };
box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-add]'); if (!b || e.button) return; place = { t: b.dataset.add, x: e.clientX, y: e.clientY, id: e.pointerId, b, touch: e.pointerType === 'touch' } });
addEventListener('pointermove', e => {
  if (!place || e.pointerId !== place.id) return; pointer = [e.clientX, e.clientY]; const r = $('stage').getBoundingClientRect(), over = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
  if (!place.p) {
    if (!place.on) { if (Math.hypot(e.clientX - place.x, e.clientY - place.y) < 6) return; place.on = true; carry(e, true) } if (!over) return carry(e); if (page !== 'build') go('build'); uncarry(); place.before = pack();
    const [x, y] = at(e), p = place.p = newPart(place.t, 0, 0, 'p' + S.n++), m = midOf(p).map(v => v / P); p.x = Math.round(x - m[0]); p.y = Math.round(y - m[1]); clampPart(p); S.parts.push(p); choose([p.id]); indexPins(); render(); startDrag([p.id], p, p.x + m[0], p.y + m[1], place.before); drag.fresh = true; const b = DEF[p.t].body; drag.s = Math.max(.25, Math.min(1, place.size[0] / ((b[2] - b[0]) * P * view.k))); moveDrag(x, y); if (!drag.moved) liftOff(); drag.x = drag.tx; drag.y = drag.ty;
  } if (drag) { drag.inside = over; moveDrag(...at(e)) }
});
const dropPart = e => {
  if (!place || e.pointerId !== place.id) return; const q = place; uncarry(); place = null; if (!q.on) return; q.b.skip = true; setTimeout(() => { q.b.skip = false }, 50); if (!q.p) return; const r = $('stage').getBoundingClientRect();
  if (e.type === 'pointerup' && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { if (drag) { moveDrag(...at(e)); endDrag() } } else if (drag) { drag = null; drop(); vanish([q.p.id]); open(q.before, true) }
};
addEventListener('pointerup', dropPart); addEventListener('pointercancel', dropPart);
box.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b || b.skip) return; if (page !== 'build') go('build'); let p; smoothly(() => { const before = pack(); p = newPart(b.dataset.add, 0, 0, 'p' + S.n++); freeSpot(p); S.parts.push(p); choose([p.id]); const ids = new Set([p.id]); reroute(crossing(ids)); commit(before) }, 280, true); const [x0, y0, x1, y1] = boxOf(p), v = aim || view, s = v.k * P; if (x0 * s + v.x < 0 || y0 * s + v.y < 0 || x1 * s + v.x > cv.clientWidth || y1 * s + v.y > cv.clientHeight) fit() });
