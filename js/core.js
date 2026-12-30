/* WireItUp — circuit data: parts, wires, connections and the wire router. */
'use strict';
const WX = 100, WY = 50;                       // size of the mat, in pitches
let S = { parts: [], wires: [], n: 1, sig: 0 }; // the open circuit. S.code is the sketch, S.pr the probes
let pinMap = new Map(), pressed = new Set(), nets = null;

const rot = (x, y, r) => { for (let i = 0; i < r; i++)[x, y] = [-y, x]; return [x, y] };
const pinsOf = p => DEF[p.t].pins.map(([n, x, y]) => { const q = rot(x, y, p.r); return { key: p.id + ':' + n, p, n, x: p.x + q[0], y: p.y + q[1] } });
const bodyOf = p => { const b = DEF[p.t].body, a = rot(b[0], b[1], p.r), c = rot(b[2], b[3], p.r); return [p.x + Math.min(a[0], c[0]), p.y + Math.min(a[1], c[1]), p.x + Math.max(a[0], c[0]), p.y + Math.max(a[1], c[1])] };
const inBox = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const part = id => S.parts.find(p => p.id === id), kind = t => S.parts.filter(p => p.t === t);
/* Boards that run code. uno() is the board in question: the one whose sketch is running right now, or else the one whose code is open (S.board).
   S.code is the sketch of that open board, and S.codes keeps the sketches of the others by id */
let onBoard = null; const MAXBOARDS = 4, boards = () => S.parts.filter(p => DEF[p.t].brain), uno = () => { for (const id of [onBoard, S.board]) { const p = id && part(id); if (p && DEF[p.t].brain) return p } return S.parts.find(p => DEF[p.t].brain) };
/* What to call a board: Uno, or Uno 1 and Uno 2 when there are more of a kind */
const boardName = id => { const p = part(id), l = p ? kind(p.t) : [], n = p ? BOARDS[p.t].short : 'Uno'; return l.length > 1 ? `${n} ${l.indexOf(p) + 1}` : n };
/* Its whole name, as on the tag above it: Arduino Uno R3 */
const boardTitle = id => { const p = part(id), l = kind(p.t); return DEF[p.t].name + (l.length > 1 ? `, number ${l.indexOf(p) + 1}` : '') };
const inBoard = (id, f) => { const was = onBoard; onBoard = id; try { return f() } finally { onBoard = was } };
const pinIndex = parts => { const m = new Map(); for (const p of parts) for (const q of pinsOf(p)) m.set(q.key, q); return m };
const indexPins = () => { pinMap = pinIndex(S.parts) };
/* A wire can be left with one loose end. That end is always w.b, named '@' + the wire's id, and lies on the mat at w.e */
const isLoose = w => w.b[0] === '@';
const spot = k => pinMap.get(k) || (k && k[0] === '@' && (w => w && { key: k, x: w.e[0], y: w.e[1] })(S.wires.find(w => w.b === k))) || undefined;

/* Which pins carry the same signal. It goes on through a resistor of up to 10 kΩ and through a level converter, so protecting a pin
   doesn't cut the talk between a board and a module. Supplies end it: the lower half of a voltage divider only leads to GND. */
function signalOf(f) {
  const stop = new Set(), up = new Map(), find = k => { let r = f(k); while (up.has(r)) r = up.get(r); return r }, join = (a, b) => { a = find(a); b = find(b); if (a !== b && !stop.has(a) && !stop.has(b)) up.set(a, b) };
  for (const p of S.parts) { const d = DEF[p.t]; for (const [n] of d.pins) if (d.brain ? /^(GND|5V|3V3|VIN|RST|RESET|AREF|IOREF)/.test(n) : d.source || p.t === 'bat' || d.pwr?.slice(0, 2).includes(n)) stop.add(f(p.id + ':' + n)) }
  for (const p of S.parts) { if (p.t === 'res' && p.v <= 1e4) join(p.id + ':1', p.id + ':2'); for (const [a, b] of DEF[p.t].passes || []) join(p.id + ':' + a, p.id + ':' + b) } return find;
}

/* ---------- Connections. Returns find(pinKey): pins with the same answer are joined. ---------- */
function connect(press, parts = S.parts, wires = S.wires, pins = parts === S.parts ? pinMap : pinIndex(parts)) {
  const up = new Map(), find = k => { let r = k; while (up.has(r)) r = up.get(r); return r }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) up.set(a, b) };
  const at = new Map();
  for (const q of pins.values()) { const k = q.x * 1000 + q.y; at.has(k) ? join(q.key, at.get(k)) : at.set(k, q.key) }
  for (const p of parts) {
    const k = n => p.id + ':' + n;
    for (const [x, y] of DEF[p.t].joints || []) join(k(x), k(y));
    if (p.t === 'btn') { join(k('L1'), k('L2')); join(k('R1'), k('R2')); if (press === true || press.has(p.id)) join(k('L1'), k('R1')) }
    if (p.t === 'sw' && p.c.on !== null) join(k('C'), k(p.c.on ? '2' : '1'));
    if (p.t === 'seg') join(k('K1'), k('K2'));
    DEF[p.t].join?.(p, k, join, press);
    if (p.t === 'bb') for (const [n] of bbPins) { const m = n.match(/^([a-z]+)(\d+)$/), r = m[1]; if (r.length === 2) join(k(n), k(r + '1')); else join(k(n), k(('abcde'.includes(r) ? 'a' : 'f') + m[2])) }
  }
  for (const w of wires) isLoose(w) ? up.set(w.b, find(w.a)) : join(w.a, w.b);
  return find;
}

/* ---------- Small binary heap shared by the routers ---------- */
class Heap {
  constructor() { this.k = []; this.v = [] }
  get size() { return this.k.length }
  push(k, v) { const { k: K, v: V } = this; let i = K.length; K.push(k); V.push(v); while (i) { const j = (i - 1) >> 1; if (K[j] <= k) break; K[i] = K[j]; V[i] = V[j]; i = j } K[i] = k; V[i] = v }
  pop() { const { k: K, v: V } = this, out = V[0], k = K.pop(), l = V.pop(), n = K.length; if (n) { let i = 0; for (; ;) { let j = 2 * i + 1; if (j >= n) break; if (j + 1 < n && K[j + 1] < K[j]) j++; if (K[j] >= k) break; K[i] = K[j]; V[i] = V[j]; i = j } K[i] = k; V[i] = l } return out }
}

/* ---------- Wire router: A* on a half-pitch grid, so wires run between the holes ---------- */
const GX = WX * 2 + 1, GY = WY * 2 + 1, NC = GX * GY, DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const cost = new Float32Array(NC), occ = [new Uint8Array(NC), new Uint8Array(NC)];
const gScore = new Float32Array(NC * 4), from = new Int32Array(NC * 4), seen = new Int32Array(NC * 4), done = new Int32Array(NC * 4); let stamp = 0;
function buildCost() {
  cost.fill(1);
  const add = (b, v) => { for (let y = Math.max(0, Math.ceil(b[1] * 2)); y <= Math.min(GY - 1, b[3] * 2); y++)for (let x = Math.max(0, Math.ceil(b[0] * 2)); x <= Math.min(GX - 1, b[2] * 2); x++)cost[y * GX + x] += v };
  for (const p of S.parts) add(bodyOf(p), DEF[p.t].sock ? 5 : p.t === 'bb' ? .15 : DEF[p.t].big ? 14 : 25);
  for (const q of pinMap.values()) { const i = q.y * 2 * GX + q.x * 2; if (i >= 0 && i < NC) cost[i] += 6 }
}
const mark = w => w.cells.forEach((c, i) => { const n = w.cells[i + 1]; if (n !== undefined) { const d = Math.abs(n - c) === 1 ? 0 : 1; occ[d][c] = occ[d][n] = 1 } });
function buildOcc(skip) { occ[0].fill(0); occ[1].fill(0); for (const w of S.wires) if (!skip.has(w) && w.cells) mark(w) }
function route(ax, ay, bx, by) {
  const s = ay * 2 * GX + ax * 2, gx = bx * 2, gy = by * 2, goal = gy * GX + gx, h = new Heap(); stamp++;
  for (let d = 0; d < 4; d++) { const n = s * 4 + d; gScore[n] = 0; seen[n] = stamp; from[n] = -1; h.push(0, n) }
  let end = -1;
  while (h.size) {
    const n = h.pop(); if (done[n] === stamp) continue; done[n] = stamp;
    const c = n >> 2, d = n & 3; if (c === goal) { end = n; break }
    const x = c % GX, y = (c / GX) | 0;
    for (let e = 0; e < 4; e++) {
      if (((e + 2) & 3) === d && c !== s) continue;
      const X = x + DX[e], Y = y + DY[e]; if (X < 0 || Y < 0 || X >= GX || Y >= GY) continue;
      const m = Y * GX + X, ax2 = e & 1;
      let g = gScore[n] + (m === goal ? 1 : cost[m]) + (e === d ? 0 : 3);
      if (occ[ax2][m]) g += 12; if (occ[ax2 ^ 1][m]) g += 2;
      const k = m * 4 + e;
      if (seen[k] !== stamp || g < gScore[k]) { seen[k] = stamp; gScore[k] = g; from[k] = n; h.push(g + Math.abs(X - gx) + Math.abs(Y - gy), k) }
    }
  }
  const cells = []; for (let n = end; n >= 0; n = from[n]) cells.push(n >> 2);
  return cells.reverse();
}
/* quick: draw simple elbows while dragging many wires at once, then route properly on drop */
function reroute(list, quick) {
  indexPins(); const set = new Set(list); if (!set.size) return; const fast = quick && set.size > 5;
  if (!fast) { buildCost(); buildOcc(set) }
  const len = w => { const a = spot(w.a), b = spot(w.b); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) };
  [...set].sort((a, b) => !!b.m - !!a.m || len(a) - len(b)).forEach(w => {
    const a = spot(w.a), b = spot(w.b); adapt(w, a, b);
    w.cells = w.m ? cellsOf(w.m) : fast ? cellsOf([[a.x * 2, a.y * 2], [a.x * 2, b.y * 2], [b.x * 2, b.y * 2]]) : route(a.x, a.y, b.x, b.y); if (!fast) mark(w)
  });
}
/* Hand-placed wires keep their corners in w.m, as [x, y] on the half-pitch grid */
const corners = cells => { const q = cells.map(c => [c % GX, (c / GX) | 0]); return q.filter((p, i) => !i || i === q.length - 1 || (q[i - 1][0] !== q[i + 1][0] && q[i - 1][1] !== q[i + 1][1])) };
function cellsOf(m) { const out = [m[0][1] * GX + m[0][0]]; for (let i = 1; i < m.length; i++) { let [x, y] = m[i - 1]; const [X, Y] = m[i]; while (x !== X || y !== Y) { x += Math.sign(X - x); y += Math.sign(Y - y); out.push(y * GX + x) } } return out }
function simplify(m) {
  for (let i = 1; i < m.length;) {
    const [a, b, c] = [m[i - 1], m[i], m[i + 1]];
    if (a[0] === b[0] && a[1] === b[1] && m.length > 2) { m.splice(c ? i : i - 1, 1); i = Math.max(1, i - 1) }
    else if (c && ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]))) { m.splice(i, 1); i = Math.max(1, i - 1) } else i++
  } return m
}
/* When a part moves, a hand-placed wire keeps its shape and only its end sections stretch */
function adapt(w, a, b) {
  if (!w.m) return; const m = w.m, n = m.length - 1, d = [a.x * 2 - m[0][0], a.y * 2 - m[0][1]], e = [b.x * 2 - m[n][0], b.y * 2 - m[n][1]];
  if (!d[0] && !d[1] && !e[0] && !e[1]) return;
  if (d[0] === e[0] && d[1] === e[1]) { m.forEach(p => { p[0] = Math.max(0, Math.min(GX - 1, p[0] + d[0])); p[1] = Math.max(0, Math.min(GY - 1, p[1] + d[1])) }); return }
  if (n < 2) { delete w.m; return }
  const fix = (end, next, v) => { if (!v[0] && !v[1]) return; const flat = m[end][1] === m[next][1]; m[end] = [m[end][0] + v[0], m[end][1] + v[1]]; if (flat) m[next][1] = m[end][1]; else m[next][0] = m[end][0] };
  fix(0, 1, d); fix(n, n - 1, e);
}
const round2 = v => Math.round(v * 100) / 100;
/* A path with rounded corners through a list of points */
function roundPath(q, rad = 6) {
  if (!q.length) return ''; let d = 'M' + q[0];
  for (let i = 1; i < q.length - 1; i++) { const [a, b, c] = [q[i - 1], q[i], q[i + 1]], cut = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]), r = Math.min(rad, l / 2) / l; return [round2(u[0] + (v[0] - u[0]) * r), round2(u[1] + (v[1] - u[1]) * r)] }; d += 'L' + cut(b, a) + 'Q' + b + ' ' + cut(b, c) }
  return d + 'L' + q[q.length - 1];
}
const wirePts = w => corners(w.cells || []).map(([x, y]) => [x * P / 2, y * P / 2]);

/* Names for the schematic, PCB and 3D views: R1, R2, LED1 … */
function refs() { const c = {}, out = {}; for (const p of S.parts) { const r = DEF[p.t].ref; if (r) out[p.id] = r + (c[r] = (c[r] || 0) + 1) } return out }
const valueOf = p => DEF[p.t].vals ? (DEF[p.t].vals.fmt || String)(p.v) : '';
/* Connections for the schematic and PCB, where switches count as open */
const netlist = () => connect(new Set(), S.parts.map(p => p.t === 'sw' ? { ...p, c: { on: null } } : p));
