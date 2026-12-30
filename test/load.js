/* Loads the simulator outside the browser, for the tests. Usage: const { run } = require('./load') */
const fs = require('fs'), vm = require('vm'), path = require('path'), ROOT = path.join(__dirname, '..');
const FILES = ['parts', 'modules', 'modules2', 'devices', 'components', 'chips', 'boards', 'modules3', 'core', 'engine', 'arduino', 'libs', 'wire', 'avr8js', 'chip', 'signals', 'layouts', 'labs', 'own', 'real'].filter(f => fs.existsSync(`${ROOT}/js/${f}.js`));
const ctx = vm.createContext({ console, performance, structuredClone, TextDecoder, Math, Set, Map, process, document: { getElementById: () => null } });
const helpers = `
let failed = 0, passed = 0;
/* Build a circuit from parts { id: [type, value, controls] } and nets ['id:pin', ...] joined by plain wires */
function net(parts, ...nets) {
  let i = 0; S = { parts: [], wires: [], n: 1, sig: 0 };
  for (const id in parts) { const [t, v, c] = [].concat(parts[id]), p = newPart(t, (i % 4) * 25, 100 + 60 * (i++ >> 2), id); if (v !== undefined && v !== null) p.v = v; Object.assign(p.c, c); S.parts.push(p) }
  let w = 0; for (const n of nets) { const k = n.split(' '); for (let j = 1; j < k.length; j++) S.wires.push({ id: 'w' + w++, a: k[j - 1], b: k[j], s: 1 }) } indexPins(); pressed = new Set();
}
const make = o => new Circuit({ press: pressed, pins: [], ...o }), V = (c, a, b) => c.at(a) - (b ? c.at(b) : 0);
/* DC answer of the circuit in S */
function dc(o) { const c = make(o); c.settle(); c.step(1e5); c.out = c.take(); return c }
/* Run for ms, then record [t, volts] between two pins for ms more */
function wave(a, b, skip, ms, o) { const c = make(o); c.advance(skip * 1000); const x = c.idx.get(c.f(a)), y = c.idx.get(c.f(b)), T = [], Y = []; c.pr = { add(t0, t1, V) { T.push(t1); Y.push(V[x] - V[y]) } }; c.take(); c.advance((skip + ms) * 1000); return { c, T, Y, max: Math.max(...Y), min: Math.min(...Y), hz: hz(T, Y), out: c.take() } }
function hz(T, Y) { let hi = -1e9, lo = 1e9; for (const y of Y) { hi = Math.max(hi, y); lo = Math.min(lo, y) } const m = (hi + lo) / 2, x = []; let armed = false; for (let i = 1; i < Y.length; i++) { if (Y[i] < m - (hi - lo) * .1) armed = true; if (armed && Y[i] >= m) { x.push(T[i - 1] + (T[i] - T[i - 1]) * (m - Y[i - 1]) / (Y[i] - Y[i - 1])); armed = false } } return x.length > 1 ? (x.length - 1) / (x[x.length - 1] - x[0]) * 1e6 : 0 }
/* Run a sketch on the Uno in S for ms. each(M, circuit, t) is called every step. Gives the text it printed */
function sketch(src, ms, each, step = 2000) { const b = new Board(); let M; try { M = new Sketch(src, b); b.M = M; const c = b.circ = new Circuit({ press: pressed, pins: b.p, board: b }); b.link(); for (let t = step; t <= ms * 1000; t += step) { M.run(t); b.tick(); c.advance(t); c.settle(); each?.(M, c, t) } return { out: M.out, M, b, c } } catch (e) { if (!(e instanceof SketchError)) throw e; return { out: 'ERR ' + e.line + ': ' + e.message, M, b } } }
/* The same for a compiled sketch, given as the text of its .hex file */
function flash(hex, ms, each, step = 2000) { const b = new Board(), M = b.M = new Chip(readHex(hex, b.m), b), c = b.circ = new Circuit({ press: pressed, pins: b.p, board: b }); b.link(); for (let t = step; t <= ms * 1000; t += step) { M.run(t); b.tick(); b.circ.advance(t); b.circ.settle(); each?.(M, b.circ, t, b) } return { out: M.out, M, b, c: b.circ } }
const say = (ok, name, got) => { ok ? passed++ : failed++; console.log((ok ? 'ok   ' : 'FAIL ') + name + '  ' + got) };
const near = (name, got, want, pct = 2) => say(Math.abs(got - want) <= Math.abs(want) * pct / 100, name, \`got \${+got?.toPrecision?.(5)}, expected \${+want.toPrecision(5)} ±\${pct}%\`);
const within = (name, got, lo, hi) => say(got >= lo && got <= hi, name, \`got \${+got?.toPrecision?.(5)}, expected \${lo} to \${hi}\`);
const test = (name, f) => { try { f() } catch (e) { say(false, name, e.stack.split('\\n').slice(0, 3).join(' ')) } };
const report = () => { console.log(\`\\n\${passed} passed, \${failed} failed\`); process.exitCode = failed ? 1 : 0 };`;
exports.run = src => vm.runInContext(FILES.map(f => fs.readFileSync(`${ROOT}/js/${f}.js`, 'utf8').replace("'use strict';", '')).join('\n') + helpers + src, ctx);
