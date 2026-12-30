/* The debugger: stepping, breakpoints and variables. Also checks that a sketch gives the same answers while debugging. Run: node test/debug.js */
const { run } = require('./load');
run(`
S = { parts: [newPart('uno', 0, 0, 'U')], wires: [], n: 1, sig: 0 }; indexPins();
/* Follow a sketch for some stops. moves: one of go, in, over, out for each stop */
const follow = (src, stops, moves, ms = 3000) => { const b = new Board(), d = { stops: new Set(stops), step: !stops.length }, M = new Sketch(src, b, d); b.M = M; const at = []; let t = 0; for (const mv of [...moves, null]) { while (!M.paused && t < ms * 1000) { t += 2000; M.run(t); if (M.paused) t = M.us } if (!M.paused) break; at.push([M.at.line, Object.fromEntries(M.values().map(v => [v.name, v.value]))]); if (mv) M.resume(mv) } return { at, M } };
const lines = r => r.at.map(a => a[0]).join(' '), same = (n, got, want) => say(got === want, n, 'got ' + got + ', expected ' + want);
const A = \`int total = 0;
int twice(int x) {
  int y = x * 2;
  return y;
}
void setup() {
  int a = 3;
  total = twice(a);
  a++;
}
void loop() {
  total++;
  delay(10);
}\`;
same('steps go into functions', lines(follow(A, [], ['in', 'in', 'in', 'in', 'in', 'in', 'in', 'in'])), '7 8 3 4 9 12 13 12 13');
same('over stays in this function', lines(follow(A, [], ['over', 'over', 'over', 'over'])), '7 8 9 12 13');
same('out goes back to the caller', lines(follow(A, [], ['in', 'in', 'out', 'over'])), '7 8 3 9 12');
{ const r = follow(A, [4, 13], ['go', 'go', 'go']); same('breakpoints', lines(r), '4 13 13 13'); same('variables at a breakpoint', JSON.stringify(r.at[0][1]), '{"y":"6","x":"3","total":"0"}'); same('globals follow', r.at.map(a => a[1].total).join(' '), '0 7 8 9'); same('time passes between stops', Math.round((r.M.us) / 1000), 20) }
same('loops stop at every turn', lines(follow('void setup() {\\n  for (int i = 0; i < 2; i++) {\\n    pinMode(i, OUTPUT);\\n  }\\n}\\nvoid loop() {\\n  delay(1);\\n}', [], ['in', 'in', 'in', 'in', 'in', 'in'])), '2 3 2 3 2 7 7');
{ const r = follow('struct P { int x; float y; };\\nchar c = 65;\\nbool on = true;\\nfloat f = 1.5;\\nint n[3] = {1, 2, 3};\\nchar word[6] = "hi";\\nString s = "ok";\\nP p = {4, 2.5};\\nvoid setup() {\\n  delay(1);\\n}\\nvoid loop() { }', [10], []); same('how values look', JSON.stringify(r.at[0][1]), JSON.stringify({ c: "'A' (65)", on: 'true', f: '1.5', n: '{1, 2, 3}', word: '"hi"', s: '"ok"', p: '{x: 4, y: 2.5}' })) }
same('functions used as an index', lines(follow('int n[3] = {5, 6, 7};\\nint one() {\\n  return 1;\\n}\\nint got = 0;\\nvoid setup() {\\n  got = n[one()];\\n  got++;\\n}\\nvoid loop() { }', [8], [])), '8');

/* Every example sketch prints the same with the debugger switched on */
let n = 0; const both = (name, src, build) => { const out = [0, 1].map(d => { build(); const b = new Board(); let M; try { M = new Sketch(src, b, d ? { stops: new Set() } : undefined); b.M = M; const c = b.circ = new Circuit({ press: pressed, pins: b.p, board: b }); b.link(); const R = Math.random; let k = 1; Math.random = () => (k = k * 16807 % 2147483647) / 2147483647; try { for (let t = 2000; t <= 9e5; t += 2000) { M.run(t); b.tick(); c.advance(t) } } finally { Math.random = R } return M.out + '|' + b.p.map(p => p.mode).join('') } catch (e) { if (!(e instanceof SketchError)) throw e; return e.line + e.message } }); n++; if (out[0] !== out[1]) say(false, name, JSON.stringify(out[0].slice(-80)) + ' and while debugging ' + JSON.stringify(out[1].slice(-80))) };
for (const l of LABS) if (l.code) test(l.id, () => both(l.id, l.code, () => { S = buildLab(l); S.code = l.code; indexPins(); pressed = new Set() }));
say(failed === 0, n + ' experiment sketches give the same answers', ''); report();
`);
