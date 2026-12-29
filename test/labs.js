/* Checks every experiment: its wiring matches its net list, and what you measure agrees with the theory it shows.
   Run: node test/labs.js [ids] */
require('./load').run(`
const only = ${JSON.stringify(process.argv.slice(2))};
for (const lab of LABS) test(lab.id, () => {
  if (only.length && !only.includes(lab.id)) return; if (!LAYOUTS[lab.id]) return say(false, lab.id, 'has no layout. Run node tools/layout.js ' + lab.id);
  const o = buildLab(lab); S = { parts: o.parts, wires: o.wires, n: 99, sig: 0, pr: o.pr }; indexPins(); pressed = new Set(); const f = netlist(), brain = S.parts.find(p => DEF[p.t].brain), ns = lab.nets.map(n => n.split(' ')), want = new Map(); let wrong = '';
  for (const n of ns) { const r = f(n[0]); for (const k of n) if (f(k) !== r) wrong ||= k + ' is not joined to ' + n[0]; if (want.has(r) && !wrong) wrong = n[0] + ' touches ' + want.get(r); want.set(r, n[0]) }
  for (const p of S.parts) if (p.t !== 'bb') for (const [n] of DEF[p.t].pins) { const k = p.id + ':' + n; if (!ns.some(m => m.includes(k)) && !(DEF[p.t].brain) && want.has(f(k)) && !(p.t === 'seg' || p.t === 'btn')) wrong ||= k + ' should be open' }
  say(!wrong, lab.id + ' wiring', wrong || lab.nets.length + ' nets'); const boxes = S.parts.filter(p => p.t !== 'bb').map(p => [p.id, bodyOf(p)]); for (const [i, a] of boxes) for (const [j, b] of boxes) if (i < j && a[0] < b[2] - .15 && b[0] < a[2] - .15 && a[1] < b[3] - .15 && b[1] < a[3] - .15) say(false, lab.id, i + ' overlaps ' + j);
  if (lab.code || !lab.reads?.length) return;
  const c = make(), t = lab.td || (() => { const g = S.parts.find(p => p.t === 'gen'); return g ? 1000 / g.c.f / 3 : S.parts.some(p => p.t === 'tr' || p.t === 'trct') ? 5 : 1 })(), warm = lab.warm ?? Math.max(300, t * 12), T = [], Y = [], Z = [], [r, k, q] = (lab.pr || []).map(k => c.idx.get(c.f(k))); c.advance(warm * 1000); c.pr = { add(t0, t1, V) { T.push(t1); Y.push(V[r] - V[k]); Z.push(q === undefined ? 0 : V[q] - V[k]) } }; c.take(); c.advance(warm * 1000 + t * 12000); const out = c.take(), sum = A => A.reduce((s, y, i) => s + (i ? (y + A[i - 1]) / 2 * (T[i] - T[i - 1]) : 0), 0) / (T[T.length - 1] - T[0]);
  const wave = () => { const d = T.map((x, i) => [(x - T[0]) / t / 1000, Y[i]]); d.td = t; d.max = Math.max(...Y); d.min = Math.min(...Y); d.avg = sum(Y); d.hz = hz(T, Y); if (q !== undefined) { d.z = T.map((x, i) => [d[i][0], Z[i]]); d.z.max = Math.max(...Z); d.z.min = Math.min(...Z) } return d };
  const m = labMeter(lab, { V: (a, b) => c.at(a) - c.at(b), mA: id => out[id]?.mA || 0, wave }), v = id => S.parts.find(p => p.id === id).v, ctl = id => S.parts.find(p => p.id === id).c;
  for (const [name, got, th, u, pct = 5, abs = 0] of lab.reads) { const g = got(m), w = th ? th(v, ctl) : null; if (w === null || g === null) say(g === null ? !!th : Number.isFinite(g), lab.id + ': ' + name, 'reads ' + (g === null ? '-' : +g.toPrecision(4)) + ' ' + u); else say(Math.abs(g - w) <= Math.max(abs, Math.abs(w) * pct / 100), lab.id + ': ' + name, 'got ' + +g.toPrecision(4) + ' ' + u + ', theory ' + +w.toPrecision(4) + ' ±' + pct + '%') }
});
report();
`);
