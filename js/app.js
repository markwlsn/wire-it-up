/* WireItUp — the app: editing, running, measuring and panels. */
'use strict';
let past = [], future = [], sel = null, hover = null, draw = null, drag = null, probing = null, tapped = {}, view = { x: 0, y: 0, k: 1 }, page = 'build', tab = 'learn';
let proj = null, ghost = null, notes = [], codeInfo = { outs: new Set() };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const store = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch { } } };
let toastT = 0; const toast = (s, ms = 4000) => { const t = $('toast'); t.textContent = s; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = 'none' }, ms) };
const BLANK = 'void setup() {\n  // runs once at the start\n}\n\nvoid loop() {\n  // runs again and again\n}\n';

/* ---------- Saving and history ---------- */
const pack = () => JSON.stringify({ pr: S.pr, parts: S.parts, wires: S.wires.map(({ id, a, b, s, c, m, e }) => ({ id, a, b, s, c, m, e })), n: S.n, sig: S.sig, sch: S.sch, pcb: S.pcb });
const full = () => JSON.stringify({ ...JSON.parse(pack()), code: S.code });
const save = () => { store.set('wireitup', full()); store.set('wireitup-learn', JSON.stringify(proj)) };
const onMat = (x, y) => [Math.round(Math.max(0, Math.min(WX, x)) * 2) / 2, Math.round(Math.max(0, Math.min(WY, y)) * 2) / 2];
function clean(o) { // accept circuits from older versions and drop anything unknown
  const s = typeof o === 'string' ? JSON.parse(o) : o; s.parts = (s.parts || []).filter(p => DEF[p.t]).map(p => { const d = newPart(p.t, p.x, p.y, p.id); return { ...d, ...p, v: p.v ?? d.v, c: { ...d.c, ...p.c } } });
  const pins = pinIndex(s.parts); s.wires = (s.wires || []).filter(w => pins.has(w.a) && (pins.has(w.b) || (String(w.b)[0] === '@' && Array.isArray(w.e) && w.e.length === 2 && w.e.every(Number.isFinite)))); for (const w of s.wires) if (isLoose(w)) { w.b = '@' + w.id; w.e = onMat(w.e[0], w.e[1]) } else delete w.e; s.n = s.n || 99; s.sig = s.sig || 0; return s;
}
function commit(before) { past.push({ s: before }); if (past.length > 120) past.shift(); future = []; refresh() }
function open(o, keepCode) { const code = S.code; S = clean(o); if (keepCode || S.code === undefined) S.code = keepCode ? code : BLANK; sel = hover = draw = null; grp.clear(); tapped = {}; sim.burnt.clear(); pressed.clear(); reroute(S.wires); if (!keepCode) showCode(); refresh() }
/* Replace the whole circuit and sketch, in a way Undo can reverse */
function swapIn(o, code) { const h = { s: pack(), code: S.code }; stop(); $('toast').style.display = 'none'; if (code !== undefined) o.code = code; open(o); past.push(h); future = []; render(); if (page !== 'build') go('build'); fit(true) }
const step = (a, b) => { if (!a.length || drag) return; const f = shot(); f.pop = true; const h = a.pop(); b.push(h.code === undefined ? { s: pack() } : { s: pack(), code: S.code }); const o = JSON.parse(h.s); if (h.code !== undefined) o.code = h.code; open(o, h.code === undefined); settle(f, 260) };

/* ---------- Running ---------- */
const sim = { on: false, circ: null, bd: null, sk: null, L: {}, burnt: new Set(), ang: {}, spin: {}, last: 0, slow: 0, flow: true, cur: new Map(), rec: null, err: null };
const lampsOf = () => part('l')?.t === 'lled' ? part('l') : kind('lled')[0];
class Recorder { // follows the two probes
  constructor(c) { const f = c.f; this.a = S.pr ? c.idx.get(f(S.pr.r || '')) : undefined; this.b = S.pr ? c.idx.get(f(S.pr.k || '')) : undefined; this.c = S.pr?.r2 ? c.idx.get(f(S.pr.r2)) : undefined; this.T = []; this.Y = []; this.Z = []; this.sum = this.sq = this.span = 0; const l = lampsOf(); this.lamp = l?.id; this.D = l && range(8).map(i => c.idx.get(f(l.id + ':D' + i))); this.G = l && c.idx.get(f(l.id + ':GND')); this.dig = [] }
  get ok() { return this.a !== undefined && this.b !== undefined }
  add(t0, t1, V, timed) {
    if (this.D) { let b = 0; for (let i = 0; i < 8; i++) if (V[this.D[i]] - V[this.G] > 2.4) b |= 1 << i; const d = this.dig, n = d.length; if (!n || d[n - 1][1] !== b) { d.push([t0, b]); if (n > 6000) d.splice(0, 3000) } }
    if (!this.ok) return; const v = V[this.a] - V[this.b], z = this.c === undefined ? 0 : V[this.c] - V[this.b], T = this.T, Y = this.Y, Z = this.Z, n = Y.length; this.sum += v * (t1 - t0); this.sq += v * v * (t1 - t0); this.span += t1 - t0; if (!timed) { if (n > 1 && Y[n - 1] === v && Y[n - 2] === v && Z[n - 1] === z && Z[n - 2] === z) T[n - 1] = t1; else { T.push(t0, t1); Y.push(v, v); Z.push(z, z) } } else { T.push(t1); Y.push(v); Z.push(z) } if (T.length > 24000) { T.splice(0, 12000); Y.splice(0, 12000); Z.splice(0, 12000) } }
}
function rebuild() {
  if (!sim.on) return; const old = sim.circ, r = sim.rec; sim.circ = new Circuit({ press: pressed, pins: sim.bd.p, dead: sim.burnt, was: old, board: sim.bd }); sim.bd.circ = sim.circ; sim.bd.link(); nets = sim.circ.f;
  sim.rec = new Recorder(sim.circ); const key = S.pr?.r + '|' + S.pr?.k + '|' + S.pr?.r2; if (r && r.key === key) { sim.rec.T = r.T; sim.rec.Y = r.Y; sim.rec.Z = r.Z } sim.rec.key = key; if (r?.dig && r.lamp === sim.rec.lamp) sim.rec.dig = r.dig; sim.circ.pr = sim.rec;
}
function start() {
  stop(); sim.err = null; const u = uno(); sim.bd = new Board(); sim.sk = null;
  if (u) { try { sim.sk = new Sketch(S.code || BLANK, sim.bd) } catch (e) { if (!(e instanceof SketchError)) throw e; showError(e); setTab('code'); toast('Fix the code first, then power on.'); return } sim.bd.M = sim.sk } else sim.bd.M = { us: 0, line: 0 };
  sim.on = true; sim.circ = sim.rec = null; sim.hot = {}; sim.rate = 1; rebuild(); sim.last = performance.now(); sim.ang = {}; sim.t = 0; sim.sout = ''; $('run').textContent = 'Power off'; $('run').setAttribute('aria-pressed', 'true'); audio(true); refresh(); const me = sim.gen = (sim.gen || 0) + 1, loop = now => { if (sim.on && sim.gen === me) { frame(now); requestAnimationFrame(loop) } }; requestAnimationFrame(loop);
}
function stop(why) {
  if (!sim.on) return; sim.on = false; sim.circ = sim.sk = null; sim.L = {}; sim.cur.clear(); sim.burnt.clear(); pressed.clear(); audio(false); $('run').textContent = 'Power on'; $('run').setAttribute('aria-pressed', 'false'); $('gF').innerHTML = ''; if (why) toast(why, 7000); refresh();
}
function frame(now) {
  const real = Math.max(0, Math.min(50, now - sim.last)) * 1000; sim.last = now; const c0 = performance.now(), end = sim.t + real; let t = sim.t;
  try {
    while (t < end) {
      const to = Math.min(end, t + (sim.circ.timed ? Math.max(20, Math.min(2000, sim.circ.max * 40)) : 2000)); if (sim.sk && !sim.err) { sim.sk.run(to); sim.bd.tick() } else sim.bd.M.us = to; sim.circ.advance(to); t = to; if (performance.now() - c0 > (sim.circ.max < 100 ? 13 : 22)) break;
    }
  } catch (e) { if (!(e instanceof SketchError)) throw e; sim.err = e; showError(e, true); setTab('code') }
  sim.slow = sim.slow * .95 + (t < end - 1 ? .05 : 0); const dt = (t - sim.t) / 1e6; sim.t = t; if (real) sim.rate = (sim.rate ?? 1) * .95 + .05 * dt * 1e6 / real;
  const L = sim.L = sim.circ.take(); let burn = false;
  for (const id in L) { const p = part(id), l = L[id]; if (!p) continue; if (['led', 'rgb', 'seg'].includes(p.t) && Math.max(...l.all) > 32) { sim.hot = sim.hot || {}; if ((sim.hot[id] = (sim.hot[id] || 0) + dt) > .04) { sim.burnt.add(id); burn = true; toast(`${DEF[p.t].name} burned out: ${Math.round(Math.max(...l.all))} mA is too much. It needs a resistor.`, 7000) } } const say = DEF[p.t].burn && !sim.burnt.has(id) && DEF[p.t].burn(p, l); sim.hot = sim.hot || {}; if (say) { if ((sim.hot[id] = (sim.hot[id] || 0) + dt) > .12) { sim.burnt.add(id); burn = true; toast(say, 7000) } } else if (DEF[p.t].burn) sim.hot[id] = 0; if (p.t === 'cap' && l.V < -1.5) { sim.burnt.add(id); burn = true; toast('Pop! That capacitor was backwards.', 6000) } }
  if (burn) rebuild();
  for (const m of kind('motor')) sim.spin[m.id] = (sim.spin[m.id] || 0) + (L[m.id]?.V || 0) * 5 * dt;
  if (sim.sk) for (const s of kind('servo')) { const f = sim.circ.f, o = [...sim.sk.servos].find(o => o.pin >= 0 && sim.bd.net(o.pin) === f(s.id + ':SIG')); if (o && sim.circ.powered(s)) { const a = sim.ang[s.id] ?? 90, to = (o.us - 544) / 1856 * 180, m = 400 * dt; sim.ang[s.id] = Math.abs(to - a) < m ? to : a + Math.sign(to - a) * m } }
  if (sim.circ.trip) return stop('Power cut off. ' + sim.circ.trip + ' Look for a wire that joins + and − directly.');
  sound(L); paint(); if (now - (sim.ui || 0) > 110) { sim.ui = now; sim.cur = sim.flow || tab === 'measure' ? wireCurrents(sim.circ) : new Map(); slowPaint() } flowPaint(dt); if (page === 'd3') View3D.tick();
}
/* What a part looks like right now */
function liveOf(p) {
  if (!sim.on) return p.t === 'servo' ? { ang: sim.ang[p.id] ?? 90 } : {}; const l = { ...(sim.L[p.id] || {}), dead: sim.burnt.has(p.id), down: pressed.has(p.id), on: true };
  if (DEF[p.t].brain) { const q = sim.bd.p[13]; l.led = q.mode === 1 && (q.per ? q.duty > 0 : q.hi) }
  if (p.t === 'servo') l.ang = sim.ang[p.id] ?? 90; if (p.t === 'motor') l.spin = sim.spin[p.id] || 0;
  if (p.t === 'lcd') { l.on = sim.circ.powered(p); const f = sim.circ.f, u = uno(); if (l.on && sim.sk && f(p.id + ':SDA') === f(u.id + ':A4') && f(p.id + ':SCL') === f(u.id + ':A5')) l.lcd = sim.sk.lcds.find(o => o.addr === 39 && o.ready) }
  const d = DEF[p.t]; if (d.mod) { if (d.pwr) { l.on = sim.circ.powered(p); if (d.hot) l.hot = l.on && d.hot(p) } if (d.state) Object.assign(l, d.state(p, { c: sim.circ, sk: sim.sk, bd: sim.bd })) }
  return l;
}

/* ---------- Sound ---------- */
let ac = null, osc = {}, mute = store.get('wireitup-mute') === '1';
function audio(on) { if (on && kind('buz').length && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch { } } if (on && ac) ac.resume?.(); if (!on) for (const k in osc) { osc[k].g.gain.value = 0; osc[k].o.stop(); delete osc[k] } }
function sound(L) { if (!ac) return; for (const b of kind('buz')) { const l = L[b.id] || {}, hz = l.hz > 25 ? l.hz : l.V > 2 ? 2300 : 0; if (l.hz !== undefined) l.hz = hz; let o = osc[b.id]; if (!o) { o = osc[b.id] = { o: ac.createOscillator(), g: ac.createGain() }; o.o.type = 'square'; o.g.gain.value = 0; o.o.connect(o.g).connect(ac.destination); o.o.start() } if (hz) o.o.frequency.setTargetAtTime(hz, ac.currentTime, .003); o.g.gain.setTargetAtTime(hz && !mute ? .04 : 0, ac.currentTime, .004) } }

/* ---------- Mistake checker ---------- */
function check() {
  const out = [], u = uno(), f = connect(new Set()), g = connect(true), k = n => u.id + ':' + n, bad = (t, id) => out.push([t, id, 1]), hint = (t, id) => out.push([t, id, 0]); let short = false;
  if (proj?.kind === 'fault') { notes = []; return }
  if (S.parts.filter(p => DEF[p.t].brain).length > 1) hint(`Only one board can run code, so the ${DEF[S.parts.findLast(p => DEF[p.t].brain).t].name} does nothing.`, S.parts.findLast(p => DEF[p.t].brain).id);
  if (codeInfo.error && u) bad(`Code, line ${codeInfo.error.line}: ${codeInfo.error.message}`, '#code');
  if (u) for (const n of ['5V', '3V3']) { if (f(k(n)) === f(k('GND1'))) { bad(`${n} is connected straight to GND. That is a short circuit.`); short = true } else if (g(k(n)) === g(k('GND1'))) bad(`Pressing a button connects ${n} straight to GND.`) }
  const outs = u ? codeInfo.outs : new Set(), pins = hi => range(22).map(i => ({ ...CAN, mode: outs.has(i) ? 1 : 0, hi })), all = new Set(S.parts.filter(p => p.t === 'btn').map(p => p.id));
  if (u) for (const i of outs) { const n = i < 14 ? 'D' + i : 'A' + (i - 14); if (f(k(n)) === f(k('GND1')) || f(k(n)) === f(k('5V'))) { bad(`Pin ${n} is an output, but it is connected straight to ${f(k(n)) === f(k('5V')) ? '5V' : 'GND'}.`); short = true } }
  const count = new Map(); for (const q of pinMap.values()) if (q.p.t !== 'bb') { const r = f(q.key); (count.get(r) || count.set(r, new Set()).get(r)).add(q.p.id) } const lone = key => { const r = f(key), p = pinMap.get(key).p; return count.get(r).size < 2 && !(DEF[p.t].cat === 'Chips' && DEF[p.t].pins.filter(([n]) => f(p.id + ':' + n) === r).length > 1) };
  const A = short ? [] : [analyse(all, pins(1))]; if (A.length && outs.size) A.push(analyse(all, pins(0))); const trip = A.find(a => a.c.trip); if (trip) { bad(trip.c.trip + ' Look for a backwards diode, or a wire that joins + and −.'); short = true }
  const best = (id, i = 0) => Math.max(0, ...A.map(a => a.out[id]?.all[i] || 0)), slow = S.parts.some(p => ['cap', 'ne555', 'ic', 'tr'].includes(p.t) || DEF[p.t].slow); let hot = false;
  for (const p of S.parts) {
    const d = DEF[p.t], loose = d.pins.filter(([n]) => p.t !== 'bb' && lone(p.id + ':' + n)).map(([n]) => n), key = n => p.id + ':' + n, nm = d.name;
    if (p.t === 'led') {
      if (f(key('+')) === f(key('−'))) bad('Both LED legs are in the same connected row, so no current goes through it.', p.id); else if (loose.length === 2) hint('This LED isn’t connected yet.', p.id); else if (loose.length) hint(`The LED’s ${loose[0]} leg isn’t connected yet.`, p.id);
      else if (!short) {
        const mA = best(p.id), rev = Math.max(...A.map(a => { const c = a.c, x = c.at(key('+')), y = c.at(key('−')); return y - x })); if (mA > 25) { bad(`This LED has too little resistance: about ${Math.round(mA)} mA. Add a 220 Ω resistor.`, p.id); hot = true } else if (mA < .5 && rev > 1.5 && !slow) bad('This LED is backwards. Its + leg should face the 5 V side.', p.id);
        else if (mA < .5 && !slow) { const pin = u && reach(A[0].c, key('+')).concat(reach(A[0].c, key('−'))).find(i => !outs.has(i)); hint(pin !== undefined && pin !== false ? `This LED is wired to pin ${pin < 14 ? 'D' + pin : 'A' + (pin - 14)}, but your code never turns that pin on.` : 'No current reaches this LED yet. Its path has to run from + all the way back to −.', p.id) }
      }
    } else if (d.pwr) {
      const [v, gn, min] = d.pwr; if (loose.length === d.pins.length) { hint(`${nm}: not connected yet.`, p.id); continue } const sig = d.one ? d.one.every(n => loose.includes(n)) ? [d.one.join(' or ')] : [] : loose.filter(n => n !== v && n !== gn && !d.opt?.includes(n) && !(d.sets || []).some(g => g.includes(n) && g.every(q => loose.includes(q))));
      if (!short) { const c = A[0].c, x = c.at(key(v)), y = c.at(key(gn)), dv = x === null || y === null ? 0 : x - y; if (dv < -2) bad(`${nm}: power is backwards. Swap ${v} and ${gn}.`, p.id); else if (dv < min) bad(`${nm}: no power. Connect ${v} to ${d.max ? '3.3V' : min > 6 ? 'a battery of at least ' + min + ' V' : '5V'} and ${gn} to GND.`, p.id); else if (d.max && dv > d.max) bad(`${nm}: ${v} needs 3.3 V. The ${dv.toFixed(0)} V here would break a real one.`, p.id); else if (sig.length) hint(`${nm}: ${sig.length > 4 ? sig.length + ' input pins' : sig.join(' and ')} ${sig.length > 1 ? 'aren’t' : 'isn’t'} connected.${d.chip ? ' Tie unused inputs to 5 V or GND.' : ''}`, p.id) }
      if (p.t === 'lcd' && u && !sig.length && (f(key('SDA')) !== f(k('A4')) || f(key('SCL')) !== f(k('A5')))) bad('LCD: SDA goes to A4 and SCL goes to A5.', p.id); if (d.i2c && u && !sig.length && (f(key('SDA')) !== f(k('A4')) || f(key('SCL')) !== f(k('A5')))) bad(`${nm}: SDA goes to A4 and SCL goes to A5.`, p.id); if (d.spi && u && !sig.length && [['SCK', 'D13'], ['MOSI', 'D11'], ['MISO', 'D12']].some(([a, b]) => f(key(a)) !== f(k(b)))) bad(`${nm}: SCK goes to D13, MOSI to D11 and MISO to D12.`, p.id);
    } else if (p.t === 'ic' || p.t === 'ne555') { const v = p.t === 'ic' ? ['14', '7'] : ['VCC', 'GND']; if (loose.length === d.pins.length) hint(`${valueOf(p) || nm}: not connected yet.`, p.id); else if (!short && (A[0].c.at(key(v[0])) || 0) - (A[0].c.at(key(v[1])) || 0) < 2) bad(`${valueOf(p) || nm}: no power. ${p.t === 'ic' ? 'Pin 14 needs 5 V and pin 7 needs GND.' : 'Connect VCC to + and GND to −.'}`, p.id) }
    else if (!d.brain && !d.source && !['bb', 'sw', 'btn', 'rgb', 'seg', 'tr', 'bat'].includes(p.t)) {
      const l = loose.filter(n => n !== 'OUT' && !d.opt?.includes(n)); if (l.length === d.pins.length) hint(`${nm}: not connected yet.`, p.id); else if (l.length && p.t !== 'pot') hint((d.big || d.pins.length > 4) && d.mod ? `${nm}: ${l.join(', ')} ${l.length > 1 ? 'aren’t' : 'isn’t'} connected yet.` : `${nm}: one leg isn’t connected yet.`, p.id); else if (d.pins.length === 2 && f(key(d.pins[0][0])) === f(key(d.pins[1][0]))) bad(`${nm}: both legs are in the same connected row, so it does nothing.`, p.id);
      else if (p.t === 'cap' && !short && A[0].out[p.id]?.V < -1.5) bad('The capacitor is backwards. Power it on and it will pop!', p.id); else if (p.t === 'reg' && !short && A[0].out[p.id]?.W > 1.5) hint(`The regulator is turning about ${A[0].out[p.id].W.toFixed(1)} W into heat. A real one would need a heatsink.`, p.id);
    } else if ((p.t === 'rgb' || p.t === 'seg') && !short && Math.max(...A.flatMap(a => a.out[p.id]?.all || [0])) > 25) { bad(`${nm}: every colour or segment needs its own resistor.`, p.id); hot = true }
  }
  for (const w of S.wires) if (isLoose(w)) hint('A wire has a loose end. Click that end to carry on with it.', w.id);
  const said = new Set(); if (!hot && !short) for (const a of A) for (const [i, mA] of a.c.over || []) { if (said.has(i)) continue; said.add(i); bad(`Pin ${i < 14 ? 'D' + i : 'A' + (i - 14)} would have to give about ${Math.round(mA)} mA. Its limit is 40 mA. Use a transistor.`) }
  notes = [...out].sort((a, b) => b[2] - a[2]);
}
/* Uno pins reachable from a point through resistors only */
function reach(c, key) { const s = c.idx.get(c.f(key)); if (s === undefined) return []; const seen = new Set([s]); for (let g = true; g;) { g = false; for (const r of c.R) if (r.p.t === 'res' && seen.has(r.a) !== seen.has(r.b)) { seen.add(r.a); seen.add(r.b); g = true } } return c.io.filter(e => seen.has(e.n)).map(e => e.i) }
function showNotes() {
  const l = notes.slice(0, 5); $('msg').innerHTML = proj?.kind === 'fault' ? '<li class="mute">The mistake checker is off during a challenge. Use your eyes and the meter.</li>' : l.length ? l.map(([t, id, b]) => `<li class="${b ? 'bad' : 'mute'}"><button data-sel="${id || ''}">${esc(t)}</button></li>`).join('') + (notes.length > 5 ? `<li class="mute">and ${notes.length - 5} more</li>` : '') : `<li class="ok">${S.parts.length < 3 && !S.wires.length ? 'Add a part to get started, or open a project under Learn.' : 'No mistakes found.' + (sim.on ? '' : ' Press Power on to test it.')}</li>`;
}

/* ---------- Drawing the workbench ---------- */
let cache = {};
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => { const h = v => parseInt((v.length < 7 ? '#' + [...v.slice(1)].map(x => x + x).join('') : v).slice(i, i + 2), 16); return Math.round(h(a) * (1 - k) + h(b) * k).toString(16).padStart(2, '0') }).join('');
/* An insulated wire: soft shadow, darker edge, colour, and a thin highlight along the top */
const cable = (d, c) => `<path d="${d}" transform="translate(1 2.2)" stroke="#000" stroke-opacity=".2" stroke-width="4.6"/><path d="${d}" stroke="${c === BLACK ? '#4a4f55' : mix(c, '#000', .38)}" stroke-width="4"/><path d="${d}" stroke="${c}" stroke-width="2.8"/><path d="${d}" transform="translate(-.5 -.7)" stroke="#fff" stroke-opacity=".38" stroke-width=".8"/>`;
const plug = (e, c) => `<circle cx="${e[0]}" cy="${e[1]}" r="3.7" fill="${c}" stroke="${c === BLACK ? '#5a6067' : mix(c, '#000', .45)}" stroke-width="1.1"/><circle cx="${e[0]}" cy="${e[1]}" r="1.3" fill="#000" fill-opacity=".45"/>`;
const partSVG = p => { const s = cache[p.id] = DEF[p.t].draw(p, liveOf(p)), b = DEF[p.t].body; return `<g id="g-${p.id}" class="pt" transform="${poseOf(p, held.get(p.id))}"><g>${s}</g><g class="frame"><rect x="${b[0] * P - 5}" y="${b[1] * P - 5}" width="${(b[2] - b[0]) * P + 10}" height="${(b[3] - b[1]) * P + 10}" rx="3" fill="none" stroke="#fff" stroke-width="3"/><rect x="${b[0] * P - 5}" y="${b[1] * P - 5}" width="${(b[2] - b[0]) * P + 10}" height="${(b[3] - b[1]) * P + 10}" rx="3" fill="none" stroke="${HI}" stroke-width="1.6"/></g></g>` };
function wireColors() {
  const u = uno(), b = kind('bat')[0], first = new Map(), t = kind('tr')[0], blk = new Set(), red = new Set(), neg = new Set(), n = k => nets(k);
  if (u) { blk.add(n(u.id + ':GND1')); red.add(n(u.id + ':5V')); red.add(n(u.id + ':3V3')) } for (const l of kind('lab')) { if (!blk.size) blk.add(n(l.id + ':COM')); if (!red.size) red.add(n(l.id + ':+')); neg.add(n(l.id + ':−')) } if (b && (!blk.size || blk.has(n(b.id + ':−')))) { blk.add(n(b.id + ':−')); red.add(n(b.id + ':+')) } if (!blk.size) for (const g of kind('gen')) blk.add(n(g.id + ':GND'));
  if (t) { const ac = [n(t.id + ':AC1'), n(t.id + ':AC2')], d = kind('dio'); for (const x of d) for (const y of d) if (x !== y) { if (n(x.id + ':K') === n(y.id + ':K') && !ac.includes(n(x.id + ':K'))) red.add(n(x.id + ':K')); if (n(x.id + ':A') === n(y.id + ':A') && !ac.includes(n(x.id + ':A'))) blk.add(n(x.id + ':A')) } }
  for (const w of S.wires) { const k = n(w.a); if (!first.has(k)) first.set(k, SIGNAL[w.s % SIGNAL.length]) } return w => { const k = n(w.a); return w.c || (blk.has(k) ? BLACK : red.has(k) ? RED : neg.has(k) ? SIGNAL[1] : first.get(k)) };
}
function render() {
  indexPins(); nets = connect(pressed); const col = wireColors(); cache = {};
  $('gB').innerHTML = S.parts.filter(p => DEF[p.t].big).map(partSVG).join(''); $('gP').innerHTML = S.parts.filter(p => !DEF[p.t].big).map(partSVG).join('');
  $('gW').innerHTML = S.wires.map(w => {
    const q = heldWires.get(w.id) || wirePts(w), d = roundPath(q), c = w.col = col(w), a = q[0], b = q[q.length - 1]; if (!a) return '';
    return `<g id="w-${w.id}" class="wr" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="halo" d="${d}" stroke="${HI}" stroke-width="8.5"/><path class="halo" d="${d}" stroke="#fff" stroke-width="6"/>${cable(d, c)}${plug(a, c)}${isLoose(w) ? `<circle cx="${b[0]}" cy="${b[1]}" r="6.5" fill="#fff" stroke="${HI}" stroke-width="2"/><circle cx="${b[0]}" cy="${b[1]}" r="3" fill="${c}"/>` : plug(b, c)}</g>`
  }).join(''); marks();
}
/* What is selected, pointed at or being drawn. Cheap enough to call for every movement of the mouse */
function marks() {
  const hot = draw ? nets(draw.a) : hover ? nets(hover) : null; for (const p of S.parts) $('g-' + p.id)?.classList.toggle('on', isOn(p.id));
  for (const w of S.wires) { const g = $('w-' + w.id); if (!g) continue; const lit = !!hot && nets(w.a) === hot, c = g.classList; c.toggle('on', isOn(w.id)); c.toggle('lit', lit); c.toggle('dim', !!hot && !lit && !draw); c.toggle('gone', !!draw && w === draw.re) }
  let o = ''; const big = k => { const q = spot(k); return q ? `<circle cx="${q.x * P}" cy="${q.y * P}" r="6.5" fill="${HI}" stroke="#fff" stroke-width="2"/>` : '' };
  if (hot) for (const q of pinMap.values()) if (nets(q.key) === hot) o += `<circle cx="${q.x * P}" cy="${q.y * P}" r="3.6" fill="${HI}" stroke="#fff" stroke-width=".8"/>`;
  if (draw) { const d = roundPath(wirePts(draw)); o += `<path d="${d}" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${HI}" stroke-width="3" stroke-linecap="round" ${draw.to || draw.join ? '' : 'stroke-dasharray="7 7"'}/>` + big(draw.a) } if (hover) o += big(hover);
  if (S.pr && (tab === 'measure' || project()?.scope)) for (const [k, c, s, t] of [[S.pr.r2, '#2668c9', '2', 1.9], [S.pr.r, RED, '+', 1], [S.pr.k, BLACK, '−', -1]]) { const q = pinMap.get(k); if (q) o += `<g transform="translate(${q.x * P},${q.y * P})"><g transform="rotate(${30 * t})"><path d="M0 0V-14" stroke="#c9cdd1" stroke-width="2.2" stroke-linecap="round"/><path d="M-1.8 -12h3.6l1.6 6h-6.8z" transform="translate(0 -6)" fill="${mix(c, '#000', .3)}"/><rect x="-4.6" y="-50" width="9.2" height="38" rx="4" fill="${c}" stroke="${mix(c, '#000', .45)}"/><path d="M-1.6 -47V-20" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/></g><g transform="rotate(${30 * t}) translate(0 -41) rotate(${-30 * t})">${label(0, 3.4, s, 11)}</g></g>` }
  if (drag && drag.guide !== undefined) { const g = drag.guide * P / 2; o += `<path d="${drag.flat ? `M0 ${g}H${WX * P}` : `M${g} 0V${WY * P}`}" stroke="${HI}" stroke-width="1.2" stroke-dasharray="3 5"/>` }
  const sw = !draw && !settling && S.wires.find(w => w.id === sel);
  if (sw && sw.cells) { const q = corners(sw.cells), n = q.length - 1; for (let i = 0; i < n; i++) { const [a, b] = [q[i], q[i + 1]], l = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); if (l < 3) continue; const f = a[1] === b[1]; o += `<rect x="${(a[0] + b[0]) * P / 4 - (f ? 7 : 3.5)}" y="${(a[1] + b[1]) * P / 4 - (f ? 3.5 : 7)}" width="${f ? 14 : 7}" height="${f ? 7 : 14}" rx="2" fill="#fff" stroke="${HI}" stroke-width="1.8"/>` } for (const e of [q[0], q[n]]) o += `<circle cx="${e[0] * P / 2}" cy="${e[1] * P / 2}" r="5.5" fill="#fff" stroke="${HI}" stroke-width="2.2"/>` }
  $('gO').innerHTML = o; pan(); if (page === 'build') $('help').textContent = draw ? HELPWIRE : HELP; $('undo').disabled = !past.length; $('redo').disabled = !future.length;
}
const pan = () => $('root').setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);
/* While running, only redraw parts whose look has changed */
function paint() { if (page !== 'build') return; for (const p of S.parts) { if (p.t === 'bb') continue; const s = DEF[p.t].draw(p, liveOf(p)); if (s !== cache[p.id]) { cache[p.id] = s; const g = $('g-' + p.id); if (g) g.firstElementChild.innerHTML = s } } }
/* Moving dashes show conventional current, from + to − */
let flowPos = {};
function flowPaint(dt) {
  const box = $('gF'); if (!sim.flow || page !== 'build') { if (box.firstChild) box.innerHTML = ''; return }
  if (box.dataset.k !== String(sim.ui)) { box.dataset.k = sim.ui; box.innerHTML = S.wires.map(w => { const i = sim.cur.get(w.id) || 0; return Math.abs(i) < 2e-4 ? '' : `<path data-w="${w.id}" d="${roundPath(wirePts(w))}" fill="none" stroke="${w.col === BLACK ? '#fff' : w.col === SIGNAL[0] ? '#4a3300' : '#fff'}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray=".5 11.5"/>` }).join('') }
  for (const e of box.children) { const i = sim.cur.get(e.dataset.w) || 0, sp = calm.matches ? 0 : Math.sign(i) * Math.min(90, 14 + 22 * Math.log10(Math.abs(i) * 1000 + 1)); flowPos[e.dataset.w] = ((flowPos[e.dataset.w] || 0) - sp * dt) % 1200; e.setAttribute('stroke-dashoffset', flowPos[e.dataset.w].toFixed(1)) }
}
function tip() { const t = $('tip'), q = hover && spot(hover); if (!q || page !== 'build') { t.style.display = 'none'; return } let s = q.p ? nice(q) : draw ? 'Join these two wires' : 'Loose end. Click to carry on'; if (sim.on && q.p) { const v = sim.circ.at(hover); if (v !== null && uno()) s += `: ${v.toFixed(2)} V` } t.textContent = s; t.style.display = 'block'; const x = q.x * P * view.k + view.x, y = q.y * P * view.k + view.y, w = t.offsetWidth; t.style.left = Math.max(4, Math.min($('stage').clientWidth - w - 4, x - w / 2)) + 'px'; t.style.top = (y < 44 ? y + 16 : y - 42) + 'px' }
const reading = p => { const l = sim.L[p.id]; if (!sim.on || !l || (DEF[p.t].mod && !DEF[p.t].reads && p.t !== 'fsr') || ['uno', 'bb', 'lcd', 'sonar', 'dht', 'pir', 'servo', 'ic', 'ne555'].includes(p.t)) return ''; const m = Math.abs(l.mA), ac = l.rms > m * 1.4 && l.rms > .01, v = ac ? l.rms : m; return `${volts(l.V)}, ${v >= 100 ? v.toFixed(0) : v.toFixed(2)} mA${ac ? ' AC' : ''}` };
const ICON = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const DUP = `<button data-act="dup" class="ic" title="Duplicate (Ctrl+D)" aria-label="Duplicate">${ICON('M7 7h9v9H7zM13 7V4H4v9h3')}</button>`, DEL = `<button data-act="del" class="ic" title="Delete (Delete key)" aria-label="Delete">${ICON('M4 6h12M8 6V4h4v2M5.5 6l.7 10h7.6l.7-10M8.5 9v4M11.5 9v4')}</button>`;
function inspector() {
  const b = $('ins'), p = part(sel), w = S.wires.find(w => w.id === sel); const n = [...grp].filter(i => part(i)).length, k = grp.size - n; b.style.display = (p || w || grp.size) && page === 'build' && !drag?.moved && !band ? 'flex' : 'none'; if (!p && !w && !grp.size) return; let h = ''; if (grp.size) h = `<b>${[n && n + (n > 1 ? ' parts' : ' part'), k && k + (k > 1 ? ' wires' : ' wire')].filter(Boolean).join(' and ')}</b>` + (n ? DUP : '');
  if (w) h = [RED, BLACK, ...SIGNAL].map(c => `<button class="sw" data-c="${c}" aria-label="Wire colour ${c}" style="background:${c}"></button>`).join('') + '<button data-c="">Auto colour</button>' + (w.m ? '<button data-act="auto">Auto path</button>' : '');
  if (p) {
    const d = DEF[p.t]; h = `<b>${d.name}</b>`; if (d.vals) h += `<select id="val" aria-label="${d.vals.label}">${d.vals.opts.map(v => `<option value="${v}" ${v === p.v ? 'selected' : ''}>${(d.vals.fmt || String)(v)}</option>`).join('')}</select>`;
    for (const c of d.ctl || []) h += c.text ? `<input id="say" class="say" maxlength="60" placeholder="${c.label}" aria-label="${c.label}" autocomplete="off"><button data-act="say">Send</button>` : c.toggle ? `<span class="seg3">${c.toggle.map((t, i) => `<button data-k="${c.k}" data-v="${i}" aria-pressed="${p.c[c.k] === i}">${t}</button>`).join('')}</span>` : c.list ? `<label for="c-${c.k}">${c.label}<select id="c-${c.k}" data-k="${c.k}">${c.list.map(v => `<option value="${v}" ${v === p.c[c.k] ? 'selected' : ''}>${c.unit(v)}</option>`).join('')}</select></label>` : `<label for="c-${c.k}">${c.label}<input type="range" id="c-${c.k}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${p.c[c.k]}"><output>${p.c[c.k]} ${c.unit}</output></label>`;
    if (!d.big) h += '<button data-act="rot">Rotate</button>'; for (const [k, s] of d.acts || []) h += `<button data-act="do" data-do="${k}">${s}</button>`; if (d.demo) h += '<button data-act="demo" title="Wires it to the Uno and loads a sketch for it">Example</button>'; if (!d.brain) h += DUP; h += `<span class="live" id="live">${reading(p)}</span>`
  } b.innerHTML = h + DEL;
}
const HELP = 'Click two pins to run a wire. Drag on the mat to select with a box. Right-drag to move around, scroll to zoom.', HELPWIRE = 'Click a pin to connect, or an empty spot to leave the wire there and carry on later. Esc cancels.';
function refresh() { indexPins(); check(); if (sim.on) rebuild(); render(); showNotes(); learn(); inspector(); tip(); if (tab === 'measure') measure(); if (page === 'sch') Schematic.show(); if (page === 'pcb') Pcb.show(); if (page === 'd3') View3D.show(); save() }

/* ---------- Editing ---------- */
const touching = ids => S.wires.filter(w => ids.has(w.a.split(':')[0]) || ids.has(w.b.split(':')[0]));
function crossing(ids) { const boxes = S.parts.filter(p => ids.has(p.id) && p.t !== 'bb' && p.t !== 'uno').map(bodyOf); return S.wires.filter(w => !w.m && (w.cells || []).some(c => boxes.some(b => inBox(b, (c % GX) / 2, ((c / GX) | 0) / 2)))) }
const joined = (a, b, but) => a === b || S.wires.some(w => w !== but && ((w.a === a && w.b === b) || (w.a === b && w.b === a)));
/* re: the wire being changed, if any. cells: the path to keep, when it was drawn in more than one go */
function addWire(a, b, re, cells) {
  if (joined(a, b, re)) { if (a !== b) toast('Those two pins are already connected.'); return } const k = re && re.a === a ? 'b' : 'a'; if (re && re[k] === b) return; const before = pack(), w = re || { id: 'w' + S.n++, a, b, s: S.sig++ };
  if (re) { re[k] = b; if (!isLoose(re)) delete re.e; delete re.m; sel = re.id } else S.wires.push(w); if (cells) w.m = simplify(corners(cells)); reroute([w]); commit(before);
}
/* Leave the wire being drawn with its end on the mat, to carry on with later */
function parkWire(d) { const before = pack(), w = d.re || { id: 'w' + S.n++, s: S.sig++ }; if (!d.re) S.wires.push(w); w.a = d.a; w.b = '@' + w.id; w.e = [d.q.x, d.q.y]; w.m = simplify(corners(d.cells)); reroute([w]); commit(before) }
/* Two loose ends meet: the wires become one */
function joinWire(d, o) { if (joined(d.a, o.a, d.re)) return toast('Those two pins are already connected.'); const before = pack(), w = d.re || { ...o }, m = simplify(corners([...d.cells, ...[...o.cells].reverse().slice(1)])); S.wires = S.wires.filter(x => x !== o && x !== w); S.wires.push(w); w.a = d.a; w.b = o.a; w.m = m; delete w.e; reroute([w]); commit(before) }
function remove() {
  const ids = new Set(chosen()); if (!ids.size) return; const before = pack(), gone = w => ids.has(w.id) || ids.has(w.a.split(':')[0]) || ids.has(w.b.split(':')[0]); vanish([...ids, ...S.wires.filter(gone).map(w => w.id)]);
  S.wires = S.wires.filter(w => !gone(w)); S.parts = S.parts.filter(p => !ids.has(p.id)); if (S.pr && Object.values(S.pr).some(k => k && ids.has(k.split(':')[0]))) S.pr = null; choose([]); hover = null; commit(before);
}
function rotate() { const p = part(sel); if (!p || DEF[p.t].big) return; smoothly(() => { const before = pack(); p.r = (p.r + 1) % 4; clampPart(p); const ids = new Set([p.id]); reroute([...touching(ids), ...crossing(ids)]); commit(before) }, 200) }
function boxOf(p) { const t = bodyOf(p), q = pinsOf(p); return [Math.min(t[0], ...q.map(q => q.x)), Math.min(t[1], ...q.map(q => q.y)), Math.max(t[2], ...q.map(q => q.x)), Math.max(t[3], ...q.map(q => q.y))] }
function clampPart(p) { const b = boxOf(p); if (b[0] < 1) p.x += Math.ceil(1 - b[0]); if (b[1] < 1) p.y += Math.ceil(1 - b[1]); if (b[2] > WX - 1) p.x -= Math.ceil(b[2] - WX + 1); if (b[3] > WY - 1) p.y -= Math.ceil(b[3] - WY + 1) }
/* An empty place on the mat for a new part, near what is already there */
function freeSpot(p) { const boxes = S.parts.map(boxOf), [x0, y0, x1, y1] = bounds(), cx = (x0 + x1) / 2; let best = null, m = 1e9; for (let y = 1; y < WY - 1; y++)for (let x = 1; x < WX - 1; x++) { p.x = x; p.y = y; const b = boxOf(p); if (b[0] < 1 || b[1] < 1 || b[2] > WX - 1 || b[3] > WY - 1) continue; const d = Math.abs((b[0] + b[2]) / 2 - cx) * .7 + Math.abs(b[1] - y1 + 1) * 1.6; if (d < m && !boxes.some(q => b[0] < q[2] + 1 && b[2] > q[0] - 1 && b[1] < q[3] + 1.5 && b[3] > q[1] - 1.5)) { m = d; best = [x, y] } } if (best)[p.x, p.y] = best }
const bounds = () => { if (!S.parts.length) return [20, 10, 60, 30]; const b = S.parts.map(boxOf); return [Math.min(...b.map(q => q[0])), Math.min(...b.map(q => q[1])), Math.max(...b.map(q => q[2])), Math.max(...b.map(q => q[3]))] };

/* ---------- Parts drawer ---------- */
/* [short name, heading, the part whose picture stands for it] */
const CATS = [['Basics', 'Basics', 'led'], ['Boards', 'Boards', 'uno'], ['Transistors', 'Diodes and transistors', 'npn'], ['Controls', 'Buttons and controls', 'pot'], ['Sensors', 'Sensors', 'sonar'], ['Displays', 'Lights and displays', 'lcd'], ['Wireless', 'Wireless and storage', 'gps'], ['Motors', 'Motors and sound', 'servo'], ['Power', 'Power and signals', 'bat'], ['Chips', 'Chips', 'ic']], icon = t => { const p = newPart(t, 0, 0, 'i'), d = DEF[t], b = boxOf(p), w = (b[2] - b[0] + .6) * P, h = (b[3] - b[1] + .6) * P; return `<svg viewBox="${(b[0] - .3) * P} ${(b[1] - .3) * P} ${w} ${h}" aria-hidden="true">${d.draw(p, {}).replace(/<text.*?<\/text>/g, t === 'res' || !d.big ? '' : '$&')}</svg>` };
function drawer(q = '') {
  q = q.trim().toLowerCase(); const ok = t => { const d = DEF[t]; return !q || q.split(/\s+/).every(w => (d.name + ' ' + d.tags + ' ' + d.about + ' ' + d.cat).toLowerCase().includes(w)) }; const l = Object.keys(DEF).filter(ok);
  $('parts').innerHTML = CATS.map(([c, name]) => { const k = l.filter(t => DEF[t].cat === c); return k.length ? `<h2 id="c-${c}">${name}</h2>` + k.map(t => `<button class="part" data-add="${t}" title="${esc(DEF[t].about)}">${icon(t)}<span>${DEF[t].name}</span></button>`).join('') : '' }).join('') || '<p class="mute">No part matches. Try what it does, like “distance” or “sound”.</p>';
}
$('find').addEventListener('input', e => { drawer(e.target.value); $('parts').scrollTo(0, 0); spy() });
/* The category bar jumps to a section, and shows which one you are looking at */
$('cats').innerHTML = CATS.map(([c, name, t]) => `<button data-cat="${c}" title="${name}">${icon(t)}<span>${c}</span></button>`).join('');
const wide = () => getComputedStyle($('parts')).display === 'flex', headAt = h => wide() ? h.nextElementSibling.offsetLeft : h.nextElementSibling.offsetTop - h.offsetHeight - 6;
let jumping = 0;
function spy() { if (jumping) return; const l = $('parts'), at = wide() ? l.scrollLeft : l.scrollTop, end = wide() ? l.scrollLeft + l.clientWidth >= l.scrollWidth - 2 : l.scrollTop + l.clientHeight >= l.scrollHeight - 2, h = [...l.querySelectorAll('h2')]; let on = h[0]; for (const q of h) if (headAt(q) <= at + 60) on = q; if (end && at > 0) on = h[h.length - 1]; light(on?.id.slice(2)) }
const light = c => { for (const b of $('cats').children) { const on = b.dataset.cat === c; if (on && b.getAttribute('aria-current') !== 'true' && wide()) $('cats').scrollTo({ left: b.offsetLeft - $('cats').offsetLeft - 60, behavior: 'smooth' }); b.setAttribute('aria-current', on) } };
$('parts').addEventListener('scroll', spy, { passive: true });
$('cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ($('find').value) { $('find').value = ''; drawer() } const h = $('c-' + b.dataset.cat), y = headAt(h); clearTimeout(jumping); jumping = setTimeout(() => { jumping = 0 }, 700); light(b.dataset.cat); $('parts').scrollTo({ [wide() ? 'left' : 'top']: y, behavior: calm.matches ? 'auto' : 'smooth' }) };
/* Both side panels can be made wider or narrower */
for (const [id, k, dir, min, max] of [['dragL', '--left', 1, 250, 560], ['dragR', '--right', -1, 300, 680]]) {
  const g = $(id), size = v => { v = Math.round(Math.max(min, Math.min(max, innerWidth * .45, v))); document.documentElement.style.setProperty(k, v + 'px'); return v }, box = dir > 0 ? $('drawer') : $('side'); const saved = +store.get('wireitup' + k); if (saved) size(saved);
  g.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); const x = e.clientX, w = box.offsetWidth; let v = w; const mv = e => { v = size(w + (e.clientX - x) * dir) }, up = () => { g.removeEventListener('pointermove', mv); store.set('wireitup' + k, v) }; g.addEventListener('pointermove', mv); g.addEventListener('lostpointercapture', up, { once: true }) });
  g.addEventListener('dblclick', () => { document.documentElement.style.removeProperty(k); store.set('wireitup' + k, '') }); g.addEventListener('keydown', e => { const s = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (s) { e.preventDefault(); e.stopPropagation(); store.set('wireitup' + k, size(box.offsetWidth + s * 20 * dir)) } });
}

/* ---------- Examples: wire a module to the Uno and load a sketch for it ---------- */
function example(p) {
  const d = DEF[p.t], s = structuredClone(S), code = S.code; S.wires = S.wires.filter(w => !w.a.startsWith(p.id + ':') && !w.b.startsWith(p.id + ':')); let u = uno(); const add = (t, x, y, v) => { const q = newPart(t, 0, 0, 'p' + S.n++); freeSpot(q); if (x !== undefined) { const at = { ...q, x, y }; clampPart(at); if (!S.parts.some(o => !!DEF[o.t].big && overlap(boxOf(o), boxOf(at)))) Object.assign(q, { x: at.x, y: at.y }) } if (v !== undefined) q.v = v; S.parts.push(q); indexPins(); return q };
  if (!u) { const b = bodyOf(p); u = p.y > 19 ? add('uno', Math.round((b[0] + b[2]) / 2 - 10.5), p.y - 19) : add('uno') } indexPins(); // above the module, so the power pins face it
  const f = connect(new Set()), taken = new Set(), used = k => { const r = f(k); return taken.has(k) || [...pinMap.values()].some(q => q.key !== k && q.p.id !== u.id && f(q.key) === r) }, U = n => u.id + ':' + n, wire = (a, b) => S.wires.push({ id: 'w' + S.n++, a, b, s: S.sig++ }), got = {}, gnd = ['GND1', 'GND2', 'GND3'].filter(n => pinMap.has(U(n))).sort((a, b) => S.wires.filter(w => w.a === U(a) || w.b === U(a)).length - S.wires.filter(w => w.a === U(b) || w.b === U(b)).length)[0];
  const list = { D: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(n => 'D' + n), P: [9, 10, 11, 6, 5, 3].map(n => 'D' + n), A: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] };
  for (const [n, want] of Object.entries(d.demo.w)) { let to = want; if (want === 'GND') to = gnd; else if (/^[DPA]\d/.test(want) && !(d.i2c || p.t === 'lcd' || d.spi && /^D1[0123]$/.test(want))) { const l = list[want[0]], first = 'P' === want[0] ? 'D' + want.slice(1) : want; to = !used(U(first)) ? first : l.find(q => !used(U(q))) || first } taken.add(U(to)); got[n] = to[0] === 'D' ? to.slice(1) : to; wire(U(to), p.id + ':' + n) }
  const more = {}; for (const m of d.demo.more || []) more[m.id] = add(m.t, p.x + m.at[0], p.y + m.at[1], m.v); for (const [a, b] of d.demo.wires || []) { const [id, n] = b.split(':'); wire(p.id + ':' + a, more[id].id + ':' + n) } for (const l of d.demo.extra || []) wire(...l.map(k => { const [id, n] = k.split(':'); return more[id].id + ':' + n }))
  const o = S, text = d.demo.code.replace(/\{(\+?\w+)\}/g, (m, n) => got[n] ?? m); S = s; S.code = code; swapIn(o, text); toast('Ready to power on. Undo brings back what you had.', 4000); setTab('code');
}
const overlap = (a, b, m = .6) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;

/* ---------- Views, tabs, keys ---------- */
function go(p) { page = p; for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.view === p); $('cv').style.display = p === 'build' ? 'block' : 'none'; $('alt').hidden = p === 'build'; $('vbar').innerHTML = ''; $('tidy').hidden = $('boxsel').hidden = p !== 'build'; if (p !== 'd3') View3D.hide(); inspector(); tip(); $('help').textContent = { build: HELP, sch: 'Drag a symbol to move it. The schematic always matches your wiring.', pcb: 'Drag a part to move it, and the copper is routed again. Click a part and press R to rotate it.', d3: 'Drag to look around. Scroll or pinch to zoom.' }[p]; if (p === 'sch') Schematic.show(true); if (p === 'pcb') Pcb.show(true); if (p === 'd3') View3D.show(true); if (p === 'build') { render(); fit(true) } }
function setTab(t) { tab = t; for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === t), b.setAttribute('aria-pressed', b.dataset.tab === t); for (const k of ['learn', 'code', 'measure', 'tools']) $('p-' + k).hidden = k !== t; if (t === 'measure') measure(); if (t === 'learn') learn(); if (t === 'code') { paintCode(); const o = $('sout'); o.scrollTop = o.scrollHeight } render(); store.set('wireitup-tab', t) }
$('views').onclick = e => { const v = e.target.dataset.view; if (v) go(v) }; $('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) setTab(t) };
$('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
$('tidy').onclick = () => { const f = shot(), before = pack(), was = JSON.stringify(S.wires); S.wires.forEach(w => { delete w.m }); reroute(S.wires); reroute(S.wires); if (JSON.stringify(S.wires) !== was) { commit(before); settle(f, 320) } };
$('boxsel').onclick = () => { boxMode = !boxMode; $('boxsel').setAttribute('aria-pressed', boxMode) };
function autoPath() { const w = S.wires.find(w => w.id === sel); if (!w || !w.m) return; smoothly(() => { const before = pack(); delete w.m; reroute([w]); commit(before) }, 260) }
$('zi').onclick = () => zoom(1.25); $('zo').onclick = () => zoom(.8); $('fit').onclick = () => fit(); $('run').onclick = $('rerun').onclick = e => { if (sim.on && e.currentTarget.id === 'run') stop(); else start() };
$('ins').addEventListener('click', e => { const b = e.target.closest('button'), p = part(sel); if (!b) return; if (b.dataset.act === 'rot') rotate(); else if (b.dataset.act === 'demo') example(p); else if (b.dataset.act === 'do') DEF[p.t].act(p, b.dataset.do); else if (b.dataset.act === 'say') { DEF[p.t].say(p, $('say').value); $('say').value = ''; $('say').focus() } else if (b.dataset.act === 'dup') duplicate(); else if (b.dataset.act === 'del') remove(); else if (b.dataset.act === 'auto') autoPath(); else if (b.dataset.k) { const before = pack(); p.c[b.dataset.k] = +b.dataset.v; commit(before) } else if ('c' in b.dataset) { const before = pack(); S.wires.find(w => w.id === sel).c = b.dataset.c || undefined; commit(before) } });
$('ins').addEventListener('keydown', e => { if (e.target.id === 'say' && e.key === 'Enter') { e.preventDefault(); $('ins').querySelector('[data-act=say]').click() } });
$('ins').addEventListener('input', e => { const k = e.target.dataset.k, p = part(sel); if (!k) return; if (!S.hold) S.hold = pack(); p.c[k] = +e.target.value; if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value + ' ' + DEF[p.t].ctl.find(c => c.k === k).unit; rebuild(); cache[p.id] = ''; if (!sim.on) render(); else paint(); if (proj?.kind === 'lab' && tab === 'learn') learn(); else plotsPaint() });
$('ins').addEventListener('change', e => { const p = part(sel); if (e.target.id === 'val') { const before = pack(), o = DEF[p.t].vals.opts; p.v = o.find(v => String(v) === e.target.value); sim.burnt.delete(p.id); commit(before) } else if (S.hold) { const h = S.hold; delete S.hold; past.push({ s: h }); future = []; check(); showNotes(); $('undo').disabled = false; save() } });
$('msg').addEventListener('click', e => { const b = e.target.closest('[data-sel]'); if (!b || !b.dataset.sel) return; if (b.dataset.sel === '#code') return setTab('code'); if (page !== 'build') go('build'); choose([b.dataset.sel]); marks(); inspector() });
addEventListener('keydown', e => {
  if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName) || $('dlg').open) return; const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey; if (m && k === 'z') { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future) } else if (m && k === 'y') { e.preventDefault(); step(future, past) } else if (m && page === 'build' && 'acxvd'.includes(k) && k.length === 1) {
    if (k === 'a') { e.preventDefault(); choose([...S.parts, ...S.wires].map(q => q.id)); marks(); inspector() } else if (k === 'd') { e.preventDefault(); duplicate() } else if (k === 'v') { if (clip) { e.preventDefault(); paste() } } else if (chosen().some(i => part(i))) { e.preventDefault(); copyOut(); if (k === 'x') remove(); else toast('Copied. Press Ctrl+V to paste.', 1800) } return
  } else if (m) return;
  if (page === 'pcb' && k === 'r') return Pcb.rotate(); if (page !== 'build') return; if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); space = true; if (!drag && !band && !slip) cv.style.cursor = 'grab' } else if (k === 'delete' || k === 'backspace') { e.preventDefault(); remove() } else if (k === 'r') rotate(); else if (k.startsWith('arrow') && chosen().some(i => part(i)) && e.target.getAttribute?.('role') !== 'tab') { e.preventDefault(); nudge(k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0, k === 'arrowdown' ? 1 : k === 'arrowup' ? -1 : 0) } else if (k === 'escape') { if (drag?.moved) return cancelDrag(); probing = null; draw = null; choose([]); hover = null; if (band) { band = null; $('band').className = '' } if (boxMode) $('boxsel').click(); marks(); inspector(); tip(); measure() }
});

/* ---------- Code editor ---------- */
const src = $('src'), WORDS = { k: new Set('void int long float double bool boolean char byte String unsigned signed const static volatile struct enum if else for while do switch case default break continue return true false word uint8_t uint16_t uint32_t int8_t int16_t int32_t size_t'.split(' ')), f: new Set([...Object.keys(BUILTIN), 'Serial', 'delay', 'delayMicroseconds', 'pulseIn', 'min', 'max', 'abs', 'constrain', 'setup', 'loop', 'Servo', 'LiquidCrystal_I2C', 'DHT', 'attachInterrupt']) };
let errLine = 0, codeT = 0;
function paintCode() {
  const s = src.value, out = s.replace(/(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])'?)|(^[ \t]*#[^\n]*)|(\b\d[\w.]*)|([A-Za-z_]\w*)|([&<>])/gm, (m, c, q, d, n, w, x) => c ? c.split('\n').map(l => `<span class="c">${esc(l)}</span>`).join('\n') : q ? `<span class="s">${esc(q)}</span>` : d ? `<span class="f">${esc(d)}</span>` : n ? `<span class="n">${n}</span>` : w ? WORDS.k.has(w) ? `<span class="k">${w}</span>` : WORDS.f.has(w) ? `<span class="f">${w}</span>` : w in CONST ? `<span class="n">${w}</span>` : w : esc(x));
  const L = out.split('\n'); if (errLine && L[errLine - 1] !== undefined) L[errLine - 1] = `<span class="e">${L[errLine - 1] || ' '}</span>`; $('hl').innerHTML = L.join('\n').replace(/(<span class="e">.*?<\/span>)\n/, '$1\n') + '\n'; $('nums').innerHTML = L.map((_, i) => i + 1 === errLine ? `<b>${i + 1}</b>` : i + 1).join('\n') + '\n'; syncCode();
}
const syncCode = () => { $('hl').scrollTop = $('nums').scrollTop = src.scrollTop; $('hl').scrollLeft = src.scrollLeft };
function showError(e, run) { errLine = e.line; $('cstat').className = 'bad'; $('cstat').textContent = `Line ${e.line}: ${e.message}${run ? ' The sketch has stopped.' : ''}`; paintCode(); const y = (e.line - 1) * 20; if (y < src.scrollTop || y > src.scrollTop + src.clientHeight - 40) src.scrollTop = Math.max(0, y - 60) }
function testCode() { codeInfo = inspectSketch(S.code || BLANK); if (codeInfo.error) showError(codeInfo.error); else { errLine = 0; $('cstat').className = uno() ? 'ok' : 'mute'; $('cstat').textContent = uno() ? sim.on && sim.sk && sim.src !== S.code ? 'Changed. Press Run code to use it.' : 'No mistakes found in the code.' : 'Add an Uno board to run code.'; paintCode() } }
function showCode() { src.value = S.code; errLine = 0; testCode(); src.scrollTop = 0; syncCode() }
src.addEventListener('input', () => { S.code = src.value; errLine = 0; paintCode(); clearTimeout(codeT); codeT = setTimeout(() => { testCode(); check(); showNotes(); learn(); save() }, 500) });
src.addEventListener('scroll', syncCode);
src.addEventListener('keydown', e => {
  const ins = t => { document.execCommand('insertText', false, t) || (src.setRangeText(t, src.selectionStart, src.selectionEnd, 'end'), src.dispatchEvent(new Event('input'))) }, a = src.selectionStart, line = src.value.slice(src.value.lastIndexOf('\n', a - 1) + 1, a);
  if (e.key === 'Escape') { src.blur(); return } if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); start() } else if (e.key === 'Tab' && !e.shiftKey && src.selectionStart === src.selectionEnd) { e.preventDefault(); ins('  ') } else if (e.key === 'Enter') { e.preventDefault(); const pad = line.match(/^\s*/)[0]; ins('\n' + pad + (/\{\s*$/.test(line) ? '  ' : '')) } else if (e.key === '}' && /^\s+$/.test(line) && src.selectionStart === src.selectionEnd) { e.preventDefault(); src.setSelectionRange(a - Math.min(2, line.length), a); ins('}') }
});
$('sform').onsubmit = e => { e.preventDefault(); if (!sim.sk) return toast('Power on first.'); for (const c of $('sin').value + '\n') if (sim.sk.rx.length < 64) sim.sk.rx.push(c.charCodeAt(0) & 255); $('sin').value = '' };
$('sclr').onclick = () => { if (sim.sk) sim.sk.out = ''; sim.sout = ''; $('sout').textContent = '' }; $('plot').onclick = e => { const on = plotOff(); $('splot').toggleAttribute('hidden', !on); $('sout').hidden = on; e.target.setAttribute('aria-pressed', on); serialPaint(true) };
const plotOff = () => $('splot').hasAttribute('hidden');
function serialPaint(force) {
  if (!sim.sk || tab !== 'code') return; const s = sim.sk.out; if (s === sim.sout && !force) return; sim.sout = s;
  if (plotOff()) { const o = $('sout'), end = o.scrollHeight - o.scrollTop - o.clientHeight < 40; o.textContent = s; if (end) o.scrollTop = o.scrollHeight; return }
  const rows = s.split('\n').slice(0, -1).slice(-200).map(l => (l.match(/-?\d+(\.\d+)?/g) || []).map(Number)).filter(r => r.length), n = Math.min(4, Math.max(0, ...rows.map(r => r.length))), v = $('splot'), W = v.clientWidth || 300, H = v.clientHeight || 120; if (rows.length < 2) { v.innerHTML = `<text x="12" y="26" font-size="14" fill="#cfe8df" ${FONT}>Print numbers with Serial.println() to plot them.</text>`; return }
  const all = rows.flat(), hi = Math.max(...all), lo = Math.min(...all), sp = hi - lo || 1; v.setAttribute('viewBox', `0 0 ${W} ${H}`); v.innerHTML = range(n).map(k => `<path d="M${rows.map((r, i) => r[k] === undefined ? null : `${(i * (W - 20) / (rows.length - 1) + 10).toFixed(1)} ${(H - 12 - (r[k] - lo) / sp * (H - 24)).toFixed(1)}`).filter(Boolean).join('L')}" fill="none" stroke="${['#ffe14d', '#79d3f2', '#ff9bd0', '#8fe0ae'][k]}" stroke-width="2"/>`).join('') + `<text x="8" y="16" font-size="13" fill="#a9cfc2" ${FONT}>${hi}</text><text x="8" y="${H - 4}" font-size="13" fill="#a9cfc2" ${FONT}>${lo}</text>`;
}

/* ---------- Measuring ---------- */
const volts = v => { v = Math.abs(v) < .0005 ? 0 : v; return Math.abs(v) < .1 && v ? (v * 1000).toFixed(0) + ' mV' : v.toFixed(2) + ' V' };
let meter = 'V', tdiv = 0, vdiv = 0, couple = false, xy = false; const TD = [.002, .005, .01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500], tdName = t => t < 1 ? +(t * 1000).toPrecision(3) + ' µs' : t + ' ms', bench = {};
/* A time scale that fits about three waves of the generator or the mains on the screen */
const autoTd = () => { const g = kind('gen')[0], f = g ? g.c.f : kind('tr').length || kind('trct').length ? HZ : 0; return f ? TD.find(t => t * 10 * f >= 2500) || 500 : 5 };
/* Pick out one screen of the recording, lined up on a rising edge. Returns [[time in divisions, volts] …], with the second channel in .z */
function trace(td = tdiv || autoTd()) {
  const r = sim.rec; if (!sim.on || !r || !r.ok || r.T.length < 2) return null; const W = td * 1e4, { T, Y, Z } = r, n = T.length, end = T[n - 1]; let i0 = n - 1; while (i0 > 0 && T[i0] > end - 2.2 * W) i0--;
  let hi = -1e9, lo = 1e9; for (let i = i0; i < n; i++) { if (Y[i] > hi) hi = Y[i]; if (Y[i] < lo) lo = Y[i] } const m = (hi + lo) / 2, wavy = hi - lo > .002, cross = i => Y[i] === Y[i - 1] ? T[i] : T[i - 1] + (T[i] - T[i - 1]) * (m - Y[i - 1]) / (Y[i] - Y[i - 1]); let t0 = end - W; if (wavy && td < 50) for (let i = n - 1; i > i0; i--)if (T[i] <= end - W && Y[i] >= m && Y[i - 1] < m) { t0 = cross(i); break }
  let hz = 0; if (wavy) { let armed = false, first = 0, last = 0, k = 0; for (let i = i0 + 1; i < n; i++) { if (Y[i] < m - (hi - lo) * .15) armed = true; if (armed && Y[i] >= m) { armed = false; last = cross(i); if (!k++) first = last } } if (k > 1) hz = (k - 1) / (last - first) * 1e6 }
  const out = [], z = [], two = r.c !== undefined, skip = Math.max(1, Math.floor((n - i0) / 3000)), jump = (hi - lo) / 60 || .05; let mx = -1e9, mn = 1e9, zx = -1e9, zn = 1e9, s = 0, sz = 0, d = 0; for (let i = i0; i < n; i++) { if (T[i] < t0 - (T[i + 1] - T[i] || 0) || T[i] > t0 + W) continue; if (i > i0 && T[i] >= t0) { const w = T[i] - T[i - 1]; s += (Y[i] + Y[i - 1]) / 2 * w; sz += (Z[i] + Z[i - 1]) / 2 * w; d += w } mx = Math.max(mx, Y[i]); mn = Math.min(mn, Y[i]); zx = Math.max(zx, Z[i]); zn = Math.min(zn, Z[i]); if (i % skip === 0 || out.length < 2 || Math.abs(Y[i] - out[out.length - 1][1]) > jump) { const x = (T[i] - t0) / W * 10; out.push([x, Y[i]]); if (two) z.push([x, Z[i]]) } }
  if (!out.length) return null; Object.assign(out, { max: mx, min: mn, avg: d ? s / d : mx, td, hz }); if (two) { out.z = z; Object.assign(z, { max: zx, min: zn, avg: d ? sz / d : zx }) } if (couple) for (const q of two ? [out, z] : [out]) { q.forEach(p => { p[1] -= q.avg }); q.max -= q.avg; q.min -= q.avg; q.mid = q.avg } return out;
}
const VDIV = [.002, .005, .01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 50], perSquare = v => (v < 1 ? +(v * 1000).toPrecision(3) + ' mV' : v + ' V');
function scopeSVG(d, note, g, td = tdiv || autoTd()) {
  const z = d?.z, size = q => q ? Math.max(Math.abs(q.max), Math.abs(q.min)) : 0, neg = [d, z, g].some(q => q && q.min < -.08 * (q.max - q.min) - .0005 && q.min < 0), rows = neg ? 3.7 : 6.6, y0 = neg ? 100 : 180, fit = v => vdiv || VDIV.find(x => Math.max(couple ? .004 : .05, v) <= x * rows) || 100, dv = fit(Math.max(size(d), size(g))), dz = fit(size(z));
  const y = (v, k) => Math.max(-20, Math.min(220, y0 - v / k * 25)).toFixed(1), line = (a, k) => 'M' + a.map(([x, v]) => (x * 32).toFixed(1) + ' ' + y(v, k)).join('L'), t = (x, s, a, dx = 0) => `<text x="${x + dx}" y="195" text-anchor="${a}" font-size="12" fill="${FAINT}" ${FONT}>${s}</text>`, key = (x, c) => `<path d="M${x} 191h12" stroke="${c}" stroke-width="2.5"/>`;
  const grid = `<path d="${range(9).map(i => `M${(i + 1) * 32} 0V200`).join('')}${range(8).map(i => `M0 ${y0 % 25 + i * 25}H320`).join('')}" stroke="${GRID}"/><path d="M0 ${y0}H320" stroke="${AXIS}"/>`, say = note ? `<text x="160" y="84" text-anchor="middle" font-size="14" fill="#cfe8df" ${FONT}>${note}</text>` : '';
  if (xy && z && d) { const n = Math.min(d.length, z.length), X = v => (160 + v / dz * 32).toFixed(1); return `<path d="${range(9).map(i => `M${(i + 1) * 32} 0V200`).join('')}${range(8).map(i => `M0 ${i * 25}H320`).join('')}" stroke="${GRID}"/><path d="M0 100H320M160 0V200" stroke="${AXIS}"/><path d="M${range(n).map(i => X(z[i][1]) + ' ' + Math.max(-20, Math.min(220, 100 - d[i][1] / fit(size(d) * 6.6 / 3.7) * 25)).toFixed(1)).join('L')}" fill="none" stroke="${CH1}" stroke-width="2.5" stroke-linejoin="round"/>` + t(8, 'Up: probe 1, ' + perSquare(fit(size(d) * 6.6 / 3.7)), 'start') + t(312, 'Across: probe 2, ' + perSquare(dz), 'end') }
  return grid + (g && d && g.td === d.td ? `<path d="${line(g, dv)}" fill="none" stroke="#6f8f86" stroke-width="1.5" stroke-dasharray="4 3"/>` : '') + (z ? `<path d="${line(z, dz)}" fill="none" stroke="${CH2}" stroke-width="2.2" stroke-linejoin="round"/>` : '') + (d ? `<path d="${line(d, dv)}" fill="none" stroke="${CH1}" stroke-width="2.5" stroke-linejoin="round"/>` : '') + say + (z ? key(8, CH1) + t(24, '1: ' + perSquare(dv), 'start') + key(98, CH2) + t(114, '2: ' + perSquare(dz), 'start') + t(312, tdName(td) + ' per square', 'end') : t(8, perSquare(dv) + ' per square', 'start') + t(312, tdName(td) + ' per square', 'end'));
}
const scopeNote = d => !S.pr?.r || !S.pr?.k ? 'Place both probes on pins' : !sim.on ? 'Power is off' : !sim.rec?.ok ? 'A probe isn’t touching a powered part' : !d ? 'Waiting for a signal' : '';
const stats = d => { const z = d?.z, sh = q => (q?.mid || 0), l = [['Highest', d && volts(d.max + sh(d))], ['Average', d && volts(d.avg)], ['Top to bottom', d && volts(d.max - d.min)]]; if (d?.hz) l.push(['Frequency', siHz(d.hz)]); if (z) { l.push(['Probe 2, top to bottom', volts(z.max - z.min)]); if (z.max - z.min > .0005) l.push(['Probe 1 ÷ probe 2', '×' + +((d.max - d.min) / (z.max - z.min)).toPrecision(3)]) } return l.map(([n, v]) => `<div><b>${v ?? '–'}</b>${n}</div>`).join('') };
const probeRow = () => `<div class="row">${[['r', '+ probe'], ['k', '− probe'], ['r2', S.pr?.r2 ? 'probe 2' : '2nd probe']].map(([k, n]) => `<button data-pr="${k}" aria-pressed="${probing === k}">${probing === k ? 'Click a pin…' : (k === 'r2' && !S.pr?.r2 ? 'Add ' : 'Move ') + n}</button>`).join('')}${S.pr?.r2 ? '<button data-pr="off2" aria-label="Remove the second probe">Remove 2</button>' : ''}</div>`;
const slowNote = () => sim.on && sim.rate < .6 ? `Slowed down about ${Math.max(2, Math.round(1 / Math.max(.0001, sim.rate)))}× so every wave can be worked out.` : '';
function measure() {
  if (tab !== 'measure') return; const act = document.activeElement?.id;
  $('p-measure').innerHTML = `<div class="meter"><output id="mval">–</output><p id="mnote"></p></div>
  <div class="row"><span class="seg3" style="flex:1"><button data-m="V" aria-pressed="${meter === 'V'}">Volts</button><button data-m="R" aria-pressed="${meter === 'R'}">Ohms</button><button data-m="A" aria-pressed="${meter === 'A'}">Current</button></span></div>${probeRow()}
  <h3>Oscilloscope</h3><svg id="mscope" class="scope" viewBox="0 0 320 200" role="img" aria-label="Oscilloscope"></svg><div class="read" id="mread"></div><p class="mute" id="mrate"></p>
  <div class="calc"><label>Time per square<select id="tdiv"><option value="0">Auto</option>${TD.map(t => `<option value="${t}" ${t === tdiv ? 'selected' : ''}>${tdName(t)}</option>`).join('')}</select></label><label>Volts per square<select id="vdiv"><option value="0">Auto</option>${VDIV.map(t => `<option value="${t}" ${t === vdiv ? 'selected' : ''}>${perSquare(t)}</option>`).join('')}</select></label></div>
  <div class="chk"><label><input type="checkbox" id="ocouple" ${couple ? 'checked' : ''}>AC coupling: hide the steady part of the signal</label><label><input type="checkbox" id="oxy" ${xy ? 'checked' : ''} ${S.pr?.r2 ? '' : 'disabled'}>X-Y: plot probe 1 against probe 2</label></div>
  <details data-bench="sweep" ${bench.sweep ? 'open' : ''}><summary>Frequency sweep</summary><p class="mute">How much of the signal generator’s voltage reaches the probes, at every frequency.</p><div data-box="sweep">${sweepBox()}</div></details>
  <details data-bench="curve" ${bench.curve ? 'open' : ''}><summary>I-V curve</summary><p class="mute">Sweeps a supply and plots the current through a part.</p>${supplies().length && traced().length ? curvePick() : ''}<div data-box="curve">${curveBox()}</div></details>
  ${kind('lled').length ? `<details data-bench="logic" ${bench.logic !== false ? 'open' : ''}><summary>Logic analyzer</summary>${digBox()}</details>` : ''}
  <h3>On the workbench</h3><div class="chk"><label><input type="checkbox" id="oflow" ${sim.flow ? 'checked' : ''}>Show current moving</label><label><input type="checkbox" id="omute" ${mute ? 'checked' : ''}>Mute buzzers</label></div><p class="mute">The moving dots show current from + to −. Faster dots mean more current. Click a part while the power is on to see its volts and milliamps.</p>`; measurePaint(); plotsPaint(); if (act && $(act)) $(act).focus();
}
function measurePaint() {
  if (tab !== 'measure' || !$('mval')) return; const r = sim.rec, d = trace(); let v = '–', n = '';
  if (meter === 'A') { const p = part(sel), w = S.wires.find(w => w.id === sel), L = p && sim.L[p.id]; if (w && sim.on) { v = (Math.abs(sim.cur.get(w.id) || 0) * 1000).toFixed(2) + ' mA'; n = 'Current in the selected wire' } else if (L) { const ac = L.rms > Math.abs(L.mA) * 1.4 && L.rms > .01; v = (ac ? L.rms : Math.abs(L.mA)).toFixed(2) + ' mA'; n = `Current through the ${DEF[p.t].name}${ac ? ', AC RMS' : ''}` } else n = sim.on ? 'Click a wire or a part to read its current.' : 'Power on, then click a wire or a part.' }
  else if (!S.pr?.r || !S.pr?.k) n = 'Place the + and − probes on two pins.'; else if (meter === 'R') { if (sim.on) n = 'Turn the power off to measure ohms.'; else { const o = measureOhms(S.pr.r, S.pr.k); v = o === Infinity ? 'OL' : o >= 1e6 ? (o / 1e6).toFixed(2) + ' MΩ' : o >= 1e3 ? (o / 1e3).toFixed(2) + ' kΩ' : o.toFixed(1) + ' Ω'; n = o === Infinity ? 'OL means open: there is no path between the probes.' : o < .5 ? 'The probes are connected directly.' : 'Resistance between the probes' } }
  else if (!sim.on) n = 'Power is off.'; else if (!r?.ok) n = 'A probe isn’t touching a powered part.'; else { if (r.span && (r.span > 9e4 || r.keep === undefined)) { const avg = r.sum / r.span; r.keep = [avg, Math.sqrt(Math.max(0, r.sq / r.span - avg * avg))]; r.sum = r.sq = r.span = 0 } if (r.keep) { v = volts(r.keep[0]); n = r.keep[1] > Math.max(.002, Math.abs(r.keep[0]) * .01) ? `DC average. The AC part is ${volts(r.keep[1])} RMS.` : 'Steady DC' } }
  $('mval').textContent = v; $('mnote').textContent = n; $('mscope').innerHTML = scopeSVG(d, scopeNote(d)); $('mread').innerHTML = stats(d); $('mrate').textContent = slowNote(); digPaint();
}
$('p-measure').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { meter = b.dataset.m; measure() } if (b.dataset.pr) setProbe(b.dataset.pr) });
$('p-measure').addEventListener('change', e => { const t = e.target; if (t.id === 'tdiv') tdiv = +t.value; if (t.id === 'vdiv') vdiv = +t.value; if (t.id === 'oflow') sim.flow = t.checked; if (t.id === 'ocouple') couple = t.checked; if (t.id === 'oxy') xy = t.checked; if (t.id === 'omute') { mute = t.checked; store.set('wireitup-mute', mute ? '1' : '0') } measurePaint() });
$('p-measure').addEventListener('toggle', e => { const k = e.target.dataset?.bench; if (k) { bench[k] = e.target.open; if (e.target.open) plotsPaint() } }, true);
const setProbe = k => { if (k === 'off2') { const before = pack(); S.pr = { r: S.pr.r, k: S.pr.k }; probing = null; xy = false; return commit(before) } probing = probing === k ? null : k; if (page !== 'build') go('build'); measure(); learn(); if (probing) toast('Click the pin or hole to touch with this probe.') };
function slowPaint() { serialPaint(); measurePaint(); if (hover) tip(); const l = $('live'), p = part(sel); if (l && p) l.textContent = reading(p); learnPaint(); if (sim.slow > .5 && !sim.told && sim.circ?.max >= 100) { sim.told = 1; toast('This circuit is heavy for this device, so it is running slower than real time.') } }

/* ---------- Learn ---------- */
for (const l of LABS) l.scope = [l.td || 0];
const project = () => proj && (proj.kind === 'lab' ? LABS.find(l => l.id === proj.id) : 0) || proj && PROJECTS.find(p => p.id === (proj.kind === 'fault' ? FAULTS.find(f => f.id === proj.id)?.of : proj.id));
const doneSet = () => new Set(JSON.parse(store.get('wireitup-done') || '[]')), setDone = id => { const d = doneSet(); d.add(id); store.set('wireitup-done', JSON.stringify([...d])) };
function openProject(id, n = 0) { const pj = PROJECTS.find(p => p.id === id); proj = { kind: 'project', id, step: n, done: [] }; ghost = null; if (pj.scope) tdiv = pj.scope[0]; swapIn(buildProject(pj, n), pj.code ? BLANK : undefined); setTab('learn') }
/* An experiment opens finished and running. Its texts can point at parts, and its readings are compared with theory as it runs */
let labNow = null, shelf = store.get('wireitup-shelf') || 'do';
function openLab(id) { const l = LABS.find(l => l.id === id); proj = { kind: 'lab', id }; ghost = null; tdiv = 0; vdiv = 0; couple = !!l.ac; xy = !!l.xy; swapIn(buildLab(l), l.code || BLANK); if (l.curve) curveSet = { step: null, ...l.curve }; setTab('learn'); $('p-learn').scrollTop = 0; start() }
const num3 = v => v === null || v === undefined || !Number.isFinite(v) ? '–' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : Math.abs(v) < 1e-4 ? '0' : +v.toPrecision(3);
const linked = t => esc(t).replace(/\{(\w+)\|([^}]+)\}/g, (m, id, s) => part(id) ? `<button class="lk" data-sel="${id}">${s}</button>` : s);
/* What the logic lights saw lately: the last 24 clock pulses, or the last 10 seconds */
const digSpan = () => { const k = kind('pulser')[0]; return k?.c.run ? 14e6 / k.c.f : 1e7 }, recent = () => { const d = sim.rec?.dig || [], from = (sim.t || 0) - digSpan() * 2; let i = d.length; while (i > 0 && d[i - 1][0] > from) i--; return d.slice(Math.max(0, i - 1)) };
/* The logic analyzer: one line per light, newest on the right */
const digBox = () => `<svg class="scope" id="ldig" viewBox="0 0 320 10" role="img" aria-label="Logic analyzer"></svg><p class="mute" id="ldigsay"></p>`;
function digPaint() {
  const v = $('ldig'); if (!v) return; const l = lampsOf(), names = project()?.names, f = nets, lines = l ? (names ? names[7] === 'Clock' ? [7, 6, 5, 0, 1, 2, 3, 4] : range(8) : range(8).reverse()).filter(i => names ? names[i] : S.wires.some(w => f(w.a) === f(l.id + ':D' + i))) : [], d = recent(), span = digSpan(), end = sim.t || 0, X = t => 62 + Math.max(0, (t - end + span) / span) * 250, H = Math.max(1, lines.length) * 25 + 8; v.setAttribute('viewBox', `0 0 320 ${H}`);
  if (!l || !sim.on || !d.length) { v.innerHTML = `<text x="160" y="${H / 2 + 5}" text-anchor="middle" font-size="13" fill="#cfe8df" ${FONT}>${l ? 'Power is off' : 'Add logic lights to see their signals here'}</text>`; return }
  v.innerHTML = `<path d="${range(11).map(i => `M${62 + i * 25} 0V${H}`).join('')}" stroke="${GRID}"/>` + lines.map((b, k) => { const y0 = k * 25 + 24, up = q => q[1] >> b & 1 ? y0 - 15 : y0; let p = `M${X(d[0][0]).toFixed(1)} ${up(d[0])}`; for (let i = 1; i < d.length; i++) { const x = X(d[i][0]); if (d[i][0] < end - span) { p = `M62 ${up(d[i])}`; continue } if (up(d[i]) !== up(d[i - 1])) p += `H${x.toFixed(1)}V${up(d[i])}` } return `<path d="${p}H312" fill="none" stroke="${CH1}" stroke-width="2"/><text x="56" y="${y0 - 2}" text-anchor="end" font-size="12" fill="#cfe8df" ${FONT}>${names?.[b] || 'D' + b}</text>` }).join(''); $('ldigsay').textContent = `The last ${span >= 1e6 ? +(span / 1e6).toPrecision(2) + ' s' : +(span / 1e3).toPrecision(2) + ' ms'}, newest on the right.`;
}
/* Truth tables fill in as the switches are flipped. A row can be clicked to set the switches */
let truthSeen = new Map(), truthKey = '';
const truthBox = l => `<table class="truth"><thead><tr>${l.truth.in.map(q => `<th scope="col">${q[0]}</th>`).join('')}${l.truth.out.map((q, i) => `<th scope="col" ${i ? '' : 'class="o"'}>${q[0]}</th>`).join('')}</tr></thead><tbody id="ltruth"></tbody></table><div class="row"><button id="truthall">Try every row</button></div>`;
const rowBits = (l, i) => l.truth.in.reduce((a, [, b], k) => a | (i >> l.truth.in.length - 1 - k & 1) << b, 0), rowNow = l => l.truth.in.reduce((a, [, b]) => a << 1 | (part('s')?.c.b >> b & 1), 0);
function truthPaint(l) {
  const t = $('ltruth'); if (!t) return; const key = JSON.stringify([S.parts.map(p => [p.id, p.t, p.v]), S.wires.map(w => [w.a, w.b])]); if (key !== truthKey) { truthKey = key; truthSeen = new Map() } const now = rowNow(l), hi = d => labNow && sim.on && spot('l:D' + d) && (sim.circ.at('l:D' + d) ?? 0) - (sim.circ.at('b:−') ?? 0) > 2.5 ? 1 : 0; if (sim.on && part('l') && part('s') && (part('s').c.b & ~l.truth.in.reduce((a, q) => a | 1 << q[1], 0)) === 0) truthSeen.set(now, l.truth.out.map(q => hi(q[1])));
  const html = range(1 << l.truth.in.length).map(i => { const bits = l.truth.in.map((_, k) => i >> l.truth.in.length - 1 - k & 1), got = truthSeen.get(i); return `<tr data-row="${i}" class="${i === now ? 'now' : ''}">${bits.map((b, k) => `<td>${k ? b : `<button aria-label="Set the switches to ${bits.join(' ')}">${b}</button>`}</td>`).join('')}${l.truth.out.map((q, k) => { const w = q[2](...bits) ? 1 : 0; return `<td class="${k ? '' : 'o'} ${got && got[k] !== w ? 'no' : ''}">${got ? got[k] : '·'}</td>` }).join('')}</tr>` }).join(''); if (t.dataset.h !== html) { t.dataset.h = html; t.innerHTML = html }
}
function truthRow(i) { const l = project(), s = part('s'); if (!s) return; s.c.b = rowBits(l, i); cache.s = ''; sim.on ? rebuild() : start(); sim.circ.settle(); paint(); if (sel === 's') inspector(); truthPaint(l) }
function truthAll(l) { const s = part('s'); if (!s) return; if (!sim.on) start(); truthPaint(l); const was = s.c.b; let c = sim.circ; for (let i = 0; i < 1 << l.truth.in.length; i++) { s.c.b = rowBits(l, i); c = new Circuit({ press: pressed, pins: sim.bd.p, was: c }); c.settle(); truthSeen.set(i, l.truth.out.map(q => (c.at('l:D' + q[1]) ?? 0) - (c.at('b:−') ?? 0) > 2.5 ? 1 : 0)) } s.c.b = was; truthPaint(l) }
function labPage(l) {
  const list = LABS.filter(q => q.s === l.s), i = list.indexOf(l), box = { scope: `<svg id="lscope" class="scope" viewBox="0 0 320 200" role="img" aria-label="Oscilloscope"></svg><div class="read" id="lread"></div><p class="mute" id="lrate"></p>${probeRow()}`, sweep: `<div data-box="sweep">${sweepBox()}</div>`, curve: `<div data-box="curve">${curveBox()}</div>`, logic: digBox(), truth: l.truth ? truthBox(l) : '' };
  labNow = labMeter(l, { V: (a, b) => sim.circ && spot(a) && spot(b) ? (sim.circ.at(a) ?? 0) - (sim.circ.at(b) ?? 0) : null, mA: id => sim.L[id]?.mA ?? 0, wave: () => { const d = trace(l.scope[0] || tdiv || autoTd()); if (d?.mid) { d.max += d.mid; d.min += d.mid } return d }, high: k => sim.circ && spot(k) ? (sim.circ.at(k) ?? 0) - (sim.circ.at('b:−') ?? 0) > 2.5 : false, c: id => part(id)?.c || {}, top: m => Math.max(0, ...recent().map(d => d[1] & m)), beat: i => { const d = recent(), e = d.filter((q, j) => j && q[1] >> i & 1 && !(d[j - 1][1] >> i & 1)); return e.length > 1 ? (e.length - 1) / (e[e.length - 1][0] - e[0][0]) * 1e6 : null } });
  return `<p class="crumb">${SUBJECTS.find(q => q[0] === l.s)[1]}, ${i + 1} of ${list.length}</p><h2>${l.title}</h2><p>${l.about}</p>${(l.reads || []).length ? `<table class="reads"><thead><tr><th scope="col">Reading</th><th scope="col">Measured</th><th scope="col">Theory</th></tr></thead><tbody id="lreads"></tbody></table>` : ''}<p class="eq">${esc(l.eq)}</p>${(l.show || []).map(k => box[k]).join('')}<h3>Try this</h3><ul class="try">${l.do.map(t => `<li>${linked(t)}</li>`).join('')}</ul><h3>Why it works</h3><p>${esc(l.why)}</p><div class="row"><button id="relab">Start over</button>${i ? '<button id="prevlab">Previous</button>' : ''}${list[i + 1] ? '<button id="nextlab" class="go">Next experiment</button>' : ''}</div><div class="row"><button id="home">All experiments</button></div>`;
}
function labPaint() {
  const l = project(); if (l?.truth) truthPaint(l); digPaint(); const t = $('lreads'); if (!t || !l || !labNow) return; const v = id => part(id)?.v, c = id => part(id)?.c || {};
  t.innerHTML = l.reads.map(([name, got, th, u, pct = 5, abs = 0]) => { let g = null, w = null; try { if (sim.on || /cut|peak|at\(|db/.test(got)) g = got(labNow) } catch { } try { w = th ? th(v, c, labNow) : null } catch { } const word = typeof g === 'string' || typeof w === 'string'; if (word) return `<tr><th scope="row">${name}</th><td>${g === null ? '–' : esc(g) + ' ' + u}</td><td>${w ? esc(w) + ' ' + u : ''}${w && g === w ? '<i aria-label="They agree">✓</i>' : ''}</td></tr>`; if (!Number.isFinite(g)) g = null; if (!Number.isFinite(w)) w = null; const ok = g !== null && w !== null && Math.abs(g - w) <= Math.max(abs, Math.abs(w) * pct / 100); return `<tr><th scope="row">${name}</th><td>${num3(g)} ${g === null ? '' : u}</td><td>${w === null ? '' : `${num3(w)} ${u}`}${ok ? '<i aria-label="They agree">✓</i>' : ''}</td></tr>` }).join('');
}
function openFault(id) { const f = FAULTS.find(f => f.id === id), pj = PROJECTS.find(p => p.id === f.of); proj = { kind: 'fault', id }; ghost = null; const c = buildFault(f); swapIn(c, c.code); setTab('learn'); if (pj.scope) tdiv = pj.scope[0] }
function learn() {
  const box = $('p-learn'), pj = project(), act = document.activeElement?.id;
  if (!pj) {
    const d = doneSet(), card = (x, k) => `<button class="card" data-${k}="${x.id}">${x.title}<span>${x.about || x.story}</span><i>${d.has(x.id) ? 'Done' : ''}</i></button>`, key = 'home' + shelf + d.size; if (box.dataset.k === key) return; box.dataset.k = key;
    const tabs = [['do', 'Projects'], ['labs', 'Experiments'], ['fix', 'Challenges']];
    box.innerHTML = `<div class="row"><span class="seg3" style="flex:1">${tabs.map(([k, n]) => `<button data-shelf="${k}" aria-pressed="${shelf === k}">${n}</button>`).join('')}</span></div>` + (shelf === 'labs' ? `<h2>Experiments by subject</h2><p class="mute">Each one opens wired and running. Change anything and compare what you measure with the theory.</p>${SUBJECTS.map(([k, n, say]) => { const l = LABS.filter(q => q.s === k); return l.length ? `<h3>${n}</h3><p class="mute">${say}. ${l.length} experiments.</p>${l.map(x => card(x, 'lab')).join('')}` : '' }).join('')}` : shelf === 'fix' ? `<h2>Find the fault</h2><p class="mute">These circuits are broken. Fix them.</p>${FAULTS.map(x => card(x, 'ft')).join('')}` : `<h2>Build something</h2><p class="mute">Each project goes one step at a time and checks your wiring as you go.</p>${PROJECTS.map(x => card(x, 'pj')).join('')}<h3>What can I build?</h3><p class="mute">Tick the parts you own.</p>${ownBox()}`); return;
  } box.dataset.k = '';
  if (proj.kind === 'lab') { box.innerHTML = labPage(pj); learnPaint(); plotsPaint(); if (act && box.querySelector('#' + CSS.escape(act))) $(act).focus(); return }
  if (proj.kind === 'fault') {
    const f = FAULTS.find(x => x.id === proj.id), wired = !!matches(buildProject(pj), true), code = !f.fix || (codeInfo.outs.has(9) && !codeInfo.error), ok = wired && code; if (ok && sim.on && !proj.ok) { proj.ok = true; setDone(f.id) }
    box.innerHTML = `<h2>${f.title}</h2><p>${f.story}</p>${proj.ok ? `<p class="ok"><b>Fixed.</b> Well spotted.</p>` : ok ? '<p class="ok"><b>That looks right.</b> Press Power on to prove it.</p>' : `<details id="hint" ${proj.hint ? 'open' : ''}><summary>Show a hint</summary><p>${f.hint}</p></details>`}<div class="row"><button id="home">All projects</button><button id="again">Start over</button>${proj.ok && FAULTS[FAULTS.indexOf(f) + 1] ? '<button id="nextf" class="go">Next challenge</button>' : ''}</div>${pj.scope ? miniScope() : ''}`;
  } else {
    const i = proj.step, st = pj.steps[i], m = st.p || st.w || st.cut ? matches(buildProject(pj, i + 1)) : matches(buildProject(pj, i)) || {}, wired = !!m, run = st.code || st.run, end = i === pj.steps.length - 1;
    if (wired && st.pr && proj.auto !== i) { const k = st.pr.map(k => { const [id, n] = k.split(':'), u = m.get(id); return u[0] + ':' + u[1](n) }); S.pr = { r: k[0], k: k[1] }; proj.auto = i; if (sim.on) rebuild(); render() }
    const used = !st.code || (!codeInfo.error && (codeInfo.outs.size || codeInfo.used?.size)); if (wired && used && (!run || sim.on) && !proj.done[i]) { proj.done[i] = true; if (end) setDone(pj.id) } const done = proj.done[i], tr = [...(st.tries || []), ...(end ? pj.tries || [] : [])];
    box.innerHTML = `<div class="steps" role="img" aria-label="Step ${i + 1} of ${pj.steps.length}">${pj.steps.map((_, k) => `<i class="${proj.done[k] ? 'y' : ''} ${k === i ? 'c' : ''}"></i>`).join('')}</div><h2>${i + 1}. ${st.t}</h2>
    ${done ? `<p class="ok"><b>${end ? 'Project complete.' : 'It works.'}</b></p><p>${st.why}</p>${tr.length ? `<p><b>Try this</b></p><ul>${tr.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}` : st.code ? `<p>${wired ? 'Your wiring is ready. Type your own sketch in the Code tab, or load the example.' : 'The wiring has changed. Go back a step, or press Show me.'}</p>${used && wired ? '<p class="ok"><b>Code is ready.</b> Press Power on.</p>' : ''}` : wired ? `<p class="ok"><b>Wired correctly.</b> Press Power on to test it.</p>` : `<ul>${stepText(pj, i).map(x => `<li>${x}</li>`).join('')}</ul>`}
    <div class="row">${i ? '<button id="back">Back</button>' : ''}${st.code ? `<button id="ldcode" class="${done || used ? '' : 'go'}">Load the example code</button>` : ''}${wired ? '' : '<button id="showme">Show me</button>'}${end ? '' : `<button id="next" class="${done ? 'go' : ''}">${done ? 'Next step' : 'Skip'}</button>`}</div>${pj.scope ? miniScope() : ''}${pj.warn ? `<p class="mute">Values are estimates. ${pj.warn}</p>` : ''}<div class="row"><button id="home">All projects</button></div>`;
  } learnPaint(); if (act && box.querySelector('#' + CSS.escape(act))) $(act).focus();
}
const miniScope = () => `<svg id="lscope" class="scope" viewBox="0 0 320 200" role="img" aria-label="Oscilloscope"></svg><div class="read" id="lread"></div><p class="mute" id="lrate"></p>${probeRow()}`;
function learnPaint() { if (tab === 'learn') labPaint(); const s = $('lscope'); if (tab !== 'learn' || !s) return; const td = project().scope[0] || tdiv || autoTd(), d = trace(td); if (d && proj.kind !== 'lab') proj.seen = d; s.innerHTML = scopeSVG(d, scopeNote(d), ghost, td); $('lread').innerHTML = stats(d); if ($('lrate')) $('lrate').textContent = slowNote() }
$('p-learn').addEventListener('click', e => {
  const b = e.target.closest('button,[data-pr],[data-row]'); if (!b) return; const pj = project(); if (b.dataset.pj) return openProject(b.dataset.pj); if (b.dataset.lab) return openLab(b.dataset.lab); if (b.dataset.shelf) { shelf = b.dataset.shelf; store.set('wireitup-shelf', shelf); return learn() } if (b.dataset.sel) { if (page !== 'build') go('build'); choose([b.dataset.sel]); marks(); inspector(); return }
  if (b.id === 'relab') return openLab(proj.id); if (b.id === 'truthall') return truthAll(pj); const tr = b.closest('[data-row]'); if (tr) return truthRow(+tr.dataset.row); if (b.id === 'nextlab' || b.id === 'prevlab') { const l = LABS.filter(q => q.s === pj.s); return openLab(l[l.indexOf(pj) + (b.id === 'nextlab' ? 1 : -1)].id) } if (b.dataset.ft) return openFault(b.dataset.ft); if (b.dataset.pr) return setProbe(b.dataset.pr);
  if (b.id === 'home') { proj = null; learn(); refresh() } if (b.id === 'again') openFault(proj.id); if (b.id === 'nextf') openFault(FAULTS[FAULTS.findIndex(f => f.id === proj.id) + 1].id);
  if (b.id === 'showme') { const on = sim.on, code = S.code; proj.auto = null; swapIn(buildProject(pj, proj.step + 1), code); if (on) start() } if (b.id === 'ldcode') { const h = { s: pack(), code: S.code }; S.code = pj.code; showCode(); past.push(h); future = []; refresh(); setTab('code'); toast('Read it, then press Power on.') }
  if (b.id === 'next' || b.id === 'back') { ghost = b.id === 'next' && proj.seen ? proj.seen : null; proj.seen = null; proj.step += b.id === 'next' ? 1 : -1; proj.auto = null; refresh(); $('p-learn').scrollTop = 0 }
});
$('p-learn').addEventListener('toggle', e => { if (e.target.id === 'hint' && proj) proj.hint = e.target.open }, true);

/* ---------- Your circuits ---------- */
const files = () => JSON.parse(store.get('wireitup-files') || '{}');
/* Save a file: through the host app when there is one, otherwise as a normal download */
async function saveFile(filename, data, type = 'application/octet-stream') { try { if (window.claude?.use) { const d = await claude.use('downloads'); if (d) { await d.save({ filename, data: data instanceof Uint8Array ? new Blob([data], { type }) : data }); return } } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } catch (e) { if (e?.name !== 'AbortError') toast('The file wasn’t saved.') } }
const pressText = async s => { const z = await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return btoa(String.fromCharCode(...new Uint8Array(z))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }, openText = async s => { const b = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() };
function dialog() {
  $('dlg').setAttribute('aria-label', 'Your circuits'); const f = files(), d = $('dlg'), web = /^http/.test(location.protocol) && !window.claude; d.innerHTML = `<h2>Your circuits</h2><p class="mute" style="margin-top:0">Saved in this browser only. Save a file to keep a copy or move it.</p>${Object.keys(f).map(n => `<div class="file"><button data-open="${esc(n)}">${esc(n)}</button><button data-kill="${esc(n)}" aria-label="Delete ${esc(n)}">Delete</button></div>`).join('')}
  <form class="row" id="sf" style="margin-bottom:12px"><input id="fname" placeholder="Name this circuit" aria-label="Circuit name" style="flex:1" autocomplete="off"><button class="go">Save</button></form>
  <div class="row"><button data-act="new">New circuit</button><button data-act="file">Save as a file</button><button data-act="pick">Open a file</button><button data-act="copy">Copy as text</button>${web ? '<button data-act="link">Copy share link</button>' : ''}</div><input type="file" id="pick" accept=".json,.wireitup" hidden>
  <h2 style="margin-top:16px">Paste a circuit</h2><textarea id="paste" aria-label="Circuit text"></textarea><div class="row" style="margin-top:8px"><button data-act="paste">Open pasted text</button><span class="gap"></span><button data-act="close">Close</button></div>`; if (!d.open) d.showModal();
}
$('files').onclick = dialog;
$('dlg').addEventListener('submit', e => { e.preventDefault(); const n = $('fname').value.trim() || 'My circuit', f = files(); f[n] = full(); store.set('wireitup-files', JSON.stringify(f)); dialog(); toast(`Saved “${n}”.`) });
const openAny = (s, n) => { try { const o = JSON.parse(s); if (!Array.isArray(o.parts)) throw 0; proj = null; swapIn(o); $('dlg').close(); toast(n ? `Opened “${n}”.` : 'Circuit opened.') } catch { toast('That isn’t a WireItUp circuit.') } };
$('dlg').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const f = files(); if (b.dataset.open !== undefined) openAny(f[b.dataset.open], b.dataset.open); if (b.dataset.kill !== undefined) { if (b.dataset.sure) { delete f[b.dataset.kill]; store.set('wireitup-files', JSON.stringify(f)); dialog() } else { b.dataset.sure = 1; b.textContent = 'Really delete?' } }
  switch (b.dataset.act) { case 'sdsave': saveFile(b.dataset.n.toLowerCase(), cardOf(b.dataset.p)[b.dataset.n], 'text/plain'); break; case 'close': $('dlg').close(); break; case 'new': proj = null; swapIn({ parts: BASES.uno.map(q => newPart(q.t, q.x, q.y, q.id)), wires: [] }, BLANK); $('dlg').close(); break; case 'file': saveFile(($('fname').value.trim() || 'circuit').replace(/[^\w -]/g, '') + '.json', full(), 'application/json'); break; case 'pick': $('pick').click(); break; case 'copy': navigator.clipboard.writeText(full()).then(() => toast('Copied.'), () => toast('Copying was blocked.')); break; case 'link': { const u = location.href.split('#')[0] + '#c=' + await pressText(full()); navigator.clipboard.writeText(u).then(() => toast('Link copied.'), () => toast('Copying was blocked.')); break } case 'paste': openAny($('paste').value); break }
});
$('dlg').addEventListener('change', e => { if (e.target.id === 'pick' && e.target.files[0]) e.target.files[0].text().then(t => openAny(t)) });

/* ---------- Start ---------- */
const hotLoad = window.claude?.hot;
async function boot(d) {
  drawer(); light('Basics'); let s = d?.s, learnt = d?.proj; if (!s) s = store.get('wireitup'); if (learnt === undefined) { try { learnt = JSON.parse(store.get('wireitup-learn') || 'null') } catch { } }
  try { if (location.hash.startsWith('#c=')) { s = await openText(location.hash.slice(3)); learnt = null; history.replaceState(null, '', location.pathname + location.search) } } catch { toast('That link is damaged.') }
  proj = learnt && learnt.kind ? learnt : null; if (proj && !project()) proj = null; if (proj?.seen) proj.seen = null; if (project()?.scope) tdiv = project().scope[0];
  try { const o = JSON.parse(s); open(o.code === undefined ? { ...o, code: PROJECTS[0].code.replace('ledPin = 9', 'ledPin = 13') } : o) } catch { const pj = PROJECTS[0]; proj = { kind: 'project', id: 'blink', step: 2, done: [true, true] }; open({ ...buildProject(pj), code: pj.code }) }
  setTab(store.get('wireitup-tab') || 'learn'); go('build');
}
hotLoad?.snapshot?.(() => ({ s: full(), proj: proj && { ...proj, seen: null } })); hotLoad?.ready ? hotLoad.ready(boot) : boot(hotLoad?.data);
let sized = [0, 0]; const ro = new ResizeObserver(() => { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (page === 'd3') { sized = [w, h]; View3D.resize(); return } if (Math.abs(w - sized[0]) > 1 || Math.abs(h - sized[1]) > 50 || page !== 'build') { sized = [w, h]; fit(true) } }); ro.observe($('stage'));
