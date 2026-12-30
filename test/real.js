/* The real-world check: 100 copies of a circuit with slightly different parts. Run: node test/real.js */
const { run } = require('./load');
run(`
const rng = (k => () => (k = k * 16807 % 2147483647) / 2147483647)(7);
const many = (what, n = 100) => { indexPins(); const l = []; for (let i = 0; i < n; i++) { const c = copyOf(rng); l.push({ off: c.off, y: measureCopy(c.parts, what) }) } const y = l.map(q => q.y); return { l, min: Math.min(...y), max: Math.max(...y), base: measureCopy(S.parts, what), who: blame(l) } };
{ net({ v: ['bat', 9], a: ['res', 1000], b: ['res', 1000] }, 'v:+ a:1', 'a:2 b:1', 'b:2 v:−'); const r = many({ kind: 'avg', a: 'a:2', b: 'v:−' }); near('divider with exact parts', r.base, 4.5, .1); within('lowest copy', r.min, 4.5 * .97 * .95, 4.5); within('highest copy', r.max, 4.5, 4.5 * 1.03 * 1.05); within('no single part is to blame', r.who[1], .3, .75); say(S.parts[1].v === 1000, 'the circuit itself is unchanged', S.parts[1].v) }
{ net({ v: ['bat', 9], a: ['res', 220], d: ['led', 'red'] }, 'v:+ a:1', 'a:2 d:+', 'd:− v:−'); const r = many({ kind: 'mA', id: 'd' }); within('LED current', r.base, 25, 36); within('LED spread, lowest', r.min / r.base, .85, .99); within('LED spread, highest', r.max / r.base, 1.01, 1.17) }
{ net({ v: ['bat', 9], b: ['res', 1e6], c: ['res', 2200], q: ['npn'] }, 'v:+ b:1 c:1', 'b:2 q:B', 'c:2 q:C', 'q:E v:−'); const r = many({ kind: 'avg', a: 'q:C', b: 'q:E' }); say(r.who[0] === 'q' && r.who[1] > .8, 'the transistor is to blame for a poor bias', r.who.join(' ')); within('its gain really varies', r.max - r.min, 3, 7) }
{ net({ g: ['gen', null, { f: 1000, w: 0, a: 2, o: 0 }], r: ['res', 1000], c: ['ccap', 100] }, 'g:OUT r:1', 'r:2 c:1', 'c:2 g:GND'); const want = 4 / Math.hypot(1, 2 * Math.PI * 1000 * 1000 * 100e-9), t = performance.now(), r = many({ kind: 'pp', a: 'c:1', b: 'c:2', ms: 5 }); near('low-pass at 1 kHz', r.base, want, 3); say(r.who[0] === 'c', 'the capacitor varies most', r.who.join(' ')); within('milliseconds for 100 copies', performance.now() - t, 0, 6000); near('frequency stays', measureCopy(S.parts, { kind: 'hz', a: 'c:1', b: 'c:2', ms: 5 }), 1000, 1) }
report();
`);
