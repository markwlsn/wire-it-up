/* WireItUp — choosing a board: the list of all of them, starting a project with one, and changing one for another in a finished circuit. */
'use strict';
const FAMILY = [['The size of an Uno', ['uno']], ['Big', ['mega']], ['Small, for a breadboard', ['nano', 'micro', 'mini', 'mkr']]];
const kindOptions = t => FAMILY.map(([name, s]) => `<optgroup label="${name}">${Object.keys(BOARDS).filter(k => s.includes(BOARDS[k].shape)).map(k => `<option value="${k}" ${k === t ? 'selected' : ''}>${BOARDS[k].name}${BOARDS[k].mcu.v < 5 ? ' (3.3 V)' : ''}</option>`).join('')}</optgroup>`).join('');
const kindList = (t, id = 'kind') => `<select id="${id}" class="kind" aria-label="Which board" title="Change the board. Your wires and code stay">${kindOptions(t)}</select>`;

/* A new project: the board beside a breadboard, or plugged into one */
function boardBase(t) {
  const { shape } = BOARDS[t], w = BODY[shape], big = DEF[t].big; if (big) return [newPart(t, 3, 6, 'U'), newPart('bb', Math.ceil(w[2]) + 8, 6, 'B')];
  return [newPart(t, 16, 6 + (shape === 'mkr' ? 5 : 6), 'U'), newPart('bb', 12, 6, 'B')];
}

const boundsOf = l => { const b = l.map(boxOf); return [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...b.map(q => q[i]))) };

/* Which holes of a breadboard the pins of p are in. null: some are in and some are not, so it can't stand there */
function holesOf(p, parts = S.parts) {
  const at = new Map(); for (const b of parts) if (b.t === 'bb') for (const q of pinsOf(b)) at.set(q.x * 1000 + q.y, q.key); const pins = pinsOf(p).filter(q => Number.isInteger(q.y)), l = pins.map(q => [q.n, at.get(q.x * 1000 + q.y)]), n = l.filter(q => q[1]).length;
  return n === l.length ? l : n || parts.some(b => b !== p && !!DEF[b.t].big && overlap(bodyOf(b), bodyOf(p), 0)) ? null : [];
}
/* Puts another kind of board in the place of p. Wires go to the pin with the same name, and wires of I2C and SPI to where the new board has those */
function swapBoard(p, t) {
  if (!BOARDS[t] || p.t === t) return; const before = pack(), was = mcuOf(p), now = BOARDS[t].mcu, old = p.t, f = connect(new Set()), spots = new Map(pinsOf(p).map(q => [q.n, q])), plugged = DEF[old].big ? [] : holesOf(p) || [], mine = k => k.startsWith(p.id + ':');
  /* What else is on the net of a pin: is it a bus? Chips on SPI only count when the code uses the SPI hardware */
  const fast = /SPI\.h|MCP3008/.test(codeOf(p.id));
  const meets = (n, re) => [...pinMap.values()].some(q => q.p !== p && !DEF[q.p.t].brain && re.test(q.n) && f(q.key) === f(p.id + ':' + n) && (/^\^S(DA|CL)/.test(re.source) || !!DEF[q.p.t].spi || fast)), roles = [[was.sda, now.sda, /^SDA$/], [was.scl, now.scl, /^SCL$/], [was.spi[0], now.spi[0], /^(MOSI|DIN|DI|DS)$/], [was.spi[1], now.spi[1], /^(MISO|DOUT|DO)$/], [was.spi[2], now.spi[2], /^(SCK|CLK|SHCP)$/]];
  const to = n => { for (const [a, b, re] of roles) if (was.io[a] === n && now.io[b] !== n && now.own.has(now.io[b]) && meets(n, re)) return now.io[b]; if (now.own.has(n)) return n; const g = n.replace(/\d$/, ''); return g === 'GND' ? 'GND1' : g === '5V' || n === '5V2' ? '5V' : n === 'SDA' || n === 'SCL' ? now.io[now[n.toLowerCase()]] : n === 'RST' || n === 'RESET' ? ['RESET', 'RST'].find(x => now.own.has(x)) : was.io.indexOf(n) === was.sda ? now.io[now.sda] : was.io.indexOf(n) === was.scl ? now.io[now.scl] : undefined };
  const moved = new Map([...spots.keys()].map(n => [n, to(n)])), lines = plugged.filter(([n, hole]) => hole && [...pinMap.values()].some(q => q.p !== p && q.p.t !== 'bb' && f(q.key) === f(p.id + ':' + n)) || S.wires.some(w => hole && [w.a, w.b].some(k => k !== hole && !mine(k) && pinMap.get(k)?.p.t === 'bb' && f(k) === f(hole))));
  p.t = t; p.r = 0; let lost = 0;
  for (const w of S.wires) for (const e of ['a', 'b']) if (mine(w[e])) { const n = w[e].slice(p.id.length + 1), q = moved.get(n); if (q) { w[e] = p.id + ':' + q; delete w.m; continue } const at = spots.get(n), other = w[e === 'a' ? 'b' : 'a']; lost++; if (mine(other) || other[0] === '@') { w.gone = 1; continue } w.a = other; w.b = '@' + w.id; w.e = onMat(at.x, at.y); delete w.m }
  S.wires = S.wires.filter(w => !w.gone);
  /* Room for it. Others move aside for a bigger board, and a small one looks for free holes */
  let wired = 0; const seat = () => { if (DEF[t].big) { const b = boxOf(p), hit = S.parts.filter(q => q !== p && !!DEF[q.t].big && overlap(b, boxOf(q))); if (!hit.length) return true; const x = Math.min(...hit.map(q => boxOf(q)[0])), dx = Math.ceil(b[2] + 3 - x), go = S.parts.filter(q => q !== p && boxOf(q)[0] >= x - .5); if (dx > 0 && x > b[0] + 4 && Math.max(...go.map(q => boxOf(q)[2])) + dx < WX - 1) { for (const q of go) q.x += dx; for (const w of S.wires) { if (isLoose(w)) w.e = onMat(w.e[0] + dx, w.e[1]); delete w.m } return true } return false } const h = holesOf(p); return !!h && !S.parts.some(q => q !== p && q.t !== 'bb' && overlap(boxOf(q), boxOf(p), 0)) };
  clampPart(p); if (!seat()) { freeSpot(p); seat() }
  /* It stood in the breadboard and doesn't any more, or its pins are in other holes: a wire from each pin that was in use */
  indexPins(); const there = new Map(DEF[t].big ? [] : holesOf(p) || []); for (const [n, hole] of lines) { const q = moved.get(n); if (!q) { lost++; continue } const g = connect(new Set()); if (g(p.id + ':' + q) === g(hole)) continue; S.wires.push({ id: 'w' + S.n++, a: p.id + ':' + q, b: hole, s: S.sig++ }); wired++; indexPins() }
  if (S.built?.[p.id] && now.real !== was.real) setBuilt(p.id, undefined); if (S.pr) for (const k in S.pr) if (S.pr[k] && mine(S.pr[k])) { const q = moved.get(S.pr[k].slice(p.id.length + 1)); if (q) S.pr[k] = p.id + ':' + q; else S.pr = null; if (!S.pr) break }
  if (sim.on) stop(); indexPins(); reroute(S.wires); seenInfo.clear(); commit(before); testCode(); check(); showNotes(); fit(true);
  toast([`This is now an ${DEF[t].name}.`, lost && `${lost > 1 ? lost + ' wires have' : 'One wire has'} no matching pin on it.`, now.v !== was.v && (now.v < 5 ? 'Its pins work at 3.3 V, so check the parts that give 5 V.' : 'Its pins work at 5 V.')].filter(Boolean).join(' '), 7000);
}
addEventListener('change', e => { if (!e.target.classList?.contains('kind') || e.target.closest('dialog')) return; const p = e.target.id === 'kind' ? part(sel) : uno(); if (p) swapBoard(p, e.target.value) });
