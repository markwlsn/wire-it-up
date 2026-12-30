/* WireItUp — parts that people make themselves. There are two kinds:
     a circuit packed into one chip: { name, about, pins: { NAME: net number }, parts: [{ id, t, v, c }], nets: [['R1:1', 'C1:2'], …] }
     a part described by rules:      { name, about, pins: ['VCC', …], plus, minus, min, knobs: [{ k, min, max, unit, def }], rules: [{ pin, volts } or { a, b, ohms }] }
   Each one gets a name made from its contents, so a project always keeps the version it was built with.
   Rules are worked out by the small calculator below. Nothing in a shared part is ever run as code. */
'use strict';

/* ---------- The calculator: turns "light > 50 ? 5 : 0" into a function of its names ---------- */
const CALCS = { min: Math.min, max: Math.max, abs: Math.abs, sqrt: x => Math.sqrt(Math.max(0, x)), sin: Math.sin, cos: Math.cos, exp: x => Math.exp(Math.min(80, x)), log: x => Math.log(Math.max(1e-12, x)), floor: Math.floor, round: Math.round, random: () => Math.random() };
/* names: the words it may use. Gives { f(get), uses: Set }, where get(name) is that name's value, or throws an Error with a plain explanation */
function formula(text, names) {
  const toks = [], uses = new Set(), s = String(text).trim(), pinish = [...names].sort((a, b) => b.length - a.length); if (!s) throw new Error('Write a formula first.'); if (s.length > 300) throw new Error('This formula is too long.');
  for (let i = 0; i < s.length;) {
    if (/\s/.test(s[i])) { i++; continue } let m = /^\d*\.?\d+(?:e[-+]?\d+)?/i.exec(s.slice(i)); const before = toks[toks.length - 1]; if (m) { toks.push({ n: +m[0] }); i += m[0].length; continue }
    m = /^[A-Za-z_]\w*/.exec(s.slice(i)); const word = pinish.find(n => s.startsWith(n, i) && !/\w/.test(/\w$/.test(n) ? s[i + n.length] || ' ' : ' ')); if (word && (!m || word.length >= m[0].length)) { toks.push({ w: word }); i += word.length; continue }
    if (m) { toks.push({ w: m[0] }); i += m[0].length; continue } m = /^(?:<=|>=|==|!=|&&|\|\||[-+*/%()<>?:,!^])/.exec(s.slice(i)); if (!m) throw new Error(`I don’t understand “${s[i]}” here.`); toks.push({ o: m[0] }); i += m[0].length;
  }
  let i = 0; const is = o => toks[i]?.o === o, eat = o => is(o) && ++i, need = o => { if (!eat(o)) throw new Error(toks[i] ? `I expected “${o}” before “${toks[i].o ?? toks[i].w ?? toks[i].n}”.` : `The formula ends too early. I expected “${o}”.`) };
  const bin = (next, ops) => () => { let a = next(); for (; ;) { const o = toks[i]?.o; if (!o || !Object.prototype.hasOwnProperty.call(ops, o)) return a; i++; const b = next(), f = ops[o], x = a; a = g => f(x(g), b(g)) } };
  const unit = () => {
    const t = toks[i++]; if (!t) throw new Error('The formula ends too early.'); if (t.n !== undefined) return () => t.n; if (t.o === '(') { const e = pick(); need(')'); return e } if (t.o === '-') { const e = unit(); return g => -e(g) } if (t.o === '+') return unit(); if (t.o === '!') { const e = unit(); return g => e(g) ? 0 : 1 }
    if (t.w) { if (names.includes(t.w)) { uses.add(t.w); return g => g(t.w) } if (t.w === 't') { uses.add('t'); return g => g('t') } if (t.w === 'pi') return () => Math.PI; if (Object.prototype.hasOwnProperty.call(CALCS, t.w)) { need('('); const a = []; if (!is(')')) do a.push(pick()); while (eat(',')); need(')'); const f = CALCS[t.w]; if (t.w !== 'random' && !a.length) throw new Error(`${t.w}() needs a value.`); if (t.w === 'random') uses.add('t'); return g => f(...a.map(e => e(g))) } throw new Error(`I don’t know “${t.w}”. Use ${names.length ? names.join(', ') : 'numbers'}, or t for the seconds.`) } throw new Error(`I didn’t expect “${t.o}” here.`);
  };
  const power = () => { const a = unit(); if (!eat('^')) return a; const b = power(); return g => Math.pow(a(g), b(g)) }, times = bin(power, { '*': (a, b) => a * b, '/': (a, b) => b ? a / b : 0, '%': (a, b) => b ? a % b : 0 }), plus = bin(times, { '+': (a, b) => a + b, '-': (a, b) => a - b }), less = bin(plus, { '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b) }), same = bin(less, { '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) }), and = bin(same, { '&&': (a, b) => +(!!a && !!b) }), or = bin(and, { '||': (a, b) => +(!!a || !!b) });
  let deep = 0; function pick() { if (++deep > 60) throw new Error('This formula has too many brackets.'); const c = or(); if (!eat('?')) return c; const a = pick(); need(':'); const b = pick(); return g => c(g) ? a(g) : b(g) }
  const e = pick(); if (i < toks.length) throw new Error(`I didn’t expect “${toks[i].o ?? toks[i].w ?? toks[i].n}” here.`); return { uses, f: g => { const v = e(g); return Number.isFinite(v) ? Math.max(-1e9, Math.min(1e9, v)) : 0 } };
}

/* ---------- Checking what comes in from files and links ---------- */
const plainText = (s, n = 60) => String(s ?? '').replace(/[<>&"'`\\]/g, '').slice(0, n).trim(), PINNAME = /^[A-Za-z0-9_+−.-]{1,6}$/, KNOB = /^[A-Za-z][A-Za-z0-9_]{0,11}$/, SAFEID = /^[\w.−+-]{1,40}$/;
/* Keep only values a part can really have */
function tamePart(p) {
  const d = DEF[p.t], q = newPart(p.t, +p.x || 0, +p.y || 0, p.id); q.r = [0, 1, 2, 3].includes(p.r) ? p.r : 0; if (d.vals) { if (typeof p.v === 'number' && Number.isFinite(p.v) && typeof d.vals.def === 'number') q.v = p.v; else if (d.vals.opts.includes(p.v)) q.v = p.v; else if (typeof d.vals.def === 'number' && Number.isFinite(parseFloat(p.v))) q.v = parseFloat(p.v) }
  for (const k in p.c || {}) { const v = p.c[k]; if (!/^\w+$/.test(k) || k === '__proto__') continue; if (typeof v === 'number' && Number.isFinite(v) || typeof v === 'boolean') q.c[k] = v; else if (typeof v === 'string') q.c[k] = v.replace(/[<>&"'`]/g, '').slice(0, 4000) } return q;
}
/* Parts that need a hand, an eye or the sketch can't go inside a chip, and supplies and boards stay outside */
const SHOWN = new Set(['lcd', 'sonar', 'dht', 'pir', 'servo', 'buz', 'motor', 'btn', 'seg']), staysOut = p => { const d = DEF[p.t]; return p.t === 'bb' || p.t === 'bat' || p.t === 'tr' || !!d.brain || !!d.source }, cantPack = p => { const d = DEF[p.t]; return SHOWN.has(p.t) || !!(d.state || d.bus || d.spi || d.i2c || d.serial || d.clock || d.pulse || d.play || d.pwr && !d.chip && d.big) };
const hashOf = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ s.charCodeAt(i) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) };
/* Clean a description of a part. Throws an Error that says what is wrong */
function tameOwn(r) {
  const name = plainText(r?.name, 30); if (!name) throw new Error('Give the part a name.'); const out = { name, about: plainText(r.about, 160) };
  const okPins = l => { if (l.length < 2) throw new Error('A part needs at least two pins.'); if (l.length > 24) throw new Error('A part can have up to 24 pins.'); for (const n of l) if (!PINNAME.test(n)) throw new Error(`“${plainText(n, 12)}” can’t be a pin name. Use up to 6 letters or numbers.`); if (new Set(l).size < l.length) throw new Error('Two pins have the same name.') };
  if (Array.isArray(r.parts)) {
    if (!r.parts.length || r.parts.length > 200) throw new Error('A chip needs between 1 and 200 parts inside.'); const ids = new Set(); out.parts = r.parts.map(p => { if (!p || !DEF[p.t] || !SAFEID.test(p.id) || ids.has(p.id) || staysOut(p) || cantPack(p)) throw new Error('This chip has a part inside that can’t be used.'); ids.add(p.id); const q = tamePart(p); return { id: q.id, t: q.t, ...(q.v !== undefined ? { v: q.v } : {}), c: q.c, x: q.x, y: q.y, r: q.r } });
    const keys = new Set(out.parts.flatMap(p => DEF[p.t].pins.map(([n]) => p.id + ':' + n))); out.nets = (r.nets || []).slice(0, 600).map(n => n.map(k => { if (!keys.has(k)) throw new Error('This chip has a broken connection inside.'); return k })); out.pins = {}; okPins(Object.keys(r.pins || {})); for (const [n, i] of Object.entries(r.pins)) { if (!out.nets[i]) throw new Error('This chip has a broken pin.'); out.pins[n] = +i }
    if (depthOf(out) > 5) throw new Error('These chips are packed too deep.'); if (Array.isArray(r.wires)) out.wires = r.wires.slice(0, 600).filter(w => w && typeof w.a === 'string' && typeof w.b === 'string').map(w => ({ a: w.a.slice(0, 60), b: w.b.slice(0, 60) })); if (Array.isArray(r.bbs)) out.bbs = r.bbs.slice(0, 8).filter(b => b && SAFEID.test(b.id)).map(b => ({ id: b.id, x: +b.x || 0, y: +b.y || 0 })); return out;
  }
  const pins = (r.pins || []).map(n => String(n).trim()); okPins(pins); out.pins = pins; for (const k of ['plus', 'minus']) { if (r[k] && !pins.includes(r[k])) throw new Error(`There is no pin called “${plainText(r[k], 12)}”.`); if (r[k]) out[k] = r[k] } if (!out.minus) throw new Error('Choose which pin is GND. Voltages are measured from it.'); if (out.plus) out.min = Math.max(0, Math.min(50, Number.isFinite(+r.min) ? +r.min : 3));
  out.knobs = (r.knobs || []).slice(0, 4).map(q => { if (!KNOB.test(q.k)) throw new Error(`“${plainText(q.k, 14)}” can’t be a slider name. Use one short word.`); if (pins.includes(q.k) || q.k === 't' || Object.prototype.hasOwnProperty.call(CALCS, q.k)) throw new Error(`“${q.k}” is already used. Choose another slider name.`); const min = +q.min || 0, max = Number.isFinite(+q.max) ? +q.max : 100; if (!(max > min)) throw new Error(`The slider ${q.k} has to end higher than it starts.`); return { k: q.k, min, max, unit: plainText(q.unit, 6), def: Math.max(min, Math.min(max, Number.isFinite(+q.def) ? +q.def : (min + max) / 2)) } }); if (new Set(out.knobs.map(q => q.k)).size < out.knobs.length) throw new Error('Two sliders have the same name.');
  const knobs = out.knobs.map(q => q.k), any = [...pins, ...knobs]; out.rules = (r.rules || []).slice(0, 24).map(q => { if (q.pin) { if (!pins.includes(q.pin)) throw new Error(`There is no pin called “${plainText(q.pin, 12)}”.`); if (q.pin === out.minus || q.pin === out.plus) throw new Error(`${q.pin} is a power pin, so it can’t be an output.`); try { formula(q.volts, any) } catch (e) { throw new Error(`Volts on ${q.pin}: ${e.message}`) } return { pin: q.pin, volts: String(q.volts).trim() } } for (const k of [q.a, q.b]) if (!pins.includes(k)) throw new Error('Choose the two pins of the resistance.'); if (q.a === q.b) throw new Error('A resistance needs two different pins.'); try { formula(q.ohms, knobs) } catch (e) { throw new Error(`Ohms from ${q.a} to ${q.b}: ${e.message}`) } return { a: q.a, b: q.b, ohms: String(q.ohms).trim() } });
  if (!out.rules.length) throw new Error('Add at least one rule, so the part does something.'); if (new Set(out.rules.filter(q => q.pin).map(q => q.pin)).size < out.rules.filter(q => q.pin).length) throw new Error('One pin has two rules for its volts.'); return out;
}
const depthOf = r => 1 + Math.max(0, ...(r.parts || []).map(p => DEF[p.t]?.own ? depthOf(DEF[p.t].own) : 0));

/* ---------- Making a part out of a description ---------- */
/* The name that this description gets */
const ownId = r => 'my' + hashOf(JSON.stringify(r));
function makeOwn(rec) {
  const r = tameOwn(rec), t = ownId(r); if (DEF[t]) return t; const list = Array.isArray(r.pins) ? r.pins : Object.keys(r.pins), left = Math.ceil(list.length / 2), size = [8, 14, 16, 20, 24].find(n => n / 2 >= left) || 24, half = size / 2, names1 = range(size).map(i => i < half ? list[i] && i < left ? list[i] : 'NC' + (i + 1) : list[left + i - half] || 'NC' + (i + 1)), nc = names1.filter(n => !list.includes(n)), outs = (r.rules || []).filter(q => q.pin).map(q => q.pin), short = r.name.length > half * 1.9 ? r.name.slice(0, Math.floor(half * 1.9)) : r.name;
  MOD[t] = { ...chipFace(size), cat: 'Mine', name: r.name, own: r, pins: dip(size, names1), tags: 'my own part', about: r.about || (r.parts ? `Your own chip, with ${r.parts.length} part${r.parts.length > 1 ? 's' : ''} inside.` : 'A part you made.'), opt: [...nc, ...outs, ...(r.parts ? list.filter(n => !/^(VCC|GND)$/.test(n)) : [])], slow: 1, box: [list.slice(0, left), list.slice(left)], mark: chipText(half, short, 'MY PART'), acts: [['edit', 'Change this part'], ...(r.wires ? [['inside', 'Look inside']] : [])], act: (p, k) => ownAct(p, k), ctl: (r.knobs || []).map(q => ({ k: q.k, label: q.k, min: q.min, max: q.max, step: +((q.max - q.min) / 200).toPrecision(1), unit: q.unit, def: q.def })), net: r.parts ? () => { } : rulesNet(r), ...(r.parts ? { inner: r } : r.plus ? { pwr: [r.plus, r.minus, r.min] } : {}) };
  register(); if (typeof Schematic !== 'undefined') Schematic.learn(t); return t;
}
function rulesNet(r) {
  const knobs = r.knobs.map(q => q.k), any = [...r.pins, ...knobs], rules = r.rules.map(q => ({ ...q, e: formula(q.pin ? q.volts : q.ohms, q.pin ? any : knobs) }));
  return n => {
    if (r.plus) n.R(r.plus, r.minus, 5000); const live = rules.some(q => [...q.e.uses].some(k => !knobs.includes(k))), get = k => k === 't' ? n.t() / 1e6 : knobs.includes(k) ? +n.p.c[k] : n.v(k, r.minus); if (live) n.moving();
    for (const q of rules) if (q.pin) { /* worked out once per moment, from the voltages of the moment before */ let at = -1, val = 0; n.src(q.pin, r.minus, { v: t => { if (t !== at) { at = t; val = r.plus && n.v(r.plus, r.minus) < r.min ? 0 : q.e.f(get) } return val }, r: 50, main: 0 }) } else n.R(q.a, q.b, Math.max(.01, q.e.f(get)));
    for (const k of new Set(rules.flatMap(q => [...q.e.uses]))) if (r.pins.includes(k) && k !== r.minus && !rules.some(q => q.pin === k)) n.R(k, r.minus, 1e6);
  };
}
/* Descriptions that came with a project. Those that hold other chips come after them */
function takeOwn(list) { const made = new Map(); if (!Array.isArray(list)) return; let left = list.slice(0, 60); for (let go = true; go && left.length;) { go = false; left = left.filter(r => { try { makeOwn(r); go = true; return false } catch { return true } }) } }
/* The descriptions a set of parts needs, the innermost first */
const ownIn = parts => { const out = new Map(), add = p => { const r = DEF[p.t]?.own; if (!r || out.has(p.t)) return; (r.parts || []).forEach(add); out.set(p.t, r) }; parts.forEach(add); return [...out.values()] };

/* ---------- Looking inside ---------- */
/* The same circuit with every packed chip opened up. Inner parts are named chip/part, and stand far away so that nothing touches by accident */
function flatOf(s) {
  const parts = [], wires = s.wires.slice(); let k = 0; const add = p => {
    const r = !p.open && DEF[p.t].inner; if (!r) return parts.push(p); parts.push({ ...p, open: 1 }); for (const q of r.parts) add({ ...newPart(q.t, 0, 0, p.id + '/' + q.id), ...(q.v !== undefined ? { v: q.v } : {}), c: q.c, x: 200 + 64 * k++, y: 0, r: 0, host: p.id });
    const join = (a, b) => wires.push({ id: p.id + '/w' + wires.length, a, b, s: 0 }); for (const n of r.nets) for (let i = 1; i < n.length; i++) join(p.id + '/' + n[i - 1], p.id + '/' + n[i]); for (const [n, i] of Object.entries(r.pins)) if (r.nets[i].length) join(p.id + ':' + n, p.id + '/' + r.nets[i][0]);
  }; s.parts.forEach(add); return { ...s, parts, wires };
}
/* Work on the opened-up circuit for a moment */
const packed = () => S.parts.some(p => !p.open && DEF[p.t].inner);
function inFlat(f) { if (!packed()) return f(); const keep = [S, pinMap]; S = flatOf(S); indexPins(); try { return f() } finally { [S, pinMap] = keep } }

/* What a selection would look like as a chip: every connection in it, the parts that can't come along, and which connections go outside */
function packable(ids) {
  const f = netlist(), mine = S.parts.filter(p => ids.has(p.id) && !staysOut(p)), bad = mine.filter(cantPack), inn = mine.filter(p => !cantPack(p)), names2 = refs(), nets2 = new Map();
  for (const p of inn) for (const [n] of DEF[p.t].pins) { if (DEF[p.t].own && /^NC\d+$/.test(n)) continue; const r = f(p.id + ':' + n); (nets2.get(r) || nets2.set(r, { keys: [], out: [] }).get(r)).keys.push(p.id + ':' + n) }
  for (const q of pinMap.values()) if (q.p.t !== 'bb' && !inn.includes(q.p)) nets2.get(f(q.key))?.out.push(q.key); let k = 0; const used = new Set(), fresh = w => { let s = w, i = 2; while (used.has(s)) s = w.slice(0, 5) + i++; used.add(s); return s };
  const list = [...nets2].map(([root, q]) => { const o = q.out.map(k => k.split(':')[1].replace(/^GND\d$/, 'GND')), plus = o.some(n => n === '5V' || n === '+' || n === 'VCC'), gnd = o.some(n => n === 'GND' || n === '−' || n === 'COM'); /* a chip inside already has a good name for its output */ const own1 = q.keys.map(k => k.split(':')).filter(([id, n]) => DEF[part(id).t].cat === 'Chips' && /^(OUT|Y|W|Q)\w?$/.test(n)).map(q => q[1])[0]; return { root, ...q, on: q.out.length > 0 || /^OUT/.test(own1) || !!S.pr && [S.pr.r, S.pr.r2].some(k => k && f(k) === root), name: gnd ? fresh('GND') : plus ? fresh('VCC') : own1 ? fresh(own1) : '' } }); for (const q of list) if (!q.name) q.name = fresh(q.on ? 'IO' + ++k : 'N' + ++k); list.sort((a, b) => b.on - a.on || b.keys.length - a.keys.length);
  return { inn, bad, nets: list, say: key => { const [id, n] = key.split(':'); return `${names2[id] || id} ${n}` } };
}
/* The description of a chip, from a selection and the chosen pins: { root: name } */
function packOf(p, name, about, pins) {
  const ids = new Set(p.inn.map(q => q.id)), at = Object.fromEntries(p.nets.map((q, i) => [q.root, i])), here = k => { const id = k.split(':')[0]; return ids.has(id) || part(id)?.t === 'bb' };
  return { name, about, parts: p.inn.map(({ id, t, v, c, x, y, r }) => ({ id, t, v, c, x, y, r })), nets: p.nets.map(q => q.keys), pins: Object.fromEntries(Object.entries(pins).map(([r, n]) => [n, at[r]])), wires: S.wires.filter(w => !isLoose(w) && here(w.a) && here(w.b)).map(({ a, b }) => ({ a, b })), bbs: kind('bb').map(({ id, x, y }) => ({ id, x, y })) };
}

/* ---------- Saved parts and the window for making them ---------- */
const MINE = 'wireitup-myparts', myParts = () => { try { return JSON.parse(store.get(MINE)) || [] } catch { return [] } }, keepPart = (r, old) => { const id = ownId(tameOwn(r)), l = myParts().filter(q => { const i = ownId(q); return i !== id && i !== old }); return store.set(MINE, JSON.stringify([...l, tameOwn(r)])) };
const forgetPart = id => store.set(MINE, JSON.stringify(myParts().filter(q => ownId(q) !== id)));
/* Compiled sketches from a file: see compiler.js */
const tameBuilt = (o, ids) => { const l = Object.entries(o || {}).filter(([id, q]) => ids.has(id) && q && typeof q === 'object').map(([id, q]) => [id, typeof q.bin === 'string' && q.bin.length < 45000 && /^[A-Za-z0-9+/]+=*$/.test(q.bin) ? { bin: q.bin, size: +q.size || 0, ram: +q.ram || 0, of: +q.of || 0, ...(q.file ? { file: String(q.file).replace(/[^\w .()+-]/g, '').slice(0, 60) } : {}), ...(q.off ? { off: 1 } : {}) } : {}]); return l.length ? Object.fromEntries(l) : undefined };
/* A circuit from a file or a link, with everything unexpected taken out */
function tameFile(o) {
  if (!Array.isArray(o?.parts)) throw new Error('not a circuit'); takeOwn(o.own); const ids = new Set(), num = (v, d) => Number.isFinite(+v) ? +v : d, text = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined;
  const parts = o.parts.slice(0, 2000).filter(p => p && Object.prototype.hasOwnProperty.call(DEF, p.t) && SAFEID.test(p.id) && !ids.has(p.id) && ids.add(p.id)).map(tamePart), pins = pinIndex(parts), color = c => /^#[0-9a-f]{3,8}$/i.test(c) ? c : undefined, spots = q => Object.fromEntries(Object.entries(q || {}).filter(([k, v]) => ids.has(k.split('/')[0]) && /^[\w./−+-]+$/.test(k) && Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 3).map(x => num(x, 0))]));
  const wires = (Array.isArray(o.wires) ? o.wires : []).slice(0, 4000).filter(w => w && SAFEID.test(w.id) && pins.has(w.a) && (pins.has(w.b) || Array.isArray(w.e))).map(w => ({ id: w.id, a: w.a, b: pins.has(w.b) ? w.b : '@' + w.id, s: num(w.s, 0) | 0, c: color(w.c), m: Array.isArray(w.m) ? w.m.slice(0, 200).filter(Array.isArray).map(q => [Math.round(num(q[0], 0)), Math.round(num(q[1], 0))]) : undefined, e: Array.isArray(w.e) ? w.e.slice(0, 2).map(v => num(v, 0)) : undefined }));
  const pr = o.pr && pins.has(o.pr.r) && pins.has(o.pr.k) ? { r: o.pr.r, k: o.pr.k, ...(pins.has(o.pr.r2) ? { r2: o.pr.r2 } : {}) } : null, codes = o.codes && Object.fromEntries(Object.entries(o.codes).filter(([k, v]) => ids.has(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 200000)]));
  return { parts, wires, n: num(o.n, 99), sig: num(o.sig, 0), pr, code: text(o.code, 200000), codes, board: ids.has(o.board) ? o.board : undefined, notes: text(o.notes, 200000), sch: o.sch ? spots(o.sch) : undefined, pcb: o.pcb ? { mode: o.pcb.mode === 'home' ? 'home' : 'fab', pos: spots(o.pcb.pos) } : undefined, own: ownIn(parts), built: tameBuilt(o.built, ids) };
}
