/* WireItUp — circuit engine.
   Nodal analysis: every step finds the voltages at which all the currents add up, using Newton's method for the parts with curves (devices.js).
   Capacitors and inductors use second-order backward differences, and the time step shrinks and grows with the signal.
   Switches, logic, regulators and op-amps are on/off states that are tried until they all agree with the voltages.
   Circuits where nothing changes with time are solved once per state and remembered. Times are in microseconds. */
'use strict';
const HZ = 60, VPEAK = 9 * Math.SQRT2;
const CAN = { mode: 0, hi: 0, per: 0, duty: 0, ph: 0 };   // an Uno pin: mode 0 input, 1 output, 2 input with pull-up

class Circuit {
  /* o: {press, pins: the 22 pins of the board in question, rigs: the pins of every board by id, dead: Set of burnt parts, was: the circuit this one replaces, gmin} */
  constructor(o) { inFlat(() => this.build(o)) }
  build(o) {
    this.o = o; this.tops = S.parts.filter(p => p.open && !p.id.includes('/')); const f = this.f = connect(o.press), idx = this.idx = new Map(), dead = o.dead || new Set();
    for (const l of ['R', 'D', 'C', 'L', 'E', 'I', 'Q', 'G', 'U', 'N', 'M', 'O', 'G555', 'K']) this[l] = []; this.beats = [];
    this.t = 0; this.cache = new Map(); this.power = new Map(); this.span = 0; this.edges = []; this.sets = []; this.trip = null; let slowest = 160;
    const node = k => { k = f(k); if (!idx.has(k)) idx.set(k, idx.size); return idx.get(k) };
    const two = (list, p, a, b, more) => { const e = { p, ka: p.id + ':' + a, kb: p.id + ':' + b, a: node(p.id + ':' + a), b: node(p.id + ':' + b), I: 0, sI: 0, sV: 0, sQ: 0, ...more }; list.push(e); this.edges.push([e.a, e.b]); return e };
    const near = (...k) => { this.sets.push(k); k.slice(1).forEach(x => this.edges.push([k[0], x])) }, charge = (p, a, b, F, more) => two(this.C, p, a, b, { F, v: 0, v1: 0, hi: 0, lo: 0, ...more });
    const bjt = (p, c, b, e, m, more) => { if (p.k) m = { ...m, bf: m.bf * p.k }; /* p.k: how far this copy of the part is from an average one, set by real.js */ const q = { p, m, kc: p.id + ':' + c, kb: p.id + ':' + b, ke: p.id + ':' + e, c: node(p.id + ':' + c), b: node(p.id + ':' + b), e: node(p.id + ':' + e), vbe: 0, vbc: 0, ic: 0, ib: 0, sI: 0, sB: 0, sV: 0, main: 1, ...more }; this.N.push(q); near(q.e, q.b, q.c); return q };
    const reg = (p, i, g, o, m) => { const q = { p, ki: p.id + ':' + i, ko: p.id + ':' + o, i: node(p.id + ':' + i), g: node(p.id + ':' + g), o: node(p.id + ':' + o), st: 0, I: 0, sW: 0, sI: 0, vo: 5, drop: 2, s: 1, ...m }; this.Q.push(q); near(q.i, q.o, q.g) };
    for (const p of S.parts) {
      const R = (a, b, r, more) => two(this.R, p, a, b, { g: 1 / r, ...more }), D = (a, b, m, more) => two(this.D, p, a, b, { m: p.k && more?.led ? { ...m, is: m.is * Math.exp((1 - p.k) * 2 / m.n) } : m, v: 0, main: 1, ...more });
      switch (p.t) {
        case 'res': case 'load': R('1', '2', p.v, { main: 1 }); break;
        case 'pot': { const x = Math.min(.999, Math.max(.001, p.c.pos / 100)); R('1', 'W', p.v * (1 - x), { main: 1 }); R('W', '2', p.v * x); break }
        case 'ldr': R('1', '2', 1e5 * Math.pow(1 / 500, p.c.light / 100), { main: 1 }); break;
        case 'motor': R('+', '−', 25, { main: 1 }); break;
        case 'buz': R('+', '−', 250, { main: 1, buz: 1 }); break;
        case 'led': if (!dead.has(p.id)) D('+', '−', lightDiode(LEDS[p.v][1]), { led: 1 }); break;
        case 'rgb': if (!dead.has(p.id)) [['R', 2], ['G', 2.2], ['B', 3]].forEach(([k, v]) => D(k, '−', lightDiode(v), { led: 1 })); break;
        case 'seg': if (!dead.has(p.id)) [...'abcdefg', 'dp'].forEach(k => p.v === 'Common anode' ? D('K1', k, lightDiode(1.9), { led: 1 }) : D(k, 'K1', lightDiode(1.9), { led: 1 })); break;
        case 'dio': D('A', 'K', JUNCTION[p.v] || JUNCTION['1N4007']); break;
        case 'cap': if (!dead.has(p.id)) charge(p, '+', '−', p.v * 1e-6, { main: 1 }); break;
        case 'bat': two(this.E, p, '+', '−', { v: () => p.v, r: p.v > 8 ? 1.5 : .4, main: 1, max: 2, why: 'The battery is shorted.' }); break;
        case 'tr': two(this.E, p, 'AC1', 'AC2', { v: t => VPEAK * Math.sin(TAU * HZ * t / 1e6), r: .8, main: 1, max: 1.5, why: 'The transformer is shorted.' }); this.ac = true; break;
        case 'npn': bjt(p, 'C', 'B', 'E', BJT.npn); break;
        case 'reg': reg(p, 'IN', 'GND', 'OUT', { vo: p.v || 5 }); R('IN', 'GND', 2200); break;
        case 'tmp': R('V+', 'GND', 1e5); two(this.E, p, 'OUT', 'GND', { v: () => this.powered(p) ? .5 + p.c.temp * .01 : 0, r: 100 }); break;
        case 'pir': R('VCC', 'GND', 5000); two(this.E, p, 'OUT', 'GND', { v: () => this.powered(p) && p.c.move ? 3.3 : 0, r: 1000 }); break;
        case 'sonar': R('VCC', 'GND', 330); R('ECHO', 'GND', 1e4); R('TRIG', 'GND', 1e5); break;
        case 'dht': R('VCC', 'GND', 5000); R('VCC', 'DATA', 1e4); break;
        case 'lcd': R('VCC', 'GND', 200); R('VCC', 'SDA', 1e4); R('VCC', 'SCL', 1e4); break;
        case 'servo': R('V+', 'GND', 250); R('SIG', 'GND', 1e5); break;
        case 'ic': for (const [out, ...ins] of gatePins(p.v)) this.G.push({ p, fn: GATES[p.v][1], ins: ins.map(n => node(p.id + ':' + n)), st: ins.map(() => false), out: false, vcc: node(p.id + ':14'), gnd: node(p.id + ':7'), hi: two(this.R, p, '14', out, { g: 0 }), lo: two(this.R, p, out, '7', { g: 0 }) }); break;
        case 'ne555': { const k = n => node(p.id + ':' + n); this.G555.push({ p, q: false, vcc: k('VCC'), gnd: k('GND'), tr: k('TRIG'), th: k('THR'), rs: k('RST'), ct: k('CTL'), hi: two(this.R, p, 'VCC', 'OUT', { g: 0 }), lo: two(this.R, p, 'OUT', 'GND', { g: 0 }), dis: two(this.R, p, 'DIS', 'GND', { g: 0 }) }); R('VCC', 'CTL', 5000); R('CTL', 'GND', 1e4); break }
        /* Other parts describe themselves, in modules.js and components.js. K is anything that switches: test(now) gives its state and set() applies it.
           The rest are the building blocks: J a diode, bjt, fet, L, C, src a source, op an op-amp, reg a regulator. */
        default: { const seat = new Map(), spot = k => { let i = seat.get(k); if (i === undefined) seat.set(k, i = node(p.id + ':' + k)); return i }; if (!dead.has(p.id)) DEF[p.t].net?.({
          p, f, d: DEF[p.t], t: () => this.t, R: (a, b, r, more) => two(this.R, p, a, b, { g: r ? 1 / r : 0, ...more }), D: (a, b, vf) => D(a, b, lightDiode(vf), { led: 1 }), up: v => { const [a, b] = DEF[p.t].pwr; return v * (this.V[spot(a)] - this.V[spot(b)]) / 5 }, out: (a, v, r) => two(this.E, p, a, 'GND', { v: t => this.powered(p) ? v(t) : 0, r }),
          K: (test, set, key, soft) => { this.K.push({ p, test, set, key, soft, st: undefined }) }, on: () => this.powered(p), v: (a, b) => this.V[spot(a)] - this.V[spot(b)], down: () => o.press === true || o.press.has(p.id), mem: make => o.board?.mem(p.id, make),
          moving: () => { this.ac = true }, J: (a, b, m, more) => D(a, b, m, more), C: (a, b, F, more) => charge(p, a, b, F, more), L: (a, b, H, r, more) => two(this.L, p, a, b, { H, r, i: 0, i1: 0, hi: 0, lo: 0, ...more }), bjt: (c, b, e, m, more) => bjt(p, c, b, e, m, more), src: (a, b, m) => { if (m.f) slowest = Math.min(slowest, 1e6 / m.f / 48); if (m.f || m.edge) this.ac = true; return two(this.E, p, a, b, { main: 1, ...m }) },
          I: (a, b, i) => two(this.I, p, a, b, { i }), fet: (d, g, s, m, more) => { if (p.k) m = { ...m, vt: m.vt * p.k }; const q = { p, m, kd: p.id + ':' + d, ks: p.id + ':' + s, d: node(p.id + ':' + d), g: node(p.id + ':' + g), s: node(p.id + ':' + s), vgs: 0, vds: 0, I: 0, sI: 0, sV: 0, main: 1, ...more }; this.M.push(q); near(q.d, q.s, q.g); return q },
          op: (ip, im, out, vp, vn, m) => { const q = { p, kp: p.id + ':' + vp, kn: p.id + ':' + vn, ko: p.id + ':' + out, ip: node(p.id + ':' + ip), im: node(p.id + ':' + im), o: node(p.id + ':' + out), vp: node(p.id + ':' + vp), vn: node(p.id + ':' + vn), st: 1, I: 0, sI: 0, hi: 1.5, lo: 1.5, ro: 60, ...m }; this.O.push(q); near(q.o, q.vp, q.vn); near(q.vn, q.ip, q.im); this.sets.push([q.o, q.vp, q.vn, q.ip, q.im]); if (q.mul) { q.st = 9; q.x = q.mul.map(k => node(p.id + ':' + k)); q.a = q.b = 0; near(q.vn, ...q.x); this.sets.push([q.o, q.vp, q.vn, ...q.x]) } return q }, reg: (i, g, o, m) => reg(p, i, g, o, m), beat: f => { this.beats.push(f) }, fine: us => { slowest = Math.min(slowest, us) },
          /* A logic chip. m has the names of its pins and what it does, as in chips.js */
          chip: m => { const u = { p, m, vcc: node(p.id + ':' + m.vcc), gnd: node(p.id + ':' + m.gnd), in: m.ins.map(k => { two(this.R, p, k, m.gnd, { g: 1e-7 }); return node(p.id + ':' + k) }), hi: m.outs.map(k => two(this.R, p, m.vcc, k, { g: 0 })), lo: m.outs.map(k => two(this.R, p, k, m.gnd, { g: 0 })), lv: m.ins.map(() => 0), was: null, q: m.q0 ?? 0, on: false, c: p.c, v: k => this.V[spot(k)] - this.V[u.gnd] }; this.U.push(u); return u }
        }) }
      }
    }
    /* Every board has its own pins and supply. They share 0 V, as when they are plugged into the same computer */
    const all = boards(), first = uno(); this.g = []; this.io = []; this.nodes = {}; this.v5 = [];
    { const seen = new Set(); for (const u of all) for (const k of new Set(mcuOf(u).io)) if (k && mcuOf(u).own.has(k)) { const r = f(u.id + ':' + k); if (seen.has(r)) node(r); seen.add(r) } } // wires that only join pins of boards
    for (const u of all) {
      const s = (k, v, g) => { const e = { key: u.id + ':' + k, n: node(u.id + ':' + k), v, g, I: 0, sI: 0 }; this.g.push(e); return e };
      const m = mcuOf(u); s('GND1', 0, 1e5); if (!m.no5) this.v5.push(s('5V', 5, 1e4)); if (m.own.has('3V3')) s('3V3', 3.3, 1e4);
      const kPin = i => keyOn(u, i), at = this.nodes[u.id] = range(m.n).map(i => m.io[i] ? idx.get(f(kPin(i))) ?? -1 : -1), pins = o.rigs?.[u.id] || (u === first && o.pins) || [];
      this.io.push(...range(m.n).filter(i => at[i] >= 0).map(i => ({ i, u: u.id, pin: pins[i], key: kPin(i), n: at[i], top: m.v, lim: m.lim, I: 0, sI: 0, peak: 0 })));
    }
    const n = this.n = idx.size, square = () => Array.from({ length: n }, () => new Float64Array(n + 1)); this.A = square(); this.B = square(); this.rows = Array(n); this.gone = new Uint8Array(n); this.slots = new Int32Array(n * n); this.from = new Int32Array(n + 1); this.plan(); this.V = new Float64Array(n); this.V0 = new Float64Array(n); for (const k of this.K) k.set(k.st = k.test());
    this.moves = this.C.length > 0 || this.L.length > 0 || !!this.ac; this.timed = this.moves || this.G555.length > 0 || this.O.length > 0; this.bent = this.D.length + this.N.length + this.M.length > 0 || this.O.some(q => q.mul);
    /* A 555 with a small capacitor runs fast, so it is followed in smaller steps */
    const least = Math.min(...this.C.map(c => c.F)) * 1e6; this.max = Math.min(slowest, this.G555.length ? Math.max(4, Math.min(60, least * 600)) : this.moves ? 160 : 2000); this.floor = this.max / 128; this.event = this.max / 32; this.h = this.max / 16; this.h1 = 0; this.jump = true;
    /* Without an Uno, the − side of the first supply counts as 0 V */
    const src = first ? null : this.E.find(e => DEF[e.p.t].source || e.p.t === 'bat') || this.E[0]; this.zero = src ? src.b : -1;
    /* Nodes with any path to a board's power. Anything else is floating. */
    this.live = new Set(this.g.map(e => e.n)); for (let grew = true; grew;) { grew = false; for (const [a, b] of this.edges) if (this.live.has(a) !== this.live.has(b)) { this.live.add(a); this.live.add(b); grew = true } }
    if (o.was) {
      const w = o.was, twin = (l, k, copy) => this[l].forEach((c, i) => { const q = w[l].find(q => q.p.id === c.p.id && (k ? q[k] === c[k] : true)); if (q) copy(c, q) });
      twin('C', 'ka', (c, q) => { c.v = c.v1 = q.v; c.hi = q.hi; c.lo = q.lo }); twin('L', 'ka', (c, q) => { c.i = c.i1 = q.i }); twin('G555', 0, (c, q) => { c.q = q.q }); twin('O', 'ko', (c, q) => { c.st = q.st }); twin('U', 0, (c, q) => { c.q = q.q; c.was = q.was; c.lv = q.lv.slice(); c.on = q.on; q.hi.forEach((e, i) => { c.hi[i].g = e.g; c.lo[i].g = q.lo[i].g }) }); twin('E', 'ka', (c, q) => { c.over = q.over; c.cc = q.cc }); for (const l of ['G', 'K']) { const old = new Map(); for (const q of w[l]) (old.get(q.p.id) || old.set(q.p.id, []).get(q.p.id)).push(q); for (const c of this[l]) { const q = old.get(c.p.id)?.shift(); if (!q) continue; if (l === 'K') c.set(c.st = q.st); else if (c.st.length === q.st.length) { c.st = q.st.slice(); c.hi.g = q.hi.g; c.lo.g = q.lo.g } } }
      this.t = w.t; for (const e of this.v5) e.over = w.v5.find(q => q.key === e.key)?.over; for (const [k, i] of idx) { const j = w.idx.get(k); if (j !== undefined) this.V[i] = w.V[j] }
    }
  }
  /* The signal a pin carries, for finding out which module a sketch talks to */
  sig(key) { return (this.signal = this.signal || signalOf(this.f))(key) }
  powered(p) { let q = this.power.get(p); if (!q) { const [a, b, min] = DEF[p.t].pwr; this.power.set(p, q = [this.idx.get(this.f(p.id + ':' + a)), this.idx.get(this.f(p.id + ':' + b)), min]) } return q[0] !== undefined && q[1] !== undefined && this.V[q[0]] - this.V[q[1]] >= q[2] }
  at(key) { const i = this.idx.get(this.f(key)); return i === undefined ? null : this.V[i] }

  /* Everything that is a straight line at this moment: resistors, sources, capacitors, and switches as they stand */
  lines(A, dt, V) {
    const n = this.n, gmin = this.o.gmin || 1e-10, off = this.o.off, g = (a, b, x) => { A[a][a] += x; A[b][b] += x; A[a][b] -= x; A[b][a] -= x }, cur = (a, b, x) => { A[a][n] -= x; A[b][n] += x };
    for (let i = 0; i < n; i++) { A[i].fill(0); A[i][i] = gmin }
    if (this.zero >= 0) A[this.zero][this.zero] += 1;
    for (const e of this.g) { A[e.n][e.n] += e.g; A[e.n][n] += e.v * e.g }
    for (const e of this.io) { const p = e.pin; if (!p || !p.mode) continue; const y = p.mode === 1 ? 1 / 25 : 1 / 35000, v = this.level(e); A[e.n][e.n] += y; A[e.n][n] += v * y }
    if (this.src) g(this.src[0], this.src[1], 1e-12), cur(this.src[1], this.src[0], this.src[2]);
    for (const e of this.R) if (e.g) g(e.a, e.b, e.g);
    if (!off) for (const e of this.E) if (e.cc) { g(e.a, e.b, 1e-4); cur(e.b, e.a, e.cc * e.lim) } else { g(e.a, e.b, 1 / e.r); cur(e.b, e.a, e.v(this.t + dt) / e.r) }
    if (!off) for (const e of this.I) cur(e.a, e.b, e.i());
    if (dt) {
      const [a0, a1, a2] = this.weights(dt), k = 1e6 / dt;
      for (const c of this.C) { g(c.a, c.b, c.F * k * a0); cur(c.b, c.a, -c.F * k * (a1 * c.v + a2 * c.v1)) }
      for (const l of this.L) { const y = 1 / (l.r + l.H * k * a0); g(l.a, l.b, y); cur(l.a, l.b, -y * l.H * k * (a1 * l.i + a2 * l.i1)) }
    } else for (const l of this.L) g(l.a, l.b, 1 / l.r);
    if (off) return;
    for (const q of this.Q) if (q.st === 1) { g(q.i, q.o, 10); cur(q.o, q.i, 10 * q.drop * q.s) } else if (q.st === 2) { A[q.o][q.o] += 10; A[q.o][q.g] -= 10; A[q.i][q.o] -= 10; A[q.i][q.g] += 10; cur(q.i, q.o, 10 * q.vo * q.s) }
    for (const q of this.O) {
      const y = 1 / q.ro; if (q.st === 9 || q.mul) continue; if (q.st > 0) { if (q.oc) continue; g(q.vp, q.o, y); cur(q.o, q.vp, q.hi * y) } else if (q.st < 0) { g(q.o, q.vn, y); cur(q.vn, q.o, q.lo * y) }
      else { const k = y * 2e5, s = V[q.o] > (V[q.vp] + V[q.vn]) / 2 ? q.vp : q.vn; for (const [r, m] of [[q.o, 1], [s, -1]]) { const T = A[r]; T[q.o] += m * y; T[q.vp] -= m * y / 2; T[q.vn] -= m * y / 2; T[q.ip] -= m * k; T[q.im] += m * k; T[n] += m * k * 5e-4 } }
    }
  }
  /* The curved parts, replaced by their tangent at the present guess. Returns false when a guess had to be held back */
  curves(A, V) {
    const n = this.n; let ok = true;
    for (const d of this.D) {
      const v = V[d.a] - V[d.b]; d.v = v; junctionAt(v, d.m); const g = DEV.g + 1e-9, i = DEV.i - DEV.g * v; d.gd = g;
      A[d.a][d.a] += g; A[d.b][d.b] += g; A[d.a][d.b] -= g; A[d.b][d.a] -= g; A[d.a][n] -= i; A[d.b][n] += i;
    }
    for (const q of this.N) {
      const m = q.m, s = m.s, crit = .72; let x = s * (V[q.b] - V[q.e]), y = s * (V[q.b] - V[q.c]); const X = calmStep(x, q.vbe, crit), Y = calmStep(y, q.vbc, crit); if (Math.abs(x - X) > 1e-4 || Math.abs(y - Y) > 1e-4) ok = false;
      q.vbe = X; q.vbc = Y; bjtAt(X, Y, m); const { cbe, cbc, bbe, bbc } = DEV, ic = DEV.ic - cbe * X - cbc * Y, ib = DEV.ib - bbe * X - bbc * Y, C = A[q.c], B = A[q.b], E = A[q.e];
      C[q.b] += cbe + cbc; C[q.e] -= cbe; C[q.c] -= cbc; B[q.b] += bbe + bbc; B[q.e] -= bbe; B[q.c] -= bbc; E[q.b] -= cbe + cbc + bbe + bbc; E[q.e] += cbe + bbe; E[q.c] += cbc + bbc; C[n] -= s * ic; B[n] -= s * ib; E[n] += s * (ic + ib);
      C[q.c] += 1e-9; C[q.e] -= 1e-9; E[q.e] += 1e-9; E[q.c] -= 1e-9;
    }
    for (const q of this.M) {
      const m = q.m, s = m.s, w = s * (V[q.d] - V[q.s]) < 0, d = w ? q.s : q.d, e = w ? q.d : q.s; let x = s * (V[q.g] - V[e]), y = s * (V[d] - V[e]); if (q.sw === w) { x = Math.max(q.vgs - 1.5, Math.min(q.vgs + 1.5, x)); y = Math.min(q.vds + 6, y) } if (Math.abs(x - s * (V[q.g] - V[e])) > 1e-3) ok = false; q.sw = w; q.vgs = x; q.vds = y;
      fetAt(x, y, m); const { gm, gds } = DEV, i = s * (DEV.i - gm * x - gds * y), G = gds + 1e-9, T = A[d], U = A[e]; T[q.g] += gm; T[e] -= gm + G; T[d] += G; U[q.g] -= gm; U[e] += gm + G; U[d] -= G; T[n] -= i; U[n] += i;
    }
    for (const q of this.O) if (q.mul && q.st !== 9) {
      const [x1, x2, y1, y2, z] = q.x, y = 1 / q.ro, a = q.a = V[x1] - V[x2], b = q.b = V[y1] - V[y2], f = a * b / 10 + V[z], hi = V[q.vp] - q.hi, lo = V[q.vn] + q.lo, r = f > (V[q.vp] + V[q.vn]) / 2 ? q.vp : q.vn, clip = f > hi ? hi : f < lo ? lo : null;
      for (const [k, m] of [[q.o, 1], [r, -1]]) { const T = A[k]; T[q.o] += m * y; if (clip !== null) { T[n] += m * y * clip; continue } T[x1] -= m * y * b / 10; T[x2] += m * y * b / 10; T[y1] -= m * y * a / 10; T[y2] += m * y * a / 10; T[z] -= m * y; T[n] -= m * y * a * b / 10 }
    }
    return ok;
  }
  /* Did the new voltages stay close to the points the tangents were taken at? */
  still(V) {
    for (const d of this.D) if (Math.abs(V[d.a] - V[d.b] - d.v) > 1e-3) return false;
    for (const q of this.N) { const s = q.m.s; if (Math.abs(s * (V[q.b] - V[q.e]) - q.vbe) > 5e-4 || Math.abs(s * (V[q.b] - V[q.c]) - q.vbc) > 2e-3) return false }
    for (const q of this.M) { const s = q.m.s, d = q.sw ? q.s : q.d, e = q.sw ? q.d : q.s; if (Math.abs(s * (V[q.g] - V[e]) - q.vgs) > 1e-3 || Math.abs(s * (V[d] - V[e]) - q.vds) > 4e-3) return false }
    for (const q of this.O) if (q.mul && q.st !== 9 && (Math.abs(V[q.x[0]] - V[q.x[1]] - q.a) > 1e-3 || Math.abs(V[q.x[2]] - V[q.x[3]] - q.b) > 1e-3)) return false;
    return true;
  }
  /* Decides once in which order the nodes are solved: always the one with the fewest neighbors left. steps holds each node and the neighbors it still has */
  plan() {
    const n = this.n, near = range(n).map(() => new Set()), left = new Set(range(n)); for (const l of [...this.edges, ...this.sets]) for (const a of l) for (const b of l) if (a !== b) near[a].add(b);
    this.steps = []; while (left.size) { let p = -1; for (const i of left) if (p < 0 || near[i].size < near[p].size) p = i; left.delete(p); const l = [...near[p]]; for (const a of l) { near[a].delete(p); for (const b of l) if (a !== b) near[a].add(b) } this.steps.push([p, Int32Array.from(l)]) } this.order = Int32Array.from(this.steps.map(q => q[0]));
  }
  /* Solves A × V = the last column */
  gauss(A, V) {
    const n = this.n, S = this.steps;
    for (let s = 0; s < n; s++) {
      const p = S[s][0], l = S[s][1], m = l.length, R = A[p], piv = R[p], r = R[n], small = Math.abs(piv) * 1e9;
      for (let i = 0; i < m; i++) { const Q = A[l[i]], y = Q[p]; if (y === 0) continue; if (Math.abs(y) > small) return this.careful(A, V, s); const x = y / piv; for (let j = 0; j < m; j++) { const c = l[j]; Q[c] -= x * R[c] } Q[n] -= x * r; Q[p] = 0 }
    }
    for (let s = n - 1; s >= 0; s--) { const p = S[s][0], l = S[s][1], R = A[p]; let x = R[n]; for (let j = 0; j < l.length; j++) x -= R[l[j]] * V[l[j]]; V[p] = x / R[p] }
  }
  /* The same with a free choice of rows, for when a pivot is too small. What has been eliminated so far stays valid */
  careful(A, V) {
    const { n, order: P, rows: T, gone, slots: at, from } = this; let e = 0; gone.fill(0); for (let s = 0; s < n; s++) T[s] = A[P[s]];
    for (let s = 0; s < n; s++) {
      const col = P[s]; let m = s, best = Math.abs(T[s][col]), big = best; for (let k = s + 1; k < n; k++) { const x = Math.abs(T[k][col]); if (x > big) { big = x; m = k } } if (best < big * .1) { const q = T[s]; T[s] = T[m]; T[m] = q }
      const R = T[s], piv = R[col]; gone[col] = 1; from[s] = e; for (let c = 0; c < n; c++) if (R[c] !== 0 && !gone[c]) at[e++] = c; const a = from[s], r = R[n];
      for (let k = s + 1; k < n; k++) { const Q = T[k], y = Q[col]; if (y === 0) continue; const x = y / piv; for (let i = a; i < e; i++) { const c = at[i]; Q[c] -= x * R[c] } Q[n] -= x * r }
    }
    from[n] = e; for (let s = n - 1; s >= 0; s--) { const R = T[s]; let x = R[n]; for (let i = from[s]; i < from[s + 1]; i++) { const c = at[i]; x -= R[c] * V[c] } V[P[s]] = x / R[P[s]] }
  }
  /* Weights of the present, last and earlier value in a rate of change. First order right after a jump, second order otherwise */
  weights(dt) { if (this.jump) return [1, -1, 0]; const r = dt / this.h1; return r > 2.4 ? [1, -1, 0] : [(1 + 2 * r) / (1 + r), -(1 + r), r * r / (1 + r)] }
  newton(dt, shunt = 0, tries = 60) {
    const { A, B, V, n } = this; this.lines(B, dt, V); if (shunt) for (let i = 0; i < n; i++) B[i][i] += shunt;
    if (!this.bent || this.o.off) { this.gauss(B, V); return true }
    for (let it = 0; it < tries; it++) { for (let i = 0; i < n; i++) A[i].set(B[i]); const ok = this.curves(A, V); this.gauss(A, V); if (ok && this.still(V)) return true }
    return false;
  }
  /* Finds voltages and switch states that agree with each other. False means it could not, so take a smaller step */
  solve(dt) {
    for (const q of this.O) q.flip = 0;
    for (let round = 0; round < 60; round++) {
      if (!this.newton(dt)) { if (dt > this.floor) return false; for (const s of [1e-1, 1e-2, 1e-3, 1e-4, 1e-5]) this.newton(dt, s, 40); if (!this.newton(dt)) this.rough = (this.rough || 0) + 1 }
      if (!this.settleStates()) return true;
    } return true;
  }
  settleStates() {
    const { V } = this; let change = false; if (this.o.off) return false;
    for (const q of this.Q) { const s = q.s, vi = s * (V[q.i] - V[q.g]), want = Math.min(q.vo, vi - q.drop), st = want <= 0 || s * (V[q.o] - V[q.g]) > want + 1e-6 ? 0 : vi > q.vo + q.drop ? 2 : 1; if (st !== q.st) { q.st = st; change = true } }
    for (const e of this.E) if (e.lim) { const v = V[e.a] - V[e.b], want = e.v(this.t), i = (want - v) / e.r; let cc = e.cc || 0; if (!cc) cc = i > e.lim * 1.0001 ? 1 : i < -e.lim * 1.0001 ? -1 : 0; else if (cc > 0 ? v > want : v < want) cc = 0; if (cc !== (e.cc || 0)) { e.cc = cc; change = true } }
    for (const q of this.O) {
      const p = V[q.vp], m = V[q.vn], x = V[q.ip] - V[q.im] + 5e-4, up = (p - m) / 2 - q.hi, dn = q.lo - (p - m) / 2; let st = q.st;
      if (q.mul) st = p - m < (q.min || 8) ? 9 : 0; else if (p - m < 2.4) st = 9; else if (st === 9) st = x > 0 ? 1 : -1; else if (q.oc) { if (q.flip < 4 && (x > 0 ? 1 : -1) !== st) { st = -st; q.flip++ } }
      else if (st === 0 && !q.mul) { if (x * 2e5 > up + 1e-6) st = 1; else if (x * 2e5 < dn - 1e-6) st = -1 } else if (!q.mul && (st > 0 ? x * 2e5 < up : x * 2e5 > dn)) st = q.flip++ || st * x > 0 ? 0 : -st;
      if (st !== q.st) { q.st = st; change = true }
    }
    for (const x of this.G) {
      const vcc = V[x.vcc] - V[x.gnd], on = vcc > 2; x.ins.forEach((k, i) => { const r = (V[k] - V[x.gnd]) / (vcc || 1); if (r > .6) x.st[i] = true; else if (r < .4) x.st[i] = false });
      const out = on && !!x.fn(...x.st), hi = on && out ? 1 / 40 : 0, lo = on && !out ? 1 / 40 : 0; if (hi !== x.hi.g || lo !== x.lo.g) { x.hi.g = hi; x.lo.g = lo; change = true }
    }
    /* Every chip reads its inputs before any output changes, so chips that share a clock pass their old values along */
    for (const u of this.U) {
      const vcc = V[u.vcc] - V[u.gnd], on = vcc > 2, m = u.m; if (!on) { if (u.on) { u.on = false; u.q = m.q0 ?? 0; u.was = null; for (const e of u.hi) e.g = 0; for (const e of u.lo) e.g = 0; change = true } continue }
      for (let i = 0; i < u.in.length; i++) { const r = (V[u.in[i]] - V[u.gnd]) / vcc; if (r > .6) u.lv[i] = 1; else if (r < .4) u.lv[i] = 0 } const now = u.lv.slice(); if (m.step) u.q = m.step(u.q, now, u.was || now, u.c, u); u.was = now; u.on = true;
      const o = m.out(u.q, now, u.c); for (let i = 0; i < u.hi.length; i++) { const v = o[i], h = v && !m.oc ? 1 / 40 : 0, l = v === 0 || v === false ? 1 / 40 : 0; if (h !== u.hi[i].g || l !== u.lo[i].g) { u.hi[i].g = h; u.lo[i].g = l; change = true } }
    }
    for (const k of this.K) { const s = k.test(k.st); if (s !== k.st) { k.set(k.st = s); change = true } }
    return change;
  }
  /* The 555 compares after each step, and its output changes in the next one */
  timers(apply) {
    const { V } = this; let flip = false;
    for (const x of this.G555) {
      const vcc = V[x.vcc] - V[x.gnd], on = vcc > 3, r = k => (V[k] - V[x.gnd]), ct = r(x.ct); let q = x.q;
      if (!on || r(x.rs) < .7) q = false; else if (r(x.tr) < ct / 2) q = true; else if (r(x.th) > ct) q = false; if (q !== x.q) flip = true; if (!apply) continue; x.q = q;
      x.hi.g = on && q ? 1 / 30 : 0; x.lo.g = on && !q ? 1 / 20 : 0; x.dis.g = on && !q ? 1 / 15 : 0;
    } return flip;
  }
  /* The voltage a pin gives: its board's own HIGH, or something between for a pin with a real analog output */
  level(e) { const p = e.pin; return p.mode === 2 ? e.top : p.av ?? (this.high(p) ? e.top : 0) }
  high(p) { return p.per ? ((this.t - p.ph) % p.per + p.per) % p.per < p.duty * p.per - 1e-6 : !!p.hi }

  /* Move time forward to `to`, stopping at every PWM edge and every corner of a generator's wave */
  advance(to) {
    let guard = 0;
    while (this.t < to - 1e-4 && guard++ < 200000) {
      let dt = to - this.t, edge = false; if (this.timed) dt = Math.min(dt, this.h);
      for (const e of this.io) { const p = e.pin; if (p && p.per && p.mode === 1) { const x = ((this.t - p.ph) % p.per + p.per) % p.per, d = p.duty * p.per, w = x < d - 1e-6 ? d - x : p.per - x; if (w > 1e-3 && w + 1e-3 <= dt) { dt = w + 1e-3; edge = true } } }
      if (this.ac) for (const e of this.E) if (e.edge) { const w = e.edge(this.t); if (w > 1e-6 && w <= dt) { dt = w + 1e-6; edge = true } }
      for (const f of this.beats) { const w = f(this.t); if (w > 1e-6 && w + 1e-4 <= dt) { dt = w + 1e-4; edge = true } }
      this.step(dt); if (edge) { this.jump = true; this.h = Math.min(this.h, this.max / 16) }
    }
  }
  /* The voltages for the pins as they are right now, without moving time */
  settle() { if (!this.timed) this.lookup() }
  states() { return { V: this.V.slice(), D: this.D.map(d => d.v), N: this.N.map(q => [q.vbe, q.vbc]), M: this.M.map(q => [q.vgs, q.vds, q.sw]), G: this.G.map(x => [x.hi.g, x.lo.g, x.st.slice()]), Q: this.Q.map(q => q.st), K: this.K.map(k => k.st), O: this.O.map(q => q.st), E: this.E.map(e => e.cc), U: this.U.length ? this.U.map(u => [u.q, u.was, u.lv.slice(), u.on, u.hi.map(e => e.g), u.lo.map(e => e.g)]) : null } }
  recall(s) {
    this.V.set(s.V); this.D.forEach((d, i) => { d.v = s.D[i] }); this.N.forEach((q, i) => { [q.vbe, q.vbc] = s.N[i] }); this.M.forEach((q, i) => { [q.vgs, q.vds, q.sw] = s.M[i] }); this.G.forEach((x, i) => { [x.hi.g, x.lo.g] = s.G[i]; x.st = s.G[i][2].slice() });
    if (s.U) this.U.forEach((u, i) => { const x = s.U[i]; u.q = x[0]; u.was = x[1]; u.lv = x[2].slice(); u.on = x[3]; u.hi.forEach((e, k) => { e.g = x[4][k] }); u.lo.forEach((e, k) => { e.g = x[5][k] }) });
    this.Q.forEach((q, i) => { q.st = s.Q[i] }); this.O.forEach((q, i) => { q.st = s.O[i] }); this.E.forEach((e, i) => { e.cc = s.E[i] }); this.K.forEach((k, i) => { if (k.st !== s.K[i]) k.set(k.st = s.K[i]) });
  }
  lookup() {
    let key = ''; for (const e of this.io) { const p = e.pin; key += !p || !p.mode ? 0 : p.mode === 2 ? 1 : p.av !== undefined ? 'a' + p.av : this.high(p) ? 3 : 2 } for (const k of this.K) key += ',' + (k.key ? k.key() : k.st); for (const x of this.G) key += x.hi.g ? 1 : 0; for (const u of this.U) key += ';' + (u.on ? u.q + '.' + u.was.join('') : '-');
    const hit = this.cache.get(key); if (hit) return this.recall(hit);
    this.solve(0); if (this.E.length || this.G.length || this.K.length || this.U.length) this.solve(0); if (this.cache.size > 4000) this.cache.clear(); this.cache.set(key, this.states());
  }
  /* One step of at most dt. It is taken again with a shorter step when a switch flips in the middle of it, or the voltages bend too sharply */
  step(dt) {
    const { V } = this;
    if (!this.timed) this.lookup(); else {
      const was = this.states(), chips = () => this.U.some((u, i) => u.hi.some((e, k) => e.g !== was.U[i][4][k])), some = (l, k) => this[l].some((q, i) => q.st !== was[k][i] && !q.soft);
      for (; ;) {
        let ok = this.solve(dt), worst = 0; if (ok && dt > this.event && (some('O', 'O') || some('K', 'K') || this.G.some((x, i) => x.hi.g !== was.G[i][0]) || chips() || this.timers())) ok = false;
        if (ok && !this.jump && this.h1) {
          const r = dt / this.h1; for (const c of this.C) worst = Math.max(worst, Math.abs(V[c.a] - V[c.b] - c.v - (c.v - c.v1) * r) / (2e-5 + .01 * (c.hi - c.lo)));
          if (this.L.length) { const [a0, a1, a2] = this.weights(dt), k = 1e6 / dt; for (const l of this.L) { const i = (V[l.a] - V[l.b] - l.H * k * (a1 * l.i + a2 * l.i1)) / (l.r + l.H * k * a0); worst = Math.max(worst, Math.abs(i - l.i - (l.i - l.i1) * r) / (2e-8 + .01 * (l.hi - l.lo))) } } if (worst > 4 && dt > this.floor) ok = false;
        }
        if (ok) { this.h = Math.max(this.floor, Math.min(this.max, worst > 1 ? dt * .7 : worst > .4 ? Math.max(dt, this.h * .5) : Math.max(this.h, dt) * 1.6)); break }
        this.recall(was); dt = Math.max(this.floor, dt / 4); this.h = dt;
      }
      const [a0, a1, a2] = this.weights(dt), k = 1e6 / dt, track = (e, x) => { e.hi = Math.max(x, e.hi - (e.hi - x) * .02); e.lo = Math.min(x, e.lo + (x - e.lo) * .02) };
      for (const c of this.C) { const v = V[c.a] - V[c.b]; c.I = c.F * k * (a0 * v + a1 * c.v + a2 * c.v1); c.v1 = c.v; c.v = v; track(c, v) } for (const l of this.L) { const i = (V[l.a] - V[l.b] - l.H * k * (a1 * l.i + a2 * l.i1)) / (l.r + l.H * k * a0); l.i1 = l.i; l.I = l.i = i; track(l, i) }
      this.h1 = dt; this.jump = some('O', 'O') || some('K', 'K') || some('Q', 'Q') || this.G.some((x, i) => x.hi.g !== was.G[i][0]) || chips() || this.timers(1); if (this.jump) this.h = Math.min(this.h, this.max / 16);
    }
    this.tally(dt); this.t += dt;
  }
  tally(dt) {
    const { V } = this, s = dt; this.span += dt;
    for (const e of this.R) e.I = (V[e.a] - V[e.b]) * e.g; for (const d of this.D) { junctionAt(V[d.a] - V[d.b], d.m); d.I = DEV.i } if (!this.timed) for (const l of this.L) l.I = l.i = (V[l.a] - V[l.b]) / l.r;
    for (const e of this.E) e.I = e.cc ? -e.cc * e.lim : -(e.v(this.t + dt) - (V[e.a] - V[e.b])) / e.r; for (const e of this.I) e.I = e.i();
    for (const l of [this.R, this.D, this.C, this.L, this.E, this.I]) for (const e of l) { const v = V[e.a] - V[e.b]; e.sI += e.I * s; e.sV += v * s; e.sQ += e.I * e.I * s; if (e.buz) { const k = e.buz === 1 ? 2.2 : e.buz, up = v > k; if (up && !e.was) e.n = (e.n || 0) + 1; if (up || v < (k > 1 ? 1 : 0)) e.was = up } }
    for (const q of this.N) { bjtAt(q.m.s * (V[q.b] - V[q.e]), q.m.s * (V[q.b] - V[q.c]), q.m); q.ic = q.m.s * DEV.ic; q.ib = q.m.s * DEV.ib; q.sI += q.ic * s; q.sB += q.ib * s; q.sV += (V[q.c] - V[q.e]) * s }
    for (const q of this.M) { const m = q.m.s, x = m * (V[q.d] - V[q.s]); fetAt(m * (V[q.g] - V[x < 0 ? q.d : q.s]), Math.abs(x), q.m); q.I = m * (x < 0 ? -DEV.i : DEV.i); q.sI += q.I * s; q.sV += (V[q.d] - V[q.s]) * s }
    for (const q of this.O) { const p = V[q.vp], m = V[q.vn], o = V[q.o]; q.I = q.st === 9 || (q.oc && q.st > 0) ? 0 : q.mul ? (Math.max(m + q.lo, Math.min(p - q.hi, (V[q.x[0]] - V[q.x[1]]) * (V[q.x[2]] - V[q.x[3]]) / 10 + V[q.x[4]])) - o) / q.ro : ((q.st > 0 ? p - q.hi : q.st < 0 ? m + q.lo : (p + m) / 2 + 2e5 * (V[q.ip] - V[q.im] + 5e-4)) - o) / q.ro; q.sI += q.I * s }
    for (const q of this.Q) { const v = V[q.o] - V[q.g]; q.I = q.st === 2 ? (q.vo * q.s - v) * 10 : q.st === 1 ? (V[q.i] - V[q.o] - q.drop * q.s) * 10 : 0; q.sW += Math.max(0, (V[q.i] - V[q.o]) * q.I) * s; q.sI += q.I * s }
    for (const e of this.g) { e.I = (e.v - V[e.n]) * e.g; e.sI += e.I * s }
    for (const e of this.io) { const p = e.pin, y = !p || !p.mode ? 0 : p.mode === 1 ? 1 / 25 : 1 / 35000; e.I = y ? (this.level(e) - V[e.n]) * y : 0; e.sI += e.I * s; e.peak = Math.max(e.peak, Math.abs(e.I)) }
    if (this.pr) this.pr.add(this.t, this.t + dt, V, this.timed);
  }
  /* Averages since the last call, by part. Starts a new averaging window. */
  take() {
    const T = this.span || 1, out = {}, slot = id => out[id] || (out[id] = { mA: 0, V: 0, all: [] });
    for (const l of [this.R, this.D, this.C, this.L, this.E, this.I]) for (const e of l) {
      e.aI = e.sI / T; if (e.main) { const o = slot(e.p.id), mA = e.aI * 1000; o.all.push(mA); if (o.all.length === 1) { o.mA = mA; o.V = e.sV / T; o.rms = Math.sqrt(e.sQ / T) * 1000 } }
      if (e.max) { e.over = Math.sqrt(e.sQ / T) > e.max && this.span > 4000 ? (e.over || 0) + this.span : 0; if (e.over > 9e4) this.trip = e.why } if (e.buz) { slot(e.p.id).hz = e.n > 1 ? e.n / T * 1e6 : 0; e.n = 0 }
      e.sI = e.sV = e.sQ = 0;
    }
    for (const q of this.N) { q.aC = q.sI / T; q.aB = q.sB / T; if (q.main) { const o = slot(q.p.id); o.mA = q.aC * 1000; o.V = q.sV / T } q.sI = q.sB = q.sV = 0 }
    for (const q of this.M) { q.aI = q.sI / T; if (q.main) { const o = slot(q.p.id); o.mA = q.aI * 1000; o.V = q.sV / T } q.sI = q.sV = 0 } for (const q of this.O) { q.aI = q.sI / T; q.sI = 0 }
    for (const q of this.Q) { q.aI = q.sI / T || 0; const o = slot(q.p.id); o.W = q.sW / T; o.mA = q.aI * 1000; o.V = this.V[q.o] - this.V[q.g]; q.sW = q.sI = 0 }
    for (const e of [...this.g, ...this.io]) { e.aI = e.sI / T; e.sI = 0 }
    for (const e of this.v5) { e.over = Math.abs(e.aI) > .6 ? (e.over || 0) + T : 0; if (e.over > 5e4) this.trip = `The ${boardName(e.key.split(':')[0])}’s 5 V pin is shorted or overloaded.` }
    this.over = this.io.filter(e => e.peak * 1000 > e.lim * 1.125 && e.pin.mode === 1).map(e => [e.i, e.peak * 1000, e.u]); for (const e of this.io) e.peak = 0;
    this.span = 0; return out;
  }
  /* The pin of a packed chip that an inner pin is joined to, if any */
  outer(k) { this.gates = this.gates || new Map(); let g = this.gates.get(k); if (g === undefined) { const id = k.slice(0, k.indexOf('/')), p = this.tops.find(q => q.id === id), r = this.f(k); g = p ? DEF[p.t].pins.map(([n]) => id + ':' + n).find(q => this.f(q) === r) || null : null; this.gates.set(k, g) } return g }
  /* Current pushed into the wiring at each pin, for the animated wires */
  flows() {
    const J = new Map(), put = (k, i) => { if (k.includes('/')) { k = this.outer(k); if (!k) return } J.set(k, (J.get(k) || 0) + i) };
    for (const l of [this.R, this.D, this.C, this.L, this.E, this.I]) for (const e of l) if (e.aI) { put(e.ka, -e.aI); put(e.kb, e.aI) }
    for (const q of this.N) if (q.aC || q.aB) { put(q.kc, -q.aC); put(q.kb, -q.aB); put(q.ke, q.aC + q.aB) }
    for (const q of this.M) if (q.aI) { put(q.kd, -q.aI); put(q.ks, q.aI) } for (const q of this.O) if (q.aI) { put(q.ko, q.aI); put(q.aI > 0 ? q.kp : q.kn, -q.aI) }
    for (const q of this.Q) if (q.aI) { put(q.ki, -q.aI); put(q.ko, q.aI) }
    for (const e of [...this.g, ...this.io]) if (e.aI) put(e.key, e.aI);
    return J;
  }
  /* Small signals: how every node answers a 1 V sine from source `src` at f hertz. Returns [real, imaginary] */
  small(src, f) {
    const n = this.n, w = TAU * f, A = Array.from({ length: n }, () => new Float64Array(n + 1)); if (!this.real) { this.real = Array.from({ length: n }, () => new Float64Array(n + 1)); const l = this.L; this.L = []; this.lines(this.real, 0, this.V); this.curves(this.real, this.V); this.L = l }
    const re = this.real.map(r => { const x = r.slice(); x[n] = 0; return x }), im = A, y = (M, a, b, x) => { M[a][a] += x; M[b][b] += x; M[a][b] -= x; M[b][a] -= x };
    for (const c of this.C) y(im, c.a, c.b, w * c.F); for (const l of this.L) { const x = w * l.H, d = l.r * l.r + x * x; y(re, l.a, l.b, l.r / d); y(im, l.a, l.b, -x / d) } re[src.a][n] += 1 / src.r; re[src.b][n] -= 1 / src.r;
    const mag = (r, c) => Math.abs(re[r][c]) + Math.abs(im[r][c]);
    for (let i = 0; i < n; i++) {
      let m = i; for (let k = i + 1; k < n; k++) if (mag(k, i) > mag(m, i)) m = k;[re[i], re[m]] = [re[m], re[i]];[im[i], im[m]] = [im[m], im[i]]; const d = re[i][i] ** 2 + im[i][i] ** 2;
      for (let k = i + 1; k < n; k++) { const a = re[k][i], b = im[k][i]; if (!a && !b) continue; const p = (a * re[i][i] + b * im[i][i]) / d, q = (b * re[i][i] - a * im[i][i]) / d; for (let c = i; c <= n; c++) { re[k][c] -= p * re[i][c] - q * im[i][c]; im[k][c] -= p * im[i][c] + q * re[i][c] } }
    }
    const X = new Float64Array(n), Y = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let a = re[i][n], b = im[i][n]; for (let c = i + 1; c < n; c++) { a -= re[i][c] * X[c] - im[i][c] * Y[c]; b -= re[i][c] * Y[c] + im[i][c] * X[c] } const d = re[i][i] ** 2 + im[i][i] ** 2; X[i] = (a * re[i][i] + b * im[i][i]) / d; Y[i] = (b * re[i][i] - a * im[i][i]) / d } return [X, Y];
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
/* rigs: the pins of every board by id */
function analyse(press, rigs, ms = 320) {
  const c = new Circuit({ press, rigs });
  if (c.timed) { const t0 = performance.now(), end = c.moves ? ms * 1000 : 2e4, go = (to, budget) => { while (c.t < to && performance.now() - t0 < budget) c.advance(Math.min(to, c.t + c.max * 60)) }; go(end * .7, 60); c.take(); c.trip = null; go(Math.max(end, c.t + c.max * 60), 90) } else { c.settle(); c.step(1e5) }
  const out = c.take(); return { c, out };
}
/* Resistance between two points with the power off, like a multimeter on Ω */
function measureOhms(a, b) {
  if (connect(pressed)(a) === connect(pressed)(b)) return 0;
  const c = new Circuit({ press: pressed, pins: [], off: true, gmin: 1e-11 }), x = c.idx.get(c.f(a)), y = c.idx.get(c.f(b)); if (x === undefined || y === undefined) return Infinity;
  c.g = []; for (const l of [c.G, c.G555]) for (const e of l) { e.hi.g = e.lo.g = 0; if (e.dis) e.dis.g = 0 } c.G = []; c.U = []; c.G555 = []; c.K = []; c.src = [x, y, 1e-6]; c.solve(0);
  const r = (c.V[x] - c.V[y]) / 1e-6; return r > 2e7 ? Infinity : Math.abs(r);
}
/* The circuit at rest: generators at their offset, capacitors open, inductors as plain wire */
function atRest(press = pressed) { const c = new Circuit({ press, pins: [] }); for (const e of c.E) if (e.rest) e.v = e.rest; c.solve(0); c.solve(0); return c }
/* Gain in decibels and phase in degrees from generator `id` to the voltage between two pins, for each frequency */
function bode(id, a, b, freqs, press) {
  const c = atRest(press), src = c.E.find(e => e.p.id === id), x = c.idx.get(c.f(a)), y = c.idx.get(c.f(b)); if (!src || x === undefined || y === undefined) return null;
  return freqs.map(f => { const [re, im] = c.small(src, f), p = re[x] - re[y], q = im[x] - im[y]; return { f, db: 20 * Math.log10(Math.max(1e-9, Math.hypot(p, q))), deg: Math.atan2(q, p) * 180 / Math.PI } });
}
/* Volts across and milliamps through part `id` while supply `src` sweeps from lo to hi. fix sets other supplies, as { id: volts }. Returns [[volts, mA, supply] …] */
function curve(src, id, lo, hi, n = 121, press = pressed, fix) {
  const c = new Circuit({ press, pins: [] }), e = c.E.find(e => e.p.id === src); if (!e) return null; for (const q of c.E) if (q !== e && q.rest) q.v = q.rest; for (const k in fix) { const q = c.E.find(q => q.p.id === k); if (q) q.v = () => fix[k] } let v = lo; e.v = () => v;
  return range(n).map(i => { v = lo + (hi - lo) * i / (n - 1); c.solve(0); c.solve(0); c.tally(1); const o = c.take()[id] || { V: 0, mA: 0 }; return [o.V, o.mA, v] });
}
