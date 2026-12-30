/* WireItUp — schematic view. Draws standard symbols from the wiring, places them, and routes the lines between them.
   Power and ground are shown as small symbols instead of long wires, the way real schematics do it. */
'use strict';
const Schematic = (() => {
  const G = 14, INK = 'var(--ink)', st = `fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  let vb = null, items = [], drag = null, picked = null;
  const text = (x, y, s, a = 'middle', z = 12, more = '') => `<text x="${x * G}" y="${y * G}" text-anchor="${a}" font-size="${z}" ${FONT} fill="${INK}" ${more}>${s}</text>`, L = d => `<path d="${d.replace(/-?\d*\.?\d+/g, n => round2(n * G))}" ${st}/>`, fillP = d => `<path d="${d.replace(/-?\d*\.?\d+/g, n => round2(n * G))}" fill="${INK}"/>`, C = (x, y, r) => `<circle cx="${x * G}" cy="${y * G}" r="${r * G}" ${st}/>`;
  /* Two-leg symbols run from (0,0) to (6,0) */
  const SYM = {
    res: () => L('M0 0L1.5 0L1.8 -.7L2.3 .7L2.8 -.7L3.3 .7L3.8 -.7L4.2 .7L4.5 0L6 0'), load: () => SYM.res(), ldr: () => L('M0 0L1.5 0M4.5 0L6 0M1.5 -.6L4.5 -.6L4.5 .6L1.5 .6L1.5 -.6M2 -2.4L2.8 -1.3M3.4 -2.4L4.2 -1.3') + fillP('M2.9 -1.1L2.3 -1.4L2.8 -1.8ZM4.3 -1.1L3.7 -1.4L4.2 -1.8Z'),
    led: () => L('M0 0L2.2 0M3.8 0L6 0M3.8 -.9L3.8 .9M2.9 -1.2L3.6 -2.1M3.8 -1.2L4.5 -2.1') + fillP('M2.2 -.9L3.8 0L2.2 .9ZM3.9 -2.4L3.3 -2.1L3.7 -1.7ZM4.8 -2.4L4.2 -2.1L4.6 -1.7Z'), dio: () => L('M0 0L2.2 0M3.8 0L6 0M3.8 -.9L3.8 .9') + fillP('M2.2 -.9L3.8 0L2.2 .9Z'),
    cap: () => L('M0 0L2.7 0M3.3 0L6 0M2.7 -1.1L2.7 1.1M3.3 -1.1L3.3 1.1M1.5 -1.2L1.5 -.6M1.2 -.9L1.8 -.9'), btn: () => L('M0 0L2 0M4 0L6 0M1.9 -.8L4.1 -.8M3 -.8L3 -1.5') + C(2, 0, .18) + C(4, 0, .18),
    buz: () => L('M0 0L1.6 0M4.4 0L6 0M1.6 -1L4.4 -1L4.4 1L1.6 1L1.6 -1') + text(3, .35, 'BZ', 'middle', 11), motor: () => L('M0 0L1.7 0M4.3 0L6 0') + C(3, 0, 1.3) + text(3, .35, 'M', 'middle', 13), bat: () => L('M0 0L2.5 0M3.5 0L6 0M2.5 -1.2L2.5 1.2M2.9 -.6L2.9 .6M3.2 -1.2L3.2 1.2M3.5 -.6L3.5 .6M1.4 -1.2L1.4 -.6M1.1 -.9L1.7 -.9'), tr: () => L('M0 0L1.7 0M4.3 0L6 0M2.1 0C2.4 -.9 2.8 -.9 3 0C3.2 .9 3.6 .9 3.9 0') + C(3, 0, 1.3),
    zen: () => L('M0 0L2.2 0M3.8 0L6 0M3.35 -.9L3.8 -.9L3.8 .9L4.25 .9') + fillP('M2.2 -.9L3.8 0L2.2 .9Z'), ccap: () => L('M0 0L2.7 0M3.3 0L6 0M2.7 -1.1L2.7 1.1M3.3 -1.1L3.3 1.1'), ind: () => L('M0 0L1.2 0' + range(4).map(i => `C${1.2 + i * .9} -1.2 ${2.1 + i * .9} -1.2 ${2.1 + i * .9} 0`).join('') + 'L6 0'),
    spk: () => L('M0 0L2.3 0M3.3 0L6 0M2.3 -.7L3.3 -.7L3.3 .7L2.3 .7L2.3 -.7M2.3 -.7L1.7 -1.6L3.9 -1.6L3.3 -.7'),
    fuse: () => L('M0 0L6 0M1.6 -.55L4.4 -.55L4.4 .55L1.6 .55L1.6 -.55'), bulb: () => L('M0 0L1.9 0M4.1 0L6 0M2.22 -.78L3.78 .78M2.22 .78L3.78 -.78') + C(3, 0, 1.1), ntc: () => L('M0 0L1.5 0M4.5 0L6 0M1.5 -.6L4.5 -.6L4.5 .6L1.5 .6L1.5 -.6M1.7 1.2L2.3 1.2L4.2 -1.2') + text(4.75, -.95, 'T', 'start', 9), pdiode: () => SYM.dio() + L('M1.9 -2.4L2.7 -1.4M3.1 -2.6L3.9 -1.6') + fillP('M2.95 -1.05L2.35 -1.3L2.8 -1.7ZM4.15 -1.25L3.55 -1.5L4 -1.9Z')
  };
  const TWO = { res: ['1', '2'], load: ['1', '2'], ldr: ['1', '2'], led: ['+', '−'], dio: ['A', 'K'], cap: ['+', '−'], btn: ['L1', 'R1'], buz: ['+', '−'], motor: ['+', '−'], bat: ['+', '−'], tr: ['AC1', 'AC2'] };
  for (const t in DEF) if (DEF[t].two) { TWO[t] = DEF[t].two; SYM[t] = SYM[DEF[t].sym] }
  /* Box symbols: which pins go on the left and right */
  const BOX = { pot: [['1', '2'], ['W']], sw: [['1', '2'], ['C']], rgb: [['R', 'G', 'B'], ['−']], reg: [['IN', 'GND'], ['OUT']], tmp: [['V+', 'GND'], ['OUT']], sonar: [['VCC', 'TRIG', 'ECHO', 'GND'], []], dht: [['VCC', 'DATA', 'GND'], []], pir: [['VCC', 'OUT', 'GND'], []], servo: [['V+', 'SIG', 'GND'], []], lcd: [['VCC', 'SDA', 'SCL', 'GND'], []], ne555: [['VCC', 'RST', 'DIS', 'THR', 'TRIG'], ['OUT', 'CTL', 'GND']], seg: [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'], ['K1']] };
  for (const t in DEF) if (DEF[t].mod && !DEF[t].two && !DEF[t].glyph) BOX[t] = DEF[t].box || [DEF[t].pins.map(q => q[0]), []];
  const shown = n => n.replace(/^GND\d$/, 'GND').replace(/^K1$/, 'K').replace(/^D(\d)/, 'D$1'), repeats = (t, n) => REPEAT.test(n) || !!BOARDS[t].twin.has(n);

  function build(wide) {
    const f = netlist(), u = uno(), names = refs(), parts = S.parts.filter(p => p.t !== 'bb'), cnt = new Map(), bat = kind('bat')[0], tr = kind('tr')[0];
    for (const q of pinMap.values()) if (q.p.t !== 'bb' && !(DEF[q.p.t].brain && repeats(q.p.t, q.n))) { const k = f(q.key); (cnt.get(k) || cnt.set(k, new Set()).get(k)).add(q.p.id + (/^(btn|seg)$/.test(q.p.t) ? '' : q.n)) } const busy = key => cnt.get(f(key)).size > 1;
    /* Supplies and ground. A second supply is only named when it shares the first one's ground */
    const lab = kind('lab')[0], gen = kind('gen')[0], pw = new Map(), gnd = u ? u.id + ':GND1' : lab ? lab.id + ':COM' : bat ? bat.id + ':−' : gen ? gen.id + ':GND' : null, shares = k => f(k) === f(gnd), rail = (k, n) => { if (busy(k) && !pw.has(f(k))) pw.set(f(k), n) };
    if (gnd) pw.set(f(gnd), 'GND'); if (u) { pw.set(f(u.id + ':5V'), '5V'); pw.set(f(u.id + ':3V3'), '3V3') } if (lab && shares(lab.id + ':COM')) { rail(lab.id + ':+', '+' + lab.c.v + ' V'); rail(lab.id + ':−', '−' + lab.c.v + ' V') } if (bat && shares(bat.id + ':−')) rail(bat.id + ':+', valueOf(bat));
    if (tr && !gnd) { const d = kind('dio'), ac = [f(tr.id + ':AC1'), f(tr.id + ':AC2')]; for (const x of d) for (const y of d) if (x !== y && f(x.id + ':A') === f(y.id + ':A') && !ac.includes(f(x.id + ':A'))) pw.set(f(x.id + ':A'), 'GND') }
    const it = parts.map(p => {
      const o = { p, ref: names[p.id], val: valueOf(p), pins: [], flip: false };
      if (TWO[p.t]) { o.two = true; o.w = 6; o.h = 2; o.base = TWO[p.t].map((n, i) => ({ n, x: i * 6, y: 0, side: i ? 1 : -1 })) }
      else {
        let l, r; if (DEF[p.t].brain) { const on = DEF[p.t].pins.map(q => q[0]).filter(n => !repeats(p.t, n) && busy(p.id + ':' + n)), num = n => +n.slice(1); l = on.filter(n => /^(5V|3V3|GND1)$/.test(n)); r = on.filter(n => /^D\d/.test(n)).sort((a, b) => num(b) - num(a)).concat(on.filter(n => /^A\d/.test(n)).sort((a, b) => num(a) - num(b)), on.filter(n => !/^[AD]\d|^(5V|3V3|GND1)$/.test(n))); if (!l.length && !r.length) l = ['5V', 'GND1'] }
        else if (DEF[p.t].glyph) { l = DEF[p.t].glyph.l; r = DEF[p.t].glyph.r } else if (p.t === 'ic') { l = []; r = []; for (const [q, ...i] of gatePins(p.v)) if ([q, ...i].some(n => busy(p.id + ':' + n))) { i.forEach(n => l.push(String(n))); r.push(String(q)); while (r.length < l.length) r.push(null) } l.push('14', '7') } else[l, r] = BOX[p.t];
        o.h = Math.max(l.length, r.length, 1) * 2 + 1; o.w = DEF[p.t].brain ? 10 : DEF[p.t].glyph?.w || 8; o.base = [...l.map((n, i) => n && ({ n, x: -1, y: 1.5 + i * 2 | 0, side: -1 })), ...r.map((n, i) => n && ({ n, x: o.w + 1, y: 1.5 + i * 2 | 0, side: 1 }))].filter(Boolean);
      } return o;
    });
    const by = new Map(it.map(o => [o.p.id, o])), sig = k => { const n = f(k); return pw.has(n) || !busy(k) ? null : n };
    /* columns: distance from the Uno (or the supply) through signal nets */
    const root = it.find(o => DEF[o.p.t].brain) || it.find(o => o.p.t === 'tr' || o.p.t === 'trct') || it.find(o => o.p.t === 'gen') || it.find(o => DEF[o.p.t].cat === 'Chips') || it.find(o => o.p.t !== 'bat' && o.p.t !== 'lab') || it[0]; if (!root) return { it, pw, f, busy };
    const members = new Map(); for (const o of it) for (const q of o.base) { const n = sig(o.p.id + ':' + q.n); if (n) (members.get(n) || members.set(n, []).get(n)).push([o, q]) }
    const seenN = new Set(), order = [[root, 0, null]]; root.col = 0; for (let i = 0; i < order.length; i++) { const [o, c] = order[i]; for (const q of o.base) { const n = sig(o.p.id + ':' + q.n); if (!n || seenN.has(n)) continue; seenN.add(n); for (const [m, mq] of members.get(n) || []) if (m.col === undefined) { m.col = c + 1; m.from = [o, q]; m.via = mq; order.push([m, c + 1]) } } }
    let rest = it.filter(o => o.col === undefined); const maxC = Math.max(0, ...it.map(o => o.col || 0)); const place = (o, x, y) => { o.x = x; o.y = y };
    const width = c => Math.max(6, ...it.filter(o => o.col === c).map(o => o.w)); const colX = [0]; for (let c = 1; c <= maxC; c++)colX[c] = colX[c - 1] + width(c - 1) + (wide ? 18 : 8); place(root, 0, 0);
    for (let c = 1; c <= maxC; c++) {
      const list = order.filter(([o]) => o.col === c).map(([o]) => o), used = []; for (const o of list) { if (o.two && o.via === o.base[1]) o.flip = true; else if (!o.two && o.via.side > 0 && !DEF[o.p.t].glyph && o !== root) o.flip = true; const [po, pq] = o.from, want = po.y + pq.y - (o.two ? 0 : o.via.y); let y = want; const top = o.two ? /led|ldr|pdiode|ptrans/.test(o.p.t) ? 3.6 : 2.3 : 2, bot = o.two ? 2.4 : o.h + 2; for (let k = 0; used.some(([a, b]) => y - top < b && y + bot > a); k++)y = want + (k >> 1) + 1; used.push([y - top, y + bot]); place(o, colX[c], Math.round(y)) }
    }
    const ys = it.filter(o => o.x !== undefined).map(o => o.y + (o.two ? 2 : o.h)); let bx = 0, by2 = Math.max(6, ...ys) + 4; for (const o of rest) { place(o, bx, by2 + (o.two ? 1 : 0)); bx += o.w + 7; if (bx > 50) { bx = 0; by2 += 10 } }
    for (const o of it) { const m = S.sch && S.sch[o.p.id]; if (m) { o.x = m[0]; o.y = m[1]; if (m[2] !== undefined) o.flip = !!m[2] } o.pins = o.base.map(q => ({ ...q, x: o.x + (o.flip ? o.w - q.x : q.x), y: o.y + q.y, side: o.flip ? -q.side : q.side, key: o.p.id + ':' + q.n })) }
    return { it, pw, f, busy, sig };
  }

  /* Lines: each net grows as a tree over a grid, avoiding symbols and other nets */
  function wires(b) {
    const { it, pw, f, busy } = b, xs = it.flatMap(o => [o.x - 6, o.x + o.w + 6]), ys = it.flatMap(o => [o.y - 6, o.y + (o.two ? 1 : o.h) + 6]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 + 1, H = Math.max(...ys) - y0 + 1, N = W * H, block = new Uint8Array(N), own = [new Map(), new Map()], id = (x, y) => (y - y0) * W + x - x0, out = [], flags = [], fail = [];
    for (const o of it) { const [a, c, d, e] = o.two ? [o.x + 1, o.y - 1, o.x + o.w - 1, o.y + 1] : [o.x, o.y, o.x + o.w, o.y + o.h]; for (let y = c; y <= e; y++)for (let x = a; x <= d; x++)block[id(x, y)] = 1 }
    const nets = new Map(), pinAt = new Map(); for (const o of it) for (const q of o.pins) { if (!busy(q.key)) { pinAt.set(id(q.x, q.y), '-'); continue } const n = f(q.key); pinAt.set(id(q.x, q.y), n); if (pw.has(n)) flags.push([q, pw.get(n)]); else (nets.get(n) || nets.set(n, []).get(n)).push(q) }
    for (const fl of flags) { const [q, name] = fl; if (name !== 'GND' && !name.tag && flags.some(([o, n]) => n === 'GND' && o.x === q.x && o.side === q.side && q.y - o.y > 0 && q.y - o.y < 3)) fl[2] = 5 }
    for (const [q, name, len = 2] of flags) { const s = q.side; for (let k = 1; k <= (name.tag ? 6 : len); k++)pinAt.set(id(q.x + s * k, q.y), f(q.key)); if (!name.tag) pinAt.set(id(q.x + s * len, q.y + (name === 'GND' ? 1 : -1)), f(q.key)) }
    const D = [1, W, -1, -W];
    for (const [n, qs] of [...nets].sort((a, b) => a[1].length - b[1].length)) {
      const tree = new Set([id(qs[0].x, qs[0].y)]), left = qs.slice(1).map(q => id(q.x, q.y)), segs = [], deg = new Map();
      while (left.length) {
        const h = new Heap(), g = new Map(), prev = new Map(), goal = new Set(left); for (const c of tree) for (let d = 0; d < 4; d++) { g.set(c * 4 + d, 0); h.push(0, c * 4 + d) } let end = -1;
        while (h.size) { const s = h.pop(), c = s >> 2, d = s & 3; if (goal.has(c)) { end = s; break } const cg = g.get(s); if (cg === -1) continue; g.set(s, -1); const x = c % W; for (let e = 0; e < 4; e++) { const m = c + D[e]; if (m < 0 || m >= N || (e === 0 && x === W - 1) || (e === 2 && x === 0) || ((e + 2) & 3) === d && !tree.has(c)) continue; if (block[m] && !goal.has(m)) continue; const pa = pinAt.get(m); if (pa !== undefined && pa !== n) continue; const ax = e & 1, same = own[ax].get(m), cross = own[ax ^ 1].get(m); if (same !== undefined && same !== n) continue; if (cross !== undefined && cross !== n && (goal.has(m))) continue; if (e !== d && !tree.has(c) && [0, 1].some(k => own[k].get(c) !== undefined && own[k].get(c) !== n)) continue; const v = cg + 1 + (e !== d ? 2.5 : 0) + (cross !== undefined && cross !== n ? 3 : 0), k = m * 4 + e, old = g.get(k); if (old === undefined || (old !== -1 && v < old)) { g.set(k, v); prev.set(k, s); h.push(v, k) } } }
        if (end < 0) { fail.push([qs[0], qs.find(q => id(q.x, q.y) === left[0])]); left.shift(); continue } const path = []; for (let s = end; s !== undefined; s = prev.get(s)) { path.push(s >> 2); if (tree.has(s >> 2) && s !== end) break } left.splice(left.indexOf(end >> 2), 1);
        for (let i = 0; i < path.length; i++) { tree.add(path[i]); if (i) { const ax = Math.abs(path[i] - path[i - 1]) === 1 ? 0 : 1; own[ax].set(path[i], n); own[ax].set(path[i - 1], n); for (const c of [path[i], path[i - 1]]) deg.set(c, (deg.get(c) || 0) + 1) } } segs.push(path.map(c => [c % W + x0, Math.floor(c / W) + y0]));
      } out.push({ n, segs, dots: [...deg].filter(([c, k]) => k > 2 || (k === 2 && qs.some(q => id(q.x, q.y) === c) && segs.length > 1)).map(([c]) => [c % W + x0, Math.floor(c / W) + y0]) });
    } return { out, flags, fail, box: [x0, y0, W, H] };
  }
  function symbol(o) {
    const { p } = o, sx = o.flip ? -1 : 1; let g = '';
    if (o.two) { g = `<g transform="translate(${(o.flip ? o.x + o.w : o.x) * G},${o.y * G}) scale(${sx},1)">${SYM[p.t](p)}</g>`; if (o.flip && /buz|motor/.test(DEF[p.t].sym || p.t)) g = g.replace(/<text x="([\d.]+)"/, '<text transform="translate(84,0) scale(-1,1)" x="$1"'); g += text(o.x + 3, o.y - (/^(led|ldr|pdiode|ptrans)$/.test(p.t) ? 2.9 : p.t === 'spk' ? 2 : (DEF[p.t].sym || p.t) === 'motor' || p.t === 'tr' || p.t === 'bulb' ? 1.6 : 1.4), o.ref) + (o.val ? text(o.x + 3, o.y + ((DEF[p.t].sym || p.t) === 'motor' || p.t === 'tr' ? 2.3 : 2), o.val, 'middle', 11) : p.t === 'tr' ? text(o.x + 3, o.y + 2.3, '9 V AC', 'middle', 11) : '') }
    else {
      const nm = p.t === 'ic' ? o.val : DEF[p.t].name.replace(' board', '').replace(' (I2C)', ''), y = DEF[p.t].glyph;
      if (y) return `<rect x="${o.x * G}" y="${o.y * G}" width="${o.w * G}" height="${o.h * G}" fill="transparent"/><g transform="translate(${(o.x + (o.flip ? o.w : 0)) * G},${o.y * G}) scale(${sx},1)">${L(y.d) + fillP(y.a || 'M0 0Z')}</g>` + o.pins.map(q => L(`M${q.x} ${q.y}L${q.x - q.side} ${q.y}`)).join('') + text(o.x + o.w / 2, o.y - .5, o.ref, 'middle', 12, 'font-weight="500"') + text(o.x + o.w / 2 + (o.w > 6 ? 1.2 : 0), o.y + o.h + .6, y.m || '', 'middle', 10);
      g = `<rect x="${o.x * G}" y="${o.y * G}" width="${o.w * G}" height="${o.h * G}" rx="3" fill="var(--soft)" stroke="${INK}" stroke-width="1.8"/>` + text(o.x + o.w / 2, o.y - .5, o.ref + '  ' + nm, 'middle', 12, 'font-weight="500"');
    }
    for (const q of o.pins) { if (o.two) continue; const e = q.x - q.side; g += L(`M${q.x} ${q.y}L${e} ${q.y}`); g += text(e - q.side * .4, q.y + .33, p.t === 'ic' ? q.n : DEF[p.t].brain ? pinWord(p.t, q.n) : shown(q.n), q.side < 0 ? 'start' : 'end', 11) } return g;
  }
  const flag = (q, name, len = 2) => { const s = q.side, x = q.x + len * s, y = q.y; if (name.tag) return L(`M${q.x} ${y}L${x - s * .8} ${y}`) + text(x - s * .5, y + .32, esc(name.tag), s < 0 ? 'end' : 'start', 10.5); return name === 'GND' ? L(`M${q.x} ${y}L${x} ${y}L${x} ${y + .6}M${x - .8} ${y + .6}L${x + .8} ${y + .6}M${x - .5} ${y + .95}L${x + .5} ${y + .95}M${x - .2} ${y + 1.3}L${x + .2} ${y + 1.3}`) : L(`M${q.x} ${y}L${x} ${y}L${x} ${y - .7}M${x - .6} ${y - .7}L${x + .6} ${y - .7}`) + text(x, y - 1, name, 'middle', 11) };
  function svg(plain) {
    let b = build(), w = b.it.length ? wires(b) : null; if (w?.fail.length) { b = build(true); w = wires(b) } items = b.it; if (!items.length) return null; const pad = 3;
    /* A line that finds no way through becomes a pair of name tags, as on real schematics */
    for (let k = 0; k < 12 && w.fail.length; k++) { for (const n of new Set(w.fail.map(([q]) => b.f(q.key)))) { const ends = b.it.flatMap(o => o.pins.filter(q => b.busy(q.key) && b.f(q.key) === n).map(q => [o, q])), [o, q] = ends.find(([o, q]) => CHIPS[o.p.t]?.outs.includes(q.n) || o.p.t === 'lsw') || ends[0]; b.pw.set(n, { tag: o.ref + '.' + shown(q.n) }) } w = wires(b) } let s = '';
    for (const n of w.out) { for (const q of n.segs) s += `<path d="M${q.filter((p, i) => !i || i === q.length - 1 || (q[i - 1][0] !== q[i + 1][0] && q[i - 1][1] !== q[i + 1][1])).map(p => p.map(v => v * G)).join('L')}" ${st}/>`; for (const [x, y] of n.dots) s += `<circle cx="${x * G}" cy="${y * G}" r="4" fill="${INK}"/>` }
    for (const [a, c] of w.fail) s += `<path d="M${a.x * G} ${a.y * G}L${c.x * G} ${c.y * G}" ${st} stroke-dasharray="5 5"/>`; for (const [q, n, l] of w.flags) s += flag(q, n, l); for (const o of b.it) s += `<g data-id="${o.p.id}" style="cursor:grab"><rect x="${(o.x - .5) * G}" y="${(o.y - 2.8) * G}" width="${(o.w + 1) * G}" height="${((o.two ? 2 : o.h) + 3.4) * G}" fill="${picked === o.p.id && !plain ? 'rgb(15 169 104 / .16)' : 'transparent'}" rx="6"/>${symbol(o)}</g>`;
    const xs = b.it.flatMap(o => o.pins.map(q => q.x).concat(o.x, o.x + o.w)).concat(w.flags.filter(q => q[1].tag).map(([q]) => q.x + q.side * 6)), ys = b.it.flatMap(o => [o.y - 3, o.y + (o.two ? 2.4 : o.h + 1)]); for (const n of w.out) for (const q of n.segs) for (const [x, y] of q) { xs.push(x); ys.push(y) } const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - 1, x1 = Math.max(...xs) + pad, y1 = Math.max(...ys) + 1.5; return { s, box: [x0 * G, y0 * G, (x1 - x0) * G, (y1 - y0) * G], fail: w.fail.length };
  }
  function show(first) {
    const a = $('alt'), r = svg(); if (!r) { a.innerHTML = '<p style="padding:60px 24px">Add parts and wires under Build, and the schematic appears here.</p>'; return } if (first) vb = null; if (!vb) { const k = Math.max(r.box[2] / a.clientWidth, r.box[3] / Math.max(80, a.clientHeight - 110), .7), W = a.clientWidth * k, H = a.clientHeight * k; vb = [r.box[0] + r.box[2] / 2 - W / 2, r.box[1] + r.box[3] / 2 - H / 2, W, H] }
    a.innerHTML = `<svg viewBox="${vb.join(' ')}" id="schsvg" role="img" aria-label="Schematic of your circuit">${r.s}</svg>`; if (!$('schauto')) { $('vbar').innerHTML = '<button id="schauto">Arrange for me</button><button id="schsave">Save as SVG</button>'; $('schauto').onclick = () => { if (!S.sch) { vb = null; return show() } const b = pack(); delete S.sch; vb = null; commit(b) }; $('schsave').onclick = save_ }
  }
  function save_() { const r = svg(true), css = r.s.replaceAll('var(--ink)', '#111').replaceAll('var(--soft)', '#f3f6f9').replace(/<rect[^>]*fill="transparent"[^>]*\/>/g, ''); saveFile('schematic.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r.box.join(' ')}" width="${r.box[2]}" height="${r.box[3]}"><rect x="${r.box[0]}" y="${r.box[1]}" width="100%" height="100%" fill="#fff"/>${css}</svg>`, 'image/svg+xml') }
  const a = $('alt'), pt = e => { const r = a.getBoundingClientRect(); return [vb[0] + (e.clientX - r.left) / r.width * vb[2], vb[1] + (e.clientY - r.top) / r.height * vb[3]] };
  a.addEventListener('pointerdown', e => { if (page !== 'sch' || !vb || e.button) return; a.setPointerCapture(e.pointerId); const g = e.target.closest('[data-id]'), [x, y] = pt(e), o = g && items.find(o => o.p.id === g.dataset.id); picked = o ? o.p.id : null; drag = o ? { o, x, y, ox: o.x, oy: o.y, before: pack() } : { pan: [e.clientX, e.clientY, vb[0], vb[1]] }; if (o) show() });
  a.addEventListener('pointermove', e => { if (page !== 'sch' || !drag) return; if (drag.pan) { const r = a.getBoundingClientRect(); vb[0] = drag.pan[2] - (e.clientX - drag.pan[0]) / r.width * vb[2]; vb[1] = drag.pan[3] - (e.clientY - drag.pan[1]) / r.height * vb[3]; $('schsvg')?.setAttribute('viewBox', vb.join(' ')); return } const [x, y] = pt(e), nx = Math.round(drag.ox + (x - drag.x) / G), ny = Math.round(drag.oy + (y - drag.y) / G), id = drag.o.p.id; if (nx === drag.nx && ny === drag.ny) return; drag.nx = nx; drag.ny = ny; if (!S.sch) S.sch = Object.fromEntries(items.map(o => [o.p.id, [o.x, o.y, o.flip ? 1 : 0]])); S.sch[id] = [nx, ny, drag.o.flip ? 1 : 0]; show() });
  const end = () => { if (page !== 'sch' || !drag) return; const d = drag; drag = null; if (d.o && d.nx !== undefined) commit(d.before) }; a.addEventListener('pointerup', end); a.addEventListener('pointercancel', end);
  const zoomBy = f => { if (!vb) return; const w = vb[2] / f, h = vb[3] / f; vb = [vb[0] + (vb[2] - w) / 2, vb[1] + (vb[3] - h) / 2, w, h]; $('schsvg')?.setAttribute('viewBox', vb.join(' ')) }; a.addEventListener('wheel', e => { if (page !== 'sch') return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * .0015)) }, { passive: false });
  return { show, zoom: zoomBy, fit() { vb = null; show() }, svg, learn(t) { BOX[t] = DEF[t].box } };
})();
