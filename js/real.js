/* WireItUp — the real-world check, and saving graphs and readings.
   Real parts are never exactly their printed value. The check builds the circuit 100 times on paper, each time with slightly different parts,
   and counts how many copies would still do the job. */
'use strict';
/* How far each kind of part can be from its printed value: [what it changes, percent, is it a gain that can halve or double] */
const TOL = { R: 5, C: 20 }, SPREAD = { res: () => ['v', TOL.R], load: () => ['v', TOL.R], pot: () => ['v', 20], cap: () => ['v', TOL.C], ccap: () => ['v', TOL.C], ind: () => ['v', 10], zen: () => ['v', 5], reg: () => ['v', 4], nreg: () => ['v', 4], bat: () => ['v', 3], lab: () => ['c', 1], led: () => ['k', 5], rgb: () => ['k', 5], seg: () => ['k', 5], ...Object.fromEntries(['npn', 'pnp', 'tip31', 'tip32'].map(t => [t, () => ['k', 0, 1]])), ...Object.fromEntries(['nmos', 'pmos', 'mos', 'jfet'].map(t => [t, () => ['k', 25]])) };
const varies = () => (packed() ? flatOf(S).parts : S.parts).filter(p => SPREAD[p.t]);
/* One copy of the circuit. rnd gives a number from 0 to 1. Returns the parts, and how far off each one is */
function copyOf(rnd, from = S.parts) {
  const off = []; return { off, parts: from.map(p => { const s = SPREAD[p.t]?.(); if (!s) return p; const x = rnd() * 2 - 1, k = s[2] ? 2 ** x : 1 + x * s[1] / 100; off.push([p.id, x, k]); return s[0] === 'v' ? { ...p, v: p.v * k } : s[0] === 'c' ? { ...p, c: { ...p.c, v: p.c.v * k } } : { ...p, k } }) };
}
/* Measure one copy. what: { kind: avg, pp, hz or mA, a, b (pins), id (part), rigs (the pins of each board), ms } */
function measureCopy(parts, what) {
  const keep = [S, pinMap]; S = { ...S, parts, wires: what.wires || S.wires }; if (what.wires) indexPins(); try {
    const c = new Circuit({ press: pressed, rigs: what.rigs || {} }), x = c.idx.get(c.f(what.a || '')), y = c.idx.get(c.f(what.b || '')); if (what.kind !== 'mA' && (x === undefined || y === undefined)) return null;
    if (!c.timed) { c.settle(); c.step(1000); if (c.trip) return null; return what.kind === 'mA' ? c.take()[what.id]?.mA ?? null : what.kind === 'avg' ? c.V[x] - c.V[y] : 0 }
    /* Start from rest, so slow capacitors don't have to charge first */
    const was = c.E.map(e => e.v); c.E.forEach(e => { if (e.rest) e.v = e.rest }); c.solve(0); c.solve(0); c.E.forEach((e, i) => { e.v = was[i] }); for (const q of c.C) { q.v = q.v1 = c.V[q.a] - c.V[q.b]; q.hi = q.lo = q.v } for (const l of c.L) l.i = l.i1 = (c.V[l.a] - c.V[l.b]) / l.r;
    const W = what.ms * 1000, T = [], Y = []; c.advance(2 * W); c.take(); c.pr = { add(t0, t1, V) { T.push(t1); Y.push(V[x] - V[y]) } }; c.advance(3 * W); if (what.kind === 'mA') return c.take()[what.id]?.mA ?? null;
    let hi = -1e9, lo = 1e9, s = 0, d = 0; for (let i = 0; i < Y.length; i++) { hi = Math.max(hi, Y[i]); lo = Math.min(lo, Y[i]); if (i) { s += (Y[i] + Y[i - 1]) / 2 * (T[i] - T[i - 1]); d += T[i] - T[i - 1] } } if (what.kind === 'avg') return d ? s / d : Y[0]; if (what.kind === 'pp') return hi - lo;
    const m = (hi + lo) / 2, at = []; let armed = false; for (let i = 1; i < Y.length; i++) { if (Y[i] < m - (hi - lo) * .15) armed = true; if (armed && Y[i] >= m) { at.push(T[i - 1] + (T[i] - T[i - 1]) * (m - Y[i - 1]) / (Y[i] - Y[i - 1] || 1)); armed = false } } return hi - lo > .002 && at.length > 1 ? (at.length - 1) / (at[at.length - 1] - at[0]) * 1e6 : 0;
  } catch { return null } finally { [S, pinMap] = keep }
}
/* Which part is behind most of the difference: [id, share] */
function blame(runs) {
  const ids = runs[0]?.off.map(q => q[0]) || [], n = runs.length, my = runs.reduce((a, r) => a + r.y, 0) / n; let sy = 0; for (const r of runs) sy += (r.y - my) ** 2; if (!(sy > 1e-18)) return null;
  const l = ids.map((id, i) => { const mx = runs.reduce((a, r) => a + r.off[i][1], 0) / n; let xy = 0, xx = 0; for (const r of runs) { xy += (r.off[i][1] - mx) * (r.y - my); xx += (r.off[i][1] - mx) ** 2 } return [id, xx ? xy * xy / xx / sy : 0] }), sum = l.reduce((a, q) => a + q[1], 0); return l.map(([id, s]) => [id, s / sum]).sort((a, b) => b[1] - a[1])[0];
}

/* ---------- The panel ---------- */
const real = { kind: 'avg', id: null, lo: '', hi: '', key: '', runs: null, base: null, job: 0 }, REALS = [['avg', 'Average volts between the probes', 'V'], ['pp', 'Top to bottom of the wave', 'V'], ['hz', 'Frequency at the probes', 'Hz'], ['mA', 'Current through a part', 'mA']];
const realKey = () => JSON.stringify([S.parts.map(p => [p.id, p.v, p.c]), S.wires.map(w => [w.a, w.b])]), realUnit = () => REALS.find(r => r[0] === real.kind)[2], num4 = v => +(+v).toPrecision(4);
function realBox() {
  const t = traced(), v = varies(); if (!part(real.id) || !t.includes(part(real.id))) real.id = (t.find(p => p.t === 'led') || t[0])?.id; const pick = (k, l) => `<select data-tol="${k}">${l.map(n => `<option value="${n}" ${n === TOL[k] ? 'selected' : ''}>±${n}%</option>`).join('')}</select>`, has = (...k) => v.some(p => k.includes(p.t));
  return `<div class="calc" id="realset"><label style="grid-column:1/-1">Look at<select data-real="kind">${REALS.map(([k, n]) => `<option value="${k}" ${k === real.kind ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${real.kind === 'mA' ? `<label>Part<select data-real="id">${t.map(p => `<option value="${p.id}" ${p.id === real.id ? 'selected' : ''}>${esc(nameOf(p))}</option>`).join('')}</select></label>` : ''}<label>Works from (${realUnit()})<input type="number" step="any" data-real="lo" value="${real.lo}" placeholder="10% below"></label><label>to (${realUnit()})<input type="number" step="any" data-real="hi" value="${real.hi}" placeholder="10% above"></label>${has('res', 'load') ? `<label>Resistors${pick('R', [1, 2, 5, 10])}</label>` : ''}${has('cap', 'ccap') ? `<label>Capacitors${pick('C', [5, 10, 20])}</label>` : ''}</div><div class="row"><button data-real="go">Build it 100 times</button></div><div id="realout">${realOut()}</div>`;
}
function realOut() {
  if (real.said) return `<p class="mute">${real.said}</p>`; const r = real.runs; if (!r) return ''; const u = realUnit(), y = r.map(q => q.y), lo = Math.min(...y), hi = Math.max(...y), ok = y.filter(v => v >= real.from && v <= real.to).length, who = blame(r), all = varies().length;
  const a = Math.min(lo, real.from), b = Math.max(hi, real.to), pad = (b - a) * .06 || Math.abs(b) * .1 || 1, x0 = a - pad, x1 = b + pad, W = 320, H = 150, n = 32, X = v => 8 + (v - x0) / (x1 - x0) * (W - 16), bins = Array(n).fill(0); for (const v of y) bins[Math.min(n - 1, Math.floor((v - x0) / (x1 - x0) * n))]++; const top = Math.max(...bins), bw = (W - 16) / n;
  const bars = bins.map((k, i) => { const m = x0 + (i + .5) * (x1 - x0) / n, h = k / top * (H - 52); return k ? `<rect x="${(8 + i * bw + 1).toFixed(1)}" y="${(H - 24 - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${m >= real.from && m <= real.to ? CH1 : '#ff8a7a'}"/>` : '' }).join(''), edge = (v, s, e) => `<path d="M${X(v).toFixed(1)} 20V${H - 24}" stroke="#cfe8df" stroke-dasharray="4 3"/><text x="${X(v).toFixed(1)}" y="14" text-anchor="${e}" font-size="11.5" fill="#cfe8df" ${FONT}>${s} ${num4(v)}</text>`;
  return `${real.key !== realKey() ? '<p class="mute">You have changed the circuit since. Build it again.</p>' : ''}<p><b class="${ok === r.length ? 'ok' : ok < r.length * .8 ? 'bad' : ''}">${ok} of ${r.length} would work.</b> They give ${num4(lo)} to ${num4(hi)} ${u}. With exact values you get ${num4(real.base)} ${u}.</p><svg class="scope" data-plot="real" viewBox="0 0 ${W} ${H}" role="img" aria-label="How many copies gave each result">${bars}${edge(real.from, 'from', X(real.from) < 60 ? 'start' : 'middle')}${edge(real.to, 'to', X(real.to) > W - 50 ? 'end' : 'middle')}<path d="M8 ${H - 24}H${W - 8}" stroke="${AXIS}"/>${stepsOf(x0, x1, 5).map(v => `<text x="${X(v).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="11" fill="${FAINT}" ${FONT}>${+v.toPrecision(5)}</text>`).join('')}</svg>${saveRow('real')}<p>${who && all > 1 ? `<b>${real.names.get(who[0]) || 'One part'}</b> is behind ${Math.round(who[1] * 100)}% of the difference. A more exact one helps the most.` : ''}</p><p class="mute">Resistors and capacitors vary as you chose. Transistor gain goes from half to double, LED volts ±5%, MOSFET turn-on volts ±25%, batteries ±3%. ${sim.on && uno() ? 'The Uno’s pins stay as they were when you pressed the button.' : ''}</p>`;
}
const realPaint = () => { const o = $('realout'); if (o) o.innerHTML = realOut() };
function buildMany(n = 100) {
  const job = ++real.job, say = s => { real.said = s; real.runs = null; realPaint() }, k = real.kind; if (!varies().length) return say('Add a part whose value can vary, like a resistor.'); if (k !== 'mA' && (!S.pr?.r || !S.pr?.k)) return say('Place both probes first, with the buttons above.'); if (uno() && !sim.on && codeInfo.outs.size) return say('Power on first, so the Uno’s pins are set.');
  const td = tdiv || autoTd(), what = { kind: k, a: S.pr?.r, b: S.pr?.k, id: real.id, ms: Math.min(400, Math.max(5, td * 10)), rigs: sim.on ? Object.fromEntries(sim.rigs.map(r => [r.id, r.bd.p.map(p => ({ ...p }))])) : {} }, flat = packed() ? flatOf(S) : null, from1 = flat ? flat.parts : S.parts; if (flat) what.wires = flat.wires; const base = measureCopy(from1, what); real.names = new Map(from1.map(p => [p.id, p.host ? `${DEF[p.t].name} inside ${esc(nameOf(part(p.id.split('/')[0])))}` : esc(nameOf(p))])); if (base === null) return say('That can’t be measured here. Check that the probes touch the powered circuit.'); if (k === 'hz' && !base) return say('There is no steady wave at the probes. Try a longer time per square on the scope.');
  const key = realKey(), runs = [], lim = v => v === '' || !Number.isFinite(+v) ? null : +v; let from = lim(real.lo) ?? base - Math.abs(base) * .1, to = lim(real.hi) ?? base + Math.abs(base) * .1; if (from > to) [from, to] = [to, from];
  const go = () => { if (job !== real.job) return; const t = performance.now(); while (runs.length < n && performance.now() - t < 40) { const c = copyOf(Math.random, from1), y = measureCopy(c.parts, what); runs.push({ off: c.off, y: y === null || !Number.isFinite(y) ? 0 : y }) } if (runs.length < n) { real.said = `Building copy ${runs.length + 1} of ${n}…`; realPaint(); return setTimeout(go) } Object.assign(real, { said: '', runs, base, from, to, key }); realPaint() }; go();
}

/* ---------- Saving graphs and readings ---------- */
const saveRow = k => `<p class="savers"><button class="lk" data-save="${k}" data-as="png">Save picture</button> <button class="lk" data-save="${k}" data-as="csv">Save readings</button></p>`;
const quoted = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', csvLine = a => a.map(v => typeof v === 'number' ? String(Math.abs(v) < 1e-11 ? 0 : +v.toPrecision(8)) : /[",]/.test(v ?? '') ? quoted(v) : v ?? '').join(','), csvOf = rows => '\ufeff' + rows.map(csvLine).join('\r\n') + '\r\n';
/* The numbers behind each graph, with a heading row */
const READINGS = {
  scope() { const td = (tab === 'learn' && project()?.scope?.[0]) || tdiv || autoTd(), d = trace(td); if (!d) return null; const up = q => q?.mid || 0; return [['Time (ms)', 'Probe 1 (V)', ...(d.z ? ['Probe 2 (V)'] : [])], ...d.map(([x, v], i) => [x * td, v + up(d), ...(d.z ? [d.z[i]?.[1] + up(d.z)] : [])]).filter(q => q[0] >= 0 && q[0] <= td * 10)] },
  sweep() { const r = sweepData(); return r.d ? [['Frequency (Hz)', 'Gain (dB)', 'Phase (degrees)'], ...r.d.map(q => [q.f, q.db, q.deg])] : null },
  curve() { const r = curveData(); if (!r.runs) return null; const many = r.runs.length > 1; return [[...(many ? ['Curve'] : []), 'Volts across the part', 'Current (mA)', 'Supply (V)'], ...r.runs.flatMap(q => q.d.map(p => [...(many ? [(curveSet.step.say || (v => v + ' V'))(q.v)] : []), ...p]))] },
  spec() { const d = rawOf(specTop ? specWin : 50), s = d && spectrumOf(d, specTop?.[1] || 5000); return s ? [['Frequency (Hz)', 'Volts'], ...s.map(q => [q[0], q[1]])] : null },
  logic() { const d = recent(), n = project()?.names; return d.length ? [['Time (ms)', ...range(8).map(i => n?.[i] || 'D' + i)], ...d.map(([t, b]) => [t / 1000, ...range(8).map(i => b >> i & 1)])] : null },
  real() { const r = real.runs; return r ? [['Copy', `Result (${realUnit()})`, 'Works', ...r[0].off.map(([id]) => `${part(id) ? refs()[id] : id} off by (%)`)], ...r.map((q, i) => [i + 1, q.y, q.y >= real.from && q.y <= real.to ? 'yes' : 'no', ...q.off.map(o => (o[2] - 1) * 100)])] : null },
  reads() { const t = $('lreads'); return t ? [['Reading', 'Measured', 'Theory'], ...[...t.rows].map(r => [...r.cells].map(c => c.textContent.replace('✓', '').trim()))] : null },
  serial() { const s = sim.sk?.out || sim.sout; return s ? s.split('\n').filter(Boolean).map(l => l.split(/[,\t]/).map(v => v.trim() !== '' && Number.isFinite(+v) ? +v : v.trim())) : null }
};
/* Turn a drawing on the page into a PNG file */
async function pictureOf(svgs, dark = '#0c1512', scale = 3) {
  const size = s => s.viewBox.baseVal, W = Math.max(...svgs.map(s => size(s).width)), H = svgs.reduce((a, s) => a + size(s).height, 0) + 6 * (svgs.length - 1), c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const g = c.getContext('2d'); g.fillStyle = dark; g.fillRect(0, 0, c.width, c.height); let y = 0;
  for (const s of svgs) { const v = size(s), k = s.cloneNode(true); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); k.setAttribute('width', v.width * scale); k.setAttribute('height', v.height * scale); const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); await i.decode(); g.drawImage(i, 0, y * scale); y += v.height + 6 } return new Promise(r => c.toBlob(r, 'image/png'));
}
const saveName = k => fileName(`${$('pname').value} ${{ scope: 'oscilloscope', sweep: 'frequency sweep', curve: 'curve', spec: 'spectrum', logic: 'logic analyzer', real: 'real-world check', reads: 'readings', serial: 'serial monitor' }[k]}`).replace(/\.json$/, '');
async function saveGraph(b) {
  const k = b.dataset.save; if (b.dataset.as === 'csv') { const r = READINGS[k](); if (!r) return toast(k === 'sweep' || k === 'curve' ? 'There is nothing to save yet.' : 'There is nothing to save yet. Power on first.'); return saveFile(saveName(k) + '.csv', csvOf(r), 'text/csv') }
  const near = b.closest('details') || b.closest('.panel'), l = { scope: '#mscope,#lscope', sweep: '.sweep', curve: '.curve', spec: '.spec', logic: '#ldig', real: '[data-plot=real]' }[k], s = [...near.querySelectorAll(l)]; if (s.length) try { saveFile(saveName(k) + '.png', await pictureOf(s), 'image/png') } catch { toast('The picture couldn’t be made in this browser.') }
}
/* A picture of the workbench, for a report. The parts' pictures are put inside the file */
async function saveBench() {
  try {
    const [x0, y0, x1, y1] = whole(), box = [(x0 - 1) * P, (y0 - 1) * P, (x1 - x0 + 2) * P, (y1 - y0 + 2) * P], v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', box.join(' ')); const strip = id => $(id).innerHTML.replace(/<path class="halo"[^>]*><\/path>/g, '').replace(/<g class="frame">[\s\S]*?<\/g>/g, ''), used = new Set(); let html = ['gB', 'gW', 'gP'].map(strip).join('');
    for (const m of html.matchAll(/href="#(pic-[\w-]+)"/g)) used.add(m[1]); const defs = await Promise.all([...used].map(async id => { const e = document.getElementById(id).cloneNode(); const blob = await (await fetch(e.getAttribute('href'))).blob(), url = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(blob) }); e.setAttribute('href', url); return e.outerHTML }));
    v.innerHTML = `<defs>${[...$('bank').querySelectorAll('linearGradient,radialGradient')].map(e => e.outerHTML).join('')}${defs.join('')}</defs><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#dfe2e5"/>${html}`; saveFile(fileName($('pname').value).replace(/\.json$/, '') + '.png', await pictureOf([v], '#dfe2e5', Math.min(3, 3600 / box[2])), 'image/png');
  } catch { toast(location.protocol === 'file:' ? 'Pictures of the circuit can only be saved from the website.' : 'The picture couldn’t be made in this browser.', 6000) }
}
if ($('p-measure')) {
  $('side').addEventListener('click', e => { const b = e.target.closest('[data-save]'); if (b) return saveGraph(b); if (e.target.closest('[data-real=go]')) buildMany() });
  $('p-measure').addEventListener('change', e => { const t = e.target; if (t.dataset.tol) TOL[t.dataset.tol] = +t.value; const k = t.dataset.real; if (!k || k === 'go') return; real[k] = t.value; if (k === 'kind' || k === 'id') { real.runs = null; real.said = ''; real.lo = real.hi = ''; const b = t.closest('[data-box=real]'); b.innerHTML = realBox() } });
}
