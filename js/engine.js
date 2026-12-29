/* WireItUp — circuit engine.
   Nodal analysis with simple on/off models: LEDs and diodes have a fixed drop, transistors are off, active or saturated,
   and the 7805 is off, in dropout or holding 5 V. Circuits with capacitors, AC or a 555 step through time.
   Everything else is solved once per state and remembered. Times are in microseconds. */
'use strict';
const HZ = 60, VPEAK = 9 * Math.SQRT2;
const CAN = { mode: 0, hi: 0, per: 0, duty: 0, ph: 0 };   // an Uno pin: mode 0 input, 1 output, 2 input with pull-up

class Circuit {
  /* o: {press, pins: 20 Uno pins, dead: Set of burnt parts, was: the circuit this one replaces, gmin} */
  constructor(o) {
    this.o = o; const f = this.f = connect(o.press), idx = this.idx = new Map(), dead = o.dead || new Set();
    this.pins = o.pins || []; this.R = []; this.D = []; this.C = []; this.E = []; this.T = []; this.Q = []; this.G = []; this.N = []; this.G555 = []; this.K = [];
    this.t = 0; this.cache = new Map(); this.span = 0; this.edges = []; this.trip = null;
    const node = k => { k = f(k); if (!idx.has(k)) idx.set(k, idx.size); return idx.get(k) };
    const two = (list, p, a, b, more) => { const e = { p, ka: p.id + ':' + a, kb: p.id + ':' + b, a: node(p.id + ':' + a), b: node(p.id + ':' + b), I: 0, sI: 0, sV: 0, sQ: 0, ...more }; list.push(e); this.edges.push([e.a, e.b]); return e };
    for (const p of S.parts) {
      const R = (a, b, r, more) => two(this.R, p, a, b, { g: 1 / r, ...more });
      switch (p.t) {
        case 'res': case 'load': R('1', '2', p.v, { main: 1 }); break;
        case 'pot': { const x = Math.min(.999, Math.max(.001, p.c.pos / 100)); R('1', 'W', p.v * (1 - x), { main: 1 }); R('W', '2', p.v * x); break }
        case 'ldr': R('1', '2', 1e5 * Math.pow(1 / 500, p.c.light / 100), { main: 1 }); break;
        case 'motor': R('+', '−', 25, { main: 1 }); break;
        case 'buz': R('+', '−', 250, { main: 1, buz: 1 }); break;
        case 'led': if (!dead.has(p.id)) two(this.D, p, '+', '−', { vf: LEDS[p.v][1], g: .1, on: false, main: 1, led: 1 }); break;
        case 'rgb': if (!dead.has(p.id)) [['R', 2], ['G', 2.2], ['B', 3]].forEach(([k, v]) => two(this.D, p, k, '−', { vf: v, g: .1, on: false, main: 1, led: 1 })); break;
        case 'seg': if (!dead.has(p.id)) [...'abcdefg', 'dp'].forEach(k => two(this.D, p, k, 'K1', { vf: 1.9, g: .1, on: false, main: 1, led: 1 })); break;
        case 'dio': two(this.D, p, 'A', 'K', { vf: .7, g: 20, on: false, main: 1 }); break;
        case 'cap': if (!dead.has(p.id)) two(this.C, p, '+', '−', { F: p.v * 1e-6, v: 0, main: 1 }); break;
        case 'bat': two(this.E, p, '+', '−', { v: () => p.v, r: p.v > 8 ? 1.5 : .4, main: 1, max: 2, why: 'The battery is shorted.' }); break;
        case 'tr': two(this.E, p, 'AC1', 'AC2', { v: t => VPEAK * Math.sin(TAU * HZ * t / 1e6), r: .8, main: 1, max: 1.5, why: 'The transformer is shorted.' }); this.ac = true; break;
        case 'npn': this.N.push({ p, e: node(p.id + ':E'), b: node(p.id + ':B'), c: node(p.id + ':C'), st: 0, ic: 0, ib: 0, sI: 0 }); this.edges.push([node(p.id + ':E'), node(p.id + ':B')], [node(p.id + ':E'), node(p.id + ':C')]); break;
        case 'reg': { const q = { p, i: node(p.id + ':IN'), g: node(p.id + ':GND'), o: node(p.id + ':OUT'), st: 0, I: 0, sW: 0 }; this.Q.push(q); this.edges.push([q.i, q.o], [q.i, q.g]); R('IN', 'GND', 2200); break }
        case 'tmp': R('V+', 'GND', 1e5); two(this.E, p, 'OUT', 'GND', { v: () => this.powered(p) ? .5 + p.c.temp * .01 : 0, r: 100 }); break;
        case 'pir': R('VCC', 'GND', 5000); two(this.E, p, 'OUT', 'GND', { v: () => this.powered(p) && p.c.move ? 3.3 : 0, r: 1000 }); break;
        case 'sonar': R('VCC', 'GND', 330); R('ECHO', 'GND', 1e4); R('TRIG', 'GND', 1e5); break;
        case 'dht': R('VCC', 'GND', 5000); R('VCC', 'DATA', 1e4); break;
        case 'lcd': R('VCC', 'GND', 200); R('VCC', 'SDA', 1e4); R('VCC', 'SCL', 1e4); break;
        case 'servo': R('V+', 'GND', 250); R('SIG', 'GND', 1e5); break;
        case 'ic': for (const [out, ...ins] of gatePins(p.v)) this.G.push({ p, fn: GATES[p.v][1], ins: ins.map(n => node(p.id + ':' + n)), st: ins.map(() => false), out: false, vcc: node(p.id + ':14'), gnd: node(p.id + ':7'), hi: two(this.R, p, '14', out, { g: 0 }), lo: two(this.R, p, out, '7', { g: 0 }) }); break;
        case 'ne555': { const k = n => node(p.id + ':' + n); this.G555.push({ p, q: false, vcc: k('VCC'), gnd: k('GND'), tr: k('TRIG'), th: k('THR'), rs: k('RST'), hi: two(this.R, p, 'VCC', 'OUT', { g: 0 }), lo: two(this.R, p, 'OUT', 'GND', { g: 0 }), dis: two(this.R, p, 'DIS', 'GND', { g: 0 }) }); break }
        /* The modules describe themselves, in modules.js. K is anything that switches: test() gives its state and set() applies it */
        default: DEF[p.t].net?.({
          p, d: DEF[p.t], t: () => this.t, R: (a, b, r, more) => two(this.R, p, a, b, { g: r ? 1 / r : 0, ...more }), D: (a, b, vf) => two(this.D, p, a, b, { vf, g: .1, on: false, main: 1, led: 1 }), out: (a, v, r) => two(this.E, p, a, 'GND', { v: t => this.powered(p) ? v(t) : 0, r }),
          K: (test, set, key) => { const k = { p, test, set, key, st: undefined }; this.K.push(k) }, on: () => this.powered(p), v: (a, b) => this.V[node(p.id + ':' + a)] - this.V[node(p.id + ':' + b)], down: () => o.press === true || o.press.has(p.id), mem: make => o.board?.mem(p.id, make)
        });
      }
    }
    const u = uno(); this.g = []; this.pinNode = range(22).map(() => -1);
    if (u) {
      const s = (k, v, g) => { const e = { key: u.id + ':' + k, n: node(u.id + ':' + k), v, g, I: 0, sI: 0 }; this.g.push(e); return e };
      s('GND1', 0, 1e5); this.v5 = s('5V', 5, 1e4); s('3V3', 3.3, 1e4);
      const kPin = i => u.id + ':' + (i < 14 ? 'D' + i : 'A' + (i - 14));
      for (let i = 0; i < 22; i++) { const r = f(kPin(i)); if (idx.has(r)) this.pinNode[i] = idx.get(r) }
      this.io = range(22).filter(i => this.pinNode[i] >= 0).map(i => ({ i, key: kPin(i), n: this.pinNode[i], I: 0, sI: 0, peak: 0 }));
    } else this.io = [];
    const n = this.n = idx.size; this.A = Array.from({ length: n }, () => new Float64Array(n + 1)); this.V = new Float64Array(n); for (const k of this.K) k.set(k.st = k.test());
    this.timed = this.C.length > 0 || this.ac || this.G555.length > 0;
    this.max = this.G555.length ? 60 : 160;
    /* Nodes with any path to the Uno's power. Anything else is floating. */
    this.live = new Set(this.g.map(e => e.n)); for (let grew = true; grew;) { grew = false; for (const [a, b] of this.edges) if (this.live.has(a) !== this.live.has(b)) { this.live.add(a); this.live.add(b); grew = true } }
    if (o.was) for (const l of ['C', 'G555']) for (const c of this[l]) { const w = o.was[l].find(w => w.p.id === c.p.id); if (w) { c.v = w.v; c.q = w.q } }
    if (o.was) { this.t = o.was.t; this.pr = null; for (const e of this.E) { const w = o.was.E.find(w => w.ka === e.ka); if (w) e.over = w.over } if (this.v5 && o.was.v5) this.v5.over = o.was.v5.over }
  }
  powered(p) { const [a, b, min] = DEF[p.t].pwr, x = this.idx.get(this.f(p.id + ':' + a)), y = this.idx.get(this.f(p.id + ':' + b)); return x !== undefined && y !== undefined && this.V[x] - this.V[y] >= min }
  at(key) { const i = this.idx.get(this.f(key)); return i === undefined ? null : this.V[i] }

  solve(dt) {
    const { A, V, n } = this, gmin = this.o.gmin || 1e-7;
    const g = (a, b, x) => { A[a][a] += x; A[b][b] += x; A[a][b] -= x; A[b][a] -= x }, cur = (a, b, x) => { A[a][n] -= x; A[b][n] += x };
    for (let it = 0; it < 60; it++) {
      for (let i = 0; i < n; i++) { A[i].fill(0); A[i][i] = gmin }
      for (const e of this.g) { A[e.n][e.n] += e.g; A[e.n][n] += e.v * e.g }
      for (const e of this.io) { const p = this.pins[e.i]; if (!p || !p.mode) continue; const y = p.mode === 1 ? 1 / 25 : 1 / 35000, v = p.mode === 2 || this.high(p) ? 5 : 0; A[e.n][e.n] += y; A[e.n][n] += v * y }
      if (this.src) g(this.src[0], this.src[1], 1e-12), cur(this.src[1], this.src[0], this.src[2]);
      for (const e of this.R) if (e.g) g(e.a, e.b, e.g);
      for (const e of this.E) if (!this.o.off) { g(e.a, e.b, 1 / e.r); cur(e.b, e.a, e.v(this.t + dt) / e.r) }
      if (dt) for (const c of this.C) { const y = c.F / dt * 1e6; g(c.a, c.b, y); cur(c.b, c.a, y * c.v) }
      for (const d of this.D) if (d.on && d.a !== d.b) { g(d.a, d.b, d.g); cur(d.b, d.a, d.vf * d.g) }
      for (const q of this.Q) {
        if (q.st === 1) { g(q.i, q.o, 10); cur(q.o, q.i, 20) }
        if (q.st === 2) { A[q.o][q.o] += 10; A[q.o][q.g] -= 10; A[q.i][q.o] -= 10; A[q.i][q.g] += 10; cur(q.i, q.o, 50) }
      }
      for (const q of this.N) if (q.st) {
        g(q.b, q.e, .05); cur(q.e, q.b, .035);
        if (q.st === 1) { A[q.c][q.b] += 5; A[q.c][q.e] -= 5; A[q.e][q.b] -= 5; A[q.e][q.e] += 5; A[q.c][n] += 3.5; A[q.e][n] -= 3.5 } else { g(q.c, q.e, 3); cur(q.e, q.c, .3) }
      }
      for (let i = 0; i < n; i++) {
        let m = i; for (let k = i + 1; k < n; k++)if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; const T = A[i]; A[i] = A[m]; A[m] = T; const Ai = A[i], piv = Ai[i];
        for (let k = i + 1; k < n; k++) { const Ak = A[k]; if (Ak[i]) { const x = Ak[i] / piv; for (let c = i; c <= n; c++)Ak[c] -= x * Ai[c] } }
      }
      for (let i = n - 1; i >= 0; i--) { let x = A[i][n]; for (let c = i + 1; c < n; c++)x -= A[i][c] * V[c]; V[i] = x / A[i][i] }
      let change = false;
      for (const d of this.D) { const on = V[d.a] - V[d.b] > d.vf; if (on !== d.on) { d.on = on; change = true } }
      for (const q of this.Q) { const vi = V[q.i] - V[q.g], want = Math.min(5, vi - 2), st = want <= 0 || V[q.o] - V[q.g] > want + 1e-6 ? 0 : vi > 7 ? 2 : 1; if (st !== q.st) { q.st = st; change = true } }
      for (const q of this.N) {
        const vb = V[q.b] - V[q.e], vc = V[q.c] - V[q.e], ib = (vb - .7) * .05;
        const st = vb <= .7 ? 0 : q.st === 0 ? 1 : q.st === 1 ? (vc < .1 ? 2 : 1) : (vc - .1) * 3 > 100 * ib + 1e-9 ? 1 : 2;
        q.ib = st ? ib : 0; q.ic = st === 1 ? 100 * ib : st === 2 ? (vc - .1) * 3 : 0; if (st !== q.st) { q.st = st; change = true }
      }
      for (const x of this.G) {
        const vcc = V[x.vcc] - V[x.gnd], on = vcc > 2; x.ins.forEach((k, i) => { const r = (V[k] - V[x.gnd]) / (vcc || 1); if (r > .6) x.st[i] = true; else if (r < .4) x.st[i] = false });
        const out = on && !!x.fn(...x.st), hi = on && out ? 1 / 40 : 0, lo = on && !out ? 1 / 40 : 0; if (hi !== x.hi.g || lo !== x.lo.g) { x.hi.g = hi; x.lo.g = lo; change = true }
      }
      for (const k of this.K) { const s = k.test(); if (s !== k.st) { k.set(k.st = s); change = true } }
      if (!change) break;
    }
    if (dt) for (const c of this.C) { const v = V[c.a] - V[c.b]; c.I = c.F / dt * 1e6 * (v - c.v); c.v = v }
    for (const x of this.G555) {
      const vcc = V[x.vcc] - V[x.gnd], on = vcc > 3, r = k => (V[k] - V[x.gnd]);
      if (!on || r(x.rs) < .7) x.q = false; else if (r(x.tr) < vcc / 3) x.q = true; else if (r(x.th) > vcc * 2 / 3) x.q = false;
      x.hi.g = on && x.q ? 1 / 30 : 0; x.lo.g = on && !x.q ? 1 / 20 : 0; x.dis.g = on && !x.q ? 1 / 15 : 0;
    }
  }
  high(p) { return p.per ? ((this.t - p.ph) % p.per + p.per) % p.per < p.duty * p.per - 1e-6 : !!p.hi }

  /* Move time forward to `to`, stopping at every PWM edge */
  advance(to) {
    let guard = 0;
    while (this.t < to - 1e-4 && guard++ < 20000) {
      let dt = to - this.t; if (this.timed) dt = Math.min(dt, this.max);
      for (const e of this.io) { const p = this.pins[e.i]; if (p && p.per && p.mode === 1) { const x = ((this.t - p.ph) % p.per + p.per) % p.per, d = p.duty * p.per, w = x < d - 1e-6 ? d - x : p.per - x; if (w > 1e-3) dt = Math.min(dt, w + 1e-3) } }
      this.step(dt);
    }
  }
  /* The voltages for the pins as they are right now, without moving time */
  settle() { if (!this.timed) this.lookup() }
  lookup() {
    let key = ''; for (const e of this.io) { const p = this.pins[e.i]; key += !p || !p.mode ? 0 : p.mode === 2 ? 1 : this.high(p) ? 3 : 2 } for (const k of this.K) if (k.key) key += ',' + k.key();
    const hit = this.cache.get(key);
    if (hit) { this.V.set(hit.V); this.D.forEach((d, i) => { d.on = hit.D[i] }); this.N.forEach((q, i) => { [q.st, q.ic, q.ib] = hit.N[i] }); this.G.forEach((x, i) => { [x.hi.g, x.lo.g] = hit.G[i] }); this.Q.forEach((q, i) => { q.st = hit.Q[i] }); this.K.forEach((k, i) => { if (k.st !== hit.K[i]) k.set(k.st = hit.K[i]) }) }
    else { this.solve(0); if (this.E.length || this.G.length || this.K.length) this.solve(0); if (this.cache.size > 4000) this.cache.clear(); this.cache.set(key, { V: this.V.slice(), D: this.D.map(d => d.on), N: this.N.map(q => [q.st, q.ic, q.ib]), G: this.G.map(x => [x.hi.g, x.lo.g]), Q: this.Q.map(q => q.st), K: this.K.map(k => k.st) }) }
  }
  step(dt) {
    if (this.timed) this.solve(dt); else this.lookup();
    const { V } = this, s = dt; this.span += dt;
    for (const e of this.R) { e.I = (V[e.a] - V[e.b]) * e.g } for (const d of this.D) d.I = d.on ? (V[d.a] - V[d.b] - d.vf) * d.g : 0;
    for (const e of this.E) e.I = -(e.v(this.t + dt) - (V[e.a] - V[e.b])) / e.r;
    for (const l of [this.R, this.D, this.C, this.E]) for (const e of l) { const v = V[e.a] - V[e.b]; e.sI += e.I * s; e.sV += v * s; e.sQ += e.I * e.I * s; if (e.buz) { const up = v > 2.2; if (up && !e.was) e.n = (e.n || 0) + 1; if (up || v < 1) e.was = up } }
    for (const q of this.N) q.sI += q.ic * s;
    for (const q of this.Q) { q.I = q.st === 2 ? (5 - V[q.o] + V[q.g]) * 10 : q.st === 1 ? (V[q.i] - V[q.o] - 2) * 10 : 0; q.sW += Math.max(0, (V[q.i] - V[q.o]) * q.I) * s; q.sI = (q.sI || 0) + q.I * s }
    for (const e of this.g) { e.I = (e.v - V[e.n]) * e.g; e.sI += e.I * s }
    for (const e of this.io) { const p = this.pins[e.i], y = !p || !p.mode ? 0 : p.mode === 1 ? 1 / 25 : 1 / 35000; e.I = y ? ((p.mode === 2 || this.high(p) ? 5 : 0) - V[e.n]) * y : 0; e.sI += e.I * s; e.peak = Math.max(e.peak, Math.abs(e.I)) }
    if (this.pr) this.pr.add(this.t, this.t + dt, V, this.timed);
    this.t += dt;
  }
  /* Averages since the last call, by part. Starts a new averaging window. */
  take() {
    const T = this.span || 1, out = {}, slot = id => out[id] || (out[id] = { mA: 0, V: 0, all: [] });
    for (const l of [this.R, this.D, this.C, this.E]) for (const e of l) {
      e.aI = e.sI / T; if (e.main) { const o = slot(e.p.id), mA = e.aI * 1000; o.all.push(mA); if (o.all.length === 1) { o.mA = mA; o.V = e.sV / T; o.rms = Math.sqrt(e.sQ / T) * 1000 } }
      if (e.max) { e.over = Math.sqrt(e.sQ / T) > e.max && this.span > 4000 ? (e.over || 0) + this.span : 0; if (e.over > 9e4) this.trip = e.why } if (e.buz) { slot(e.p.id).hz = e.n > 1 ? e.n / T * 1e6 : 0; e.n = 0 }
      e.sI = e.sV = e.sQ = 0;
    }
    for (const q of this.N) { q.aC = q.sI / T; q.aB = q.ib; const o = slot(q.p.id); o.mA = q.aC * 1000; o.V = this.V[q.c] - this.V[q.e]; q.sI = 0 }
    for (const q of this.Q) { q.aI = q.sI / T || 0; const o = slot(q.p.id); o.W = q.sW / T; o.mA = q.aI * 1000; o.V = this.V[q.o] - this.V[q.g]; q.sW = q.sI = 0 }
    for (const e of [...this.g, ...this.io]) { e.aI = e.sI / T; e.sI = 0 }
    if (this.v5) this.v5.over = Math.abs(this.v5.aI) > .6 ? (this.v5.over || 0) + T : 0; if (this.v5?.over > 5e4) this.trip = 'The Uno’s 5 V pin is shorted or overloaded.';
    this.over = this.io.filter(e => e.peak > .045 && this.pins[e.i].mode === 1).map(e => [e.i, e.peak * 1000]); for (const e of this.io) e.peak = 0;
    this.span = 0; return out;
  }
  /* Current pushed into the wiring at each pin, for the animated wires */
  flows() {
    const J = new Map(), put = (k, i) => J.set(k, (J.get(k) || 0) + i);
    for (const l of [this.R, this.D, this.C, this.E]) for (const e of l) if (e.aI) { put(e.ka, -e.aI); put(e.kb, e.aI) }
    for (const q of this.N) if (q.aC || q.aB) { put(q.p.id + ':C', -q.aC); put(q.p.id + ':B', -q.aB); put(q.p.id + ':E', q.aC + q.aB) }
    for (const q of this.Q) if (q.aI) { put(q.p.id + ':IN', -q.aI); put(q.p.id + ':OUT', q.aI) }
    for (const e of [...this.g, ...this.io]) if (e.aI) put(e.key, e.aI);
    return J;
  }
}

/* Current in every wire: treats each wire as a tiny equal resistance and balances the flow */
function wireCurrents(circ) {
  const J = circ.flows(), g = connect(pressed, S.parts, []), out = new Map(), byNet = new Map();
  for (const w of S.wires) { if (isLoose(w)) continue; const n = nets(w.a); (byNet.get(n) || byNet.set(n, []).get(n)).push(w) }
  const inj = new Map(); for (const [k, i] of J) { const r = g(k); inj.set(r, (inj.get(r) || 0) + i) }
  for (const ws of byNet.values()) {
    const id = new Map(), node = k => { const r = g(k); if (!id.has(r)) id.set(r, id.size); return id.get(r) }, ed = ws.map(w => [node(w.a), node(w.b), w]), n = id.size, A = Array.from({ length: n }, () => new Float64Array(n + 1));
    for (const [a, b] of ed) if (a !== b) { A[a][a]++; A[b][b]++; A[a][b]--; A[b][a]-- } for (const [r, i] of id) A[i][n] = inj.get(r) || 0; for (let i = 0; i < n; i++)A[i][i] += 1e-6;
    for (let i = 0; i < n; i++)for (let k = i + 1; k < n; k++) { const x = A[k][i] / A[i][i]; if (x) for (let c = i; c <= n; c++)A[k][c] -= x * A[i][c] }
    const V = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let x = A[i][n]; for (let c = i + 1; c < n; c++)x -= A[i][c] * V[c]; V[i] = x / A[i][i] }
    for (const [a, b, w] of ed) out.set(w.id, V[a] - V[b]);
  }
  return out;
}

/* A still picture of the circuit for the mistake checker: pins is a list of 20 pin states */
function analyse(press, pins, ms = 320) {
  const c = new Circuit({ press, pins });
  if (c.timed) { c.advance(ms * 700); c.take(); c.trip = null; c.advance(ms * 1000) } else { c.settle(); c.step(1e5) }
  const out = c.take(); return { c, out };
}
/* Resistance between two points with the power off, like a multimeter on Ω */
function measureOhms(a, b) {
  if (connect(pressed)(a) === connect(pressed)(b)) return 0;
  const c = new Circuit({ press: pressed, pins: [], off: true, gmin: 1e-11 }), x = c.idx.get(c.f(a)), y = c.idx.get(c.f(b)); if (x === undefined || y === undefined) return Infinity;
  c.g = []; for (const l of [c.G, c.G555]) for (const e of l) { e.hi.g = e.lo.g = 0; if (e.dis) e.dis.g = 0 } c.G = []; c.G555 = []; c.K = []; c.src = [x, y, 1e-6]; c.solve(0);
  const r = (c.V[x] - c.V[y]) / 1e-6; return r > 2e7 ? Infinity : Math.abs(r);
}
