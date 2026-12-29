/* Lays out the experiments in js/labs.js on the breadboard and writes js/layouts.js.
   An experiment only says which parts it has and which pins are joined. This finds places where legs that belong together share a column,
   then adds the fewest and shortest wires for the rest. Run: node tools/layout.js [experiment ids] */
const fs = require('fs'), path = require('path'), { run } = require('../test/load'), out = path.join(__dirname, '../js/layouts.js'), only = process.argv.slice(2);
const old = (() => { try { return JSON.parse(fs.readFileSync(out, 'utf8').replace(/^[\s\S]*?const LAYOUTS = /, '').replace(/;\s*$/, '')) } catch { return {} } })();
const made = run(`(${place.toString()})(${JSON.stringify(only)})`);
const all = { ...old, ...made.out }, ids = new Set(made.ids); for (const k in all) if (!ids.has(k)) delete all[k];
fs.writeFileSync(out, `/* Where the parts and wires of each experiment go. Made by tools/layout.js from the net lists in labs.js, so edit those instead. */\nconst LAYOUTS = {\n${Object.entries(all).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n};\n`);
console.log(Object.keys(made.out).length + ' laid out, ' + Object.keys(all).length + ' in total');

function place(only) {
  const out = {}, BX = 29, BY = 6, HOLES = new Set(); for (const [, x, y] of bbPins) HOLES.add(x * 100 + y); const NAME = new Map(bbPins.map(([n, x, y]) => [x * 100 + y, n]));
  const half = y => y <= 2 || y >= 17 ? (y === 1 ? 'tn' : y === 2 ? 'tp' : y === 17 ? 'bn' : 'bp') : y <= 8 ? 'T' : 'B';
  for (const lab of LABS) {
    if (only.length ? !only.includes(lab.id) : 0) continue; let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff };
    const ids = Object.keys(lab.parts), type = id => [].concat(lab.parts[id])[0], big = ids.filter(id => DEF[type(id)].big), small = ids.filter(id => !DEF[type(id)].big), netOf = new Map(); lab.nets.forEach((n, i) => n.split(' ').forEach(k => { if (netOf.has(k)) throw new Error(lab.id + ': ' + k + ' is in two nets'); netOf.set(k, i) }));
    for (const id of ids) for (const [n] of DEF[type(id)].pins) if (!netOf.has(id + ':' + n)) netOf.set(id + ':' + n, -1); for (const k of netOf.keys()) { const [id, n] = k.split(':'); if (!ids.includes(id) || !DEF[type(id)].pins.some(q => q[0] === n)) throw new Error(lab.id + ': no pin ' + k) }
    /* Rails: + on top, − supply at the bottom, ground on both sides */
    const has = (...k) => k.map(q => ids.filter(id => type(id) === q[0]).map(id => netOf.get(id + ':' + q[1])).find(v => v >= 0)).find(v => v !== undefined), gnd = lab.gnd !== undefined ? netOf.get(lab.gnd) : has(['uno', 'GND1'], ['lab', 'COM'], ['bat', '−'], ['gen', 'GND'], ['bridge', '−'], ['trct', 'CT']), pos = has(['uno', '5V'], ['lab', '+'], ['bat', '+']), neg = has(['lab', '−']);
    const count = i => [...netOf].filter(([k, v]) => v === i).length, rail = { tn: gnd ?? -2, bn: gnd ?? -2, tp: pos !== undefined && pos !== gnd ? pos : -2, bp: neg !== undefined && neg !== gnd ? neg : pos !== undefined && pos !== gnd ? pos : -2 };
    /* Big parts stand below the board, the Uno to its left */
    const at = {}; { let x = lab.x0 ?? 26, y = 30; for (const id of big) { const t = type(id), b = DEF[t].body, s = lab.at?.[id]; if (DEF[t].brain) at[id] = [3, 6, 0]; else if (s) at[id] = [...s, 0]; else { at[id] = [x - Math.floor(Math.min(0, b[0])), y, 0]; x += Math.ceil(b[2]) + 3 } } }
    const N = small.length, spots = small.map(id => {
      const d = DEF[type(id)], l = [], w = Math.max(...d.pins.map(q => q[1])), tall = Math.max(...d.pins.map(q => q[2])), two = d.pins.length === 2 && w === 4; const add = (x, y, r) => { const p = { t: type(id), x, y, r }; if (d.pins.every(([, a, b]) => { const [u, v] = rot(a, b, r); return HOLES.has((x + u) * 100 + y + v) })) l.push([x, y, r]) };
      for (let c = 1; c <= 30; c++) { if (tall) { add(c, 8, 0); continue } if (two) { for (const y of [5, 6, 7, 8, 11, 12, 13, 14]) { add(c, y, 0); add(c, y, 2) } for (const y of [1, 2, 7, 8, 13, 14]) add(c, y, 1); for (const y of [5, 6, 11, 12, 17, 18]) add(c, y, 3) } else { for (const y of [8, 7]) add(c, y, 0); for (const y of [11, 12]) add(c, y, 2); if (type(id) === 'sw') add(c, 15, 0) } } return l
    });
    const geo = small.map((id, i) => spots[i].map(([x, y, r]) => { const d = DEF[type(id)], b = d.body, a = rot(b[0], b[1], r), c = rot(b[2], b[3], r), pins = d.pins.map(([n, u, v]) => { const q = rot(u, v, r); return [x + q[0], y + q[1], netOf.get(id + ':' + n), n] }); return { pins, box: [x + Math.min(a[0], c[0]), y + Math.min(a[1], c[1]), x + Math.max(a[0], c[0]), y + Math.max(a[1], c[1])] } }));
    const posts = big.flatMap(id => DEF[type(id)].pins.map(([n, u, v]) => [at[id][0] + u - BX, at[id][1] + v - BY, netOf.get(id + ':' + n), id + ':' + n])).filter(q => q[2] >= 0 && !(DEF[type(q[3].split(':')[0])].brain && /^(GND[23]|SDA|SCL)$/.test(q[3].split(':')[1]))), rails = i => Object.keys(rail).filter(k => rail[k] === i), RY = { tn: 1, tp: 2, bn: 17, bp: 18 };
    const inside = (b, x, y, m = .3) => x > b[0] + m && x < b[2] - m && y > b[1] + m && y < b[3] - m, hit = (a, b) => a[0] < b[2] - .1 && b[0] < a[2] - .1 && a[1] < b[3] - .1 && b[1] < a[3] - .1;
    const groupsOf = s => { const g = new Map(); for (let i = 0; i < N; i++) for (const [x, y, n] of geo[i][s[i]].pins) { const h = half(y), k = h.length === 2 ? h : h + x; const e = g.get(k); if (e) { if (n !== e.n) e.bad = 1; e.c++ } else g.set(k, { k, x, y: h.length === 2 ? RY[h] : h === 'T' ? 6 : 13, h, n, c: 1 }) } return g };
    const score = s => {
      let e = 0; const G = groupsOf(s), seen = new Set(); for (let i = 0; i < N; i++) { const a = geo[i][s[i]]; for (const [x, y] of a.pins) { const k = x * 100 + y; if (seen.has(k)) e += 200; seen.add(k) } for (let j = 0; j < N; j++) if (j !== i) { const b = geo[j][s[j]]; if (j > i && hit(a.box, b.box)) e += 120; for (const [x, y] of b.pins) if (inside(a.box, x, y, .1)) e += 80 } if (a.box[0] < .2 || a.box[2] > 30.8) e += 40; e += Math.abs((a.box[0] + a.box[2]) / 2 - 15.5) * .12 + (spots[i][s[i]][2] ? .4 : 0) }
      for (const g of G.values()) { if (g.bad) e += 150; if (g.h.length === 2 && rail[g.h] !== g.n) e += 150; if (g.n === -1 && g.c > 1) e += 150 } if (e > 1e4) return e;
      const nets = new Map(); for (const g of G.values()) if (g.n >= 0) (nets.get(g.n) || nets.set(g.n, []).get(g.n)).push(g);
      for (const [n, l] of nets) {
        const r = rails(n); if (r.length) { for (const g of l) if (g.h.length === 1) { const d = Math.min(...r.map(k => Math.abs(RY[k] - g.y))); e += 5 + d * .35 } continue }
        const p = posts.filter(q => q[2] === n); if (l.length > 1) { const done = [l[0]], left = l.slice(1); while (left.length) { let b = null; for (const a of done) for (const c of left) { const d = Math.abs(a.x - c.x) + (a.h !== c.h ? 7 : 0); if (!b || d < b[0]) b = [d, c] } e += 7 + b[0] * .9; done.push(b[1]); left.splice(left.indexOf(b[1]), 1) } } for (const [x, y] of p) e += 4 + Math.min(...l.map(g => Math.abs(g.x - x) + Math.abs(g.y - y))) * .3
      }
      /* Columns that need a wire need a free hole that isn't under a part */
      for (const g of G.values()) if (g.h.length === 1 && g.n >= 0) { let free = 0; for (const y of g.h === 'T' ? [4, 5, 6, 7, 8] : [11, 12, 13, 14, 15]) if (!seen.has(g.x * 100 + y) && !s.some((q, i) => inside(geo[i][q].box, g.x, y))) free++; const need = (rails(g.n).length ? 1 : nets.get(g.n).length > 1 || posts.some(q => q[2] === g.n) ? 2 : 0); if (free < need) e += 60 * (need - free) } return e
    };
    /* Collisions cost at least 40 each, so keep trying while the score hints at one */
    const clash = s => { const G = groupsOf(s); let c = 0; const seen = new Set(); for (let i = 0; i < N; i++) { const a = geo[i][s[i]]; for (const [x, y] of a.pins) { if (seen.has(x * 100 + y)) c++; seen.add(x * 100 + y) } for (let j = 0; j < N; j++) if (j !== i) { const b = geo[j][s[j]]; if (j > i && hit(a.box, b.box)) c++; for (const [x, y] of b.pins) if (inside(a.box, x, y, .1)) c++ } } for (const g of G.values()) { if (g.bad || (g.h.length === 2 && rail[g.h] !== g.n) || (g.n === -1 && g.c > 1)) c++; else if (g.h.length === 1 && g.n >= 0) { let free = 0; for (const y of g.h === 'T' ? [4, 5, 6, 7, 8] : [11, 12, 13, 14, 15]) if (!seen.has(g.x * 100 + y) && !s.some((q, i) => inside(geo[i][q].box, g.x, y))) free++; if (!free && (g.c < count(g.n) || posts.some(q => q[2] === g.n))) c++ } } return c };
    let best = null, be = 1e9;
    for (let k = 0; k < 24 && (k < 5 || clash(best)); k++) {
      let s = small.map((_, i) => Math.floor(rnd() * spots[i].length)), e = score(s), T = 60; const steps = 26000; for (let i = 0; i < steps && N; i++) {
        T = 60 * Math.pow(.004, i / steps); const j = Math.floor(rnd() * N), was = s[j]; let to; const [x, y, r] = spots[j][was], how = rnd(); if (how < .55) { const dx = Math.round((rnd() - .5) * 6); to = spots[j].findIndex(q => q[0] === x + dx && q[1] === y && q[2] === r) } else to = Math.floor(rnd() * spots[j].length); if (to < 0 || to === was) continue;
        let m = -1, mw; s[j] = to; if (rnd() < .15 && N > 1) { m = Math.floor(rnd() * N); if (m !== j) { mw = s[m]; s[m] = Math.floor(rnd() * spots[m].length) } else m = -1 } const f = score(s); if (f <= e || rnd() < Math.exp((e - f) / T)) { e = f; if (e < be) { be = e; best = s.slice() } } else { s[j] = was; if (m >= 0) s[m] = mw }
      }
    }
    const s = best || [], G = groupsOf(s), used = new Set(), wires = []; for (let i = 0; i < N; i++) for (const [x, y] of geo[i][s[i]].pins) used.add(x * 100 + y); const covered = (x, y) => s.some((q, i) => inside(geo[i][q].box, x, y));
    const hole = (g, tx, ty) => { let b = null; if (g.h.length === 2) { for (let c = 1; c <= 30; c++) if (c % 6 && !used.has(c * 100 + RY[g.h]) && !covered(c, RY[g.h])) { const d = Math.abs(c - tx) + (c === 1 ? .2 : 0); if (!b || d < b[0]) b = [d, c, RY[g.h]] } } else for (const y of g.h === 'T' ? [4, 5, 6, 7, 8] : [11, 12, 13, 14, 15]) if (!used.has(g.x * 100 + y)) { const d = Math.abs(y - ty) * .5 + (covered(g.x, y) ? 50 : 0); if (!b || d < b[0]) b = [d, g.x, y] } if (!b) throw new Error(lab.id + ': no free hole for ' + g.k); if (b[0] >= 50) console.log('  note:', lab.id, 'a wire goes under a part at', g.k); used.add(b[1] * 100 + b[2]); return ['B:' + NAME.get(b[1] * 100 + b[2]), b[1], b[2]] };
    const link = (a, b) => { const p = hole(a, b.x, b.y), q = hole(b, p[1], p[2]); wires.push(p[0] + '-' + q[0]) };
    for (let n = 0; n < lab.nets.length; n++) {
      const l = [...G.values()].filter(g => g.n === n), r = rails(n), p = posts.filter(q => q[2] === n);
      if (r.length) {
        const use = new Set(); for (const g of l) if (g.h.length === 2) use.add(g.h); for (const g of l) if (g.h.length === 1) { const k = r.slice().sort((a, b) => Math.abs(RY[a] - g.y) - Math.abs(RY[b] - g.y))[0]; use.add(k); link(g, { k, x: g.x, y: RY[k], h: k }) } if (!use.size) use.add(r[r.length - 1]); const list = [...use]; for (const [x, y, , key] of p) { const k = list.slice().sort((a, b) => Math.abs(RY[a] - y) - Math.abs(RY[b] - y))[0]; wires.push(key + '-' + hole({ h: k, k }, x, y)[0]) } if (list.length === 2) { const e = [30, 29, 28, 27].find(c => c % 6 && !used.has(c * 100 + RY[list[0]]) && !used.has(c * 100 + RY[list[1]])) || 29; wires.push('B:' + NAME.get(e * 100 + RY[list[0]]) + '-B:' + NAME.get(e * 100 + RY[list[1]])) } continue
      }
      if (l.length) { const done = [l[0]], left = l.slice(1); while (left.length) { let b = null; for (const a of done) for (const c of left) { const d = Math.abs(a.x - c.x) + (a.h !== c.h ? 7 : 0); if (!b || d < b[0]) b = [d, a, c] } link(b[1], b[2]); done.push(b[2]); left.splice(left.indexOf(b[2]), 1) } for (const [x, y, , key] of p) { const g = l.slice().sort((a, b) => Math.abs(a.x - x) + Math.abs(a.y - y) - Math.abs(b.x - x) - Math.abs(b.y - y))[0]; wires.push(key + '-' + hole(g, x, y)[0]) } }
      else for (let i = 1; i < p.length; i++) wires.push(p[i - 1][3] + '-' + p[i][3])
    }
    out[lab.id] = { at: Object.fromEntries([...(N ? [['B', [BX, BY, 0]]] : []), ...big.map(id => [id, at[id]]), ...small.map((id, i) => { const [x, y, r] = spots[i][s[i]]; return [id, [x + BX, y + BY, r]] })]), wires }; const bad = N ? clash(s) : 0; console.log((bad ? 'CLASH ' : '      ') + lab.id.padEnd(14), 'cost', be === 1e9 ? '-' : be.toFixed(1), 'wires', wires.length);
  } return { out, ids: LABS.map(l => l.id) };
}
