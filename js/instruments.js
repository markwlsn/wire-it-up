/* WireItUp — bench instruments for circuits classes: the frequency sweep (Bode plot) and the I-V curve tracer.
   Both read the circuit directly instead of waiting for it to run, so they answer at once and need no power. */
'use strict';
const CH1 = '#c69200', CH2 = '#3987e5', GRID = '#1f4a3e', AXIS = '#4f8f7c', FAINT = '#a9cfc2';
const siHz = f => f >= 1e6 ? +(f / 1e6).toPrecision(3) + ' MHz' : f >= 1e3 ? +(f / 1e3).toPrecision(3) + ' kHz' : +f.toPrecision(3) + ' Hz';
/* Round steps for an axis: about n of them between a and b */
const stepsOf = (a, b, n = 5) => { const raw = (b - a) / n || 1, e = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].find(k => k * e >= raw * .999) * e, out = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : +v.toPrecision(10)); return out };
/* A small plot. o: { x: [from, to], y, log, xs, ys (labels), xt(v), yt(v), lines: [{ p: [[x, y] …], c, name, w }], marks: [[x, y, text]], h, note } */
function plotSVG(o) {
  const W = 320, H = o.h || 170, l = 40, r = 8, t = 18, b = 20, lx = o.log ? Math.log10 : v => v, X = v => l + (lx(v) - lx(o.x[0])) / (lx(o.x[1]) - lx(o.x[0])) * (W - l - r), Y = v => H - b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - t - b), tx = (x, y, s, a, c = FAINT, z = 11) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${z}" fill="${c}" ${FONT}>${s}</text>`;
  const clip = 'c' + (plotSVG.n = (plotSVG.n || 0) + 1); let s = `<clipPath id="${clip}"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath><path d="${o.xs.map(v => `M${X(v).toFixed(1)} ${t}V${H - b}`).join('')}${o.ys.map(v => `M${l} ${Y(v).toFixed(1)}H${W - r}`).join('')}" stroke="${GRID}"/>`;
  if (!o.log && o.x[0] < 0 && o.x[1] > 0) s += `<path d="M${X(0)} ${t}V${H - b}" stroke="${AXIS}"/>`; if (o.y[0] < 0 && o.y[1] > 0) s += `<path d="M${l} ${Y(0)}H${W - r}" stroke="${AXIS}"/>`;
  s += o.xs.map((v, i) => tx(X(v), H - 6, o.xt(v), i === o.xs.length - 1 && X(v) > W - 24 ? 'end' : 'middle')).join('') + o.ys.map(v => tx(l - 5, Y(v) + 3.6, o.yt(v), 'end')).join('') + tx(6, 11, o.name, 'start', '#cfe8df', 11.5);
  s += `<g clip-path="url(#${clip})">` + o.lines.map(q => `<path d="M${q.p.map(([x, y]) => X(x).toFixed(1) + ' ' + Math.max(-60, Math.min(H + 60, Y(y))).toFixed(1)).join('L')}" fill="none" stroke="${q.c}" stroke-width="${q.w || 2}" stroke-linejoin="round" ${q.dash ? `stroke-dasharray="${q.dash}"` : ''}/>`).join('') + '</g>';
  s += o.lines.filter(q => q.name).map(q => { const e = q.p[q.p.length - 1]; return tx(Math.min(W - r - 3, X(e[0]) - 3), Math.max(t + 9, Math.min(H - b - 4, Y(e[1]) - 5)), q.name, 'end', '#cfe8df', 10.5) }).join('');
  s += (o.marks || []).map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#fff" stroke="#0c1512" stroke-width="2"/>`).join('') + (o.at !== undefined ? `<path d="M${X(o.at)} ${t}V${H - b}" stroke="#cfe8df" stroke-opacity=".6"/>` : '') + (o.note ? tx(W / 2 + 14, H / 2, o.note, 'middle', '#cfe8df', 13) : '');
  return { svg: s, h: H, back: px => { const k = Math.max(0, Math.min(1, (px * W - l) / (W - l - r))), v = lx(o.x[0]) + k * (lx(o.x[1]) - lx(o.x[0])); return o.log ? 10 ** v : v } };
}

/* ---------- Frequency sweep ---------- */
const FREQS = range(181).map(i => 10 ** (i / 30)); let sweepAt = null, sweepNow = null;
function sweepData() {
  const g = kind('gen')[0]; if (!g) return { note: 'Add a signal generator' }; if (!S.pr?.r || !S.pr?.k) return { note: 'Place both probes on pins' };
  let d = null; try { d = bode(g.id, S.pr.r, S.pr.k, FREQS) } catch { } if (!d) return { note: 'A probe isn’t touching the circuit' };
  const top = d.reduce((a, b) => b.db > a.db ? b : a), out = { d, top, cut: [] }, lim = top.db - 3.0103; for (let i = 1; i < d.length; i++) { const a = d[i - 1], b = d[i]; if ((a.db - lim) * (b.db - lim) < 0) { const k = (lim - a.db) / (b.db - a.db); out.cut.push(10 ** (Math.log10(a.f) + k * (Math.log10(b.f) - Math.log10(a.f)))) } }
  let last = null; for (const q of d) { if (last !== null) { while (q.deg - last > 180) q.deg -= 360; while (q.deg - last < -180) q.deg += 360 } last = q.deg } return out;
}
const sweepBox = () => `<svg class="scope sweep" viewBox="0 0 320 170" data-plot="db" role="img" aria-label="Gain at each frequency"></svg><svg class="scope sweep" viewBox="0 0 320 120" data-plot="deg" role="img" aria-label="Phase at each frequency" style="margin-top:4px"></svg><p class="mute" data-plot="say"></p>`;
function sweepPaint(box, fresh = true) {
  const g = box?.querySelector('[data-plot=db]'); if (!g) return; if (fresh || !sweepNow) sweepNow = sweepData(); const r = sweepNow, d = r.d, xs = [1, 10, 100, 1e3, 1e4, 1e5, 1e6], xt = f => f >= 1e6 ? '1M' : f >= 1e3 ? f / 1e3 + 'k' : f;
  const hi = d ? Math.ceil((r.top.db + 3) / 10) * 10 : 20, lo = d ? Math.max(hi - 80, Math.floor((Math.min(...d.map(q => q.db)) - 1) / 10) * 10) : -40, near = sweepAt && d && d.reduce((a, b) => Math.abs(Math.log(b.f / sweepAt)) < Math.abs(Math.log(a.f / sweepAt)) ? b : a);
  const a = plotSVG({ x: [1, 1e6], log: 1, y: [Math.min(lo, hi - 20), hi], xs, ys: stepsOf(Math.min(lo, hi - 20), hi, 4), xt, yt: v => v, name: 'Gain (dB)', lines: d ? [{ p: d.map(q => [q.f, q.db]), c: CH1 }] : [], marks: d ? r.cut.map(f => [f, r.top.db - 3.01]).concat(near ? [[near.f, near.db]] : []) : [], at: near?.f, note: r.note }); g.innerHTML = a.svg;
  const ds = d ? d.map(q => q.deg) : [0], p0 = Math.floor((Math.min(...ds) - 5) / 90) * 90, p1 = Math.max(p0 + 90, Math.ceil((Math.max(...ds) + 5) / 90) * 90), k = plotSVG({ x: [1, 1e6], log: 1, y: [p0, p1], h: 120, xs, ys: range((p1 - p0) / 90 + 1).map(i => p0 + i * 90), xt, yt: v => v + '°', name: 'Phase', lines: d ? [{ p: d.map(q => [q.f, q.deg]), c: CH1 }] : [], at: near?.f }); box.querySelector('[data-plot=deg]').innerHTML = k.svg;
  const times = v => +(10 ** (v / 20)).toPrecision(3); box.querySelector('[data-plot=say]').textContent = !d ? '' : near ? `${siHz(near.f)}: ${near.db.toFixed(1)} dB, which is ×${times(near.db)}. Phase ${near.deg.toFixed(0)}°.` : `Highest gain ${r.top.db.toFixed(1)} dB (×${times(r.top.db)}). ${r.cut.length ? `It drops by 3 dB at ${r.cut.map(siHz).join(' and ')}.` : ''}`; box.plot = a;
}

/* ---------- I-V curve ---------- */
/* What to sweep: src and part are ids, step changes a second supply once per curve */
let curveSet = { src: null, id: null, lo: 0, hi: 12, step: null }, curveAt = null, curveNow = null;
const supplies = () => S.parts.filter(p => DEF[p.t].source || p.t === 'bat'), traced = () => S.parts.filter(p => !DEF[p.t].source && !['bat', 'bb'].includes(p.t) && !DEF[p.t].brain && DEF[p.t].cat !== 'Chips' && (DEF[p.t].reads || !DEF[p.t].mod)), nameOf = p => refs()[p.id] + ' ' + DEF[p.t].name;
function curveData() {
  const c = curveSet, a = supplies(), b = traced(); if (!a.length) return { note: 'Add a lab power supply' }; if (!b.length) return { note: 'Add a part to test' }; if (!part(c.src) || !a.includes(part(c.src))) c.src = (a.find(p => p.t === 'lab') || a[0]).id; if (!part(c.id) || !b.includes(part(c.id))) c.id = (b.find(p => DEF[p.t].cat === 'Transistors') || b[0]).id; if (c.step && !part(c.step.id)) c.step = null;
  const runs = (c.step ? c.step.v : [null]).map(v => { let d = null; try { d = curve(c.src, c.id, c.lo, c.hi, 161, undefined, v === null ? null : { [c.step.id]: v }) } catch { } return { v, d } }).filter(q => q.d && q.d.every(x => x.every(Number.isFinite))); return runs.length ? { runs } : { note: 'This part isn’t in the circuit yet' };
}
const curveBox = () => `<svg class="scope curve" viewBox="0 0 320 200" data-plot="iv" role="img" aria-label="Current against voltage"></svg><p class="mute" data-plot="say"></p>`;
const curvePick = () => { curveData(); const c = curveSet, o = (l, k) => l.map(p => `<option value="${p.id}" ${p.id === c[k] ? 'selected' : ''}>${esc(nameOf(p))}</option>`).join(''); return `<div class="calc"><label>Sweep<select data-cv="src">${o(supplies(), 'src')}</select></label><label>Part to plot<select data-cv="id">${o(traced(), 'id')}</select></label><label>From (V)<input type="number" step="any" data-cv="lo" value="${c.lo}"></label><label>To (V)<input type="number" step="any" data-cv="hi" value="${c.hi}"></label></div>` };
function curvePaint(box, fresh = true) {
  const g = box?.querySelector('[data-plot=iv]'); if (!g) return; if (fresh || !curveNow) curveNow = curveData(); const r = curveNow, all = r.runs ? r.runs.flatMap(q => q.d) : [], span = i => { const v = all.map(q => q[i]); let a = Math.min(0, ...v), b = Math.max(0, ...v); if (b - a < 1e-6) b = a + 1; const p = (b - a) * .06; return [a < 0 ? a - p : 0, b > 0 ? b + p : 0] }, x = all.length ? span(0) : [0, 5], y = all.length ? span(1) : [0, 10], many = r.runs?.length > 1;
  let near = null; if (curveAt !== null && r.runs) { const d = r.runs[r.runs.length - 1].d; near = d.reduce((a, b) => Math.abs(b[0] - curveAt) < Math.abs(a[0] - curveAt) ? b : a) } const q = part(curveSet.id), n = v => +v.toPrecision(3);
  const k = plotSVG({ x, y, h: 200, xs: stepsOf(x[0], x[1], 6), ys: stepsOf(y[0], y[1], 5), xt: v => v, yt: v => v, name: q ? `Current through ${refs()[q.id]} (mA) against the volts across it` : '', lines: (r.runs || []).map((q, i) => ({ p: q.d.map(p => [p[0], p[1]]), c: many && i < r.runs.length - 1 ? CH2 : CH1, name: many ? (curveSet.step.say || (v => v + ' V'))(q.v) : '' })), marks: near ? [near] : [], note: r.note }); g.innerHTML = k.svg; box.plot = k;
  box.querySelector('[data-plot=say]').textContent = near ? `${near[0].toFixed(2)} V and ${n(near[1])} mA, with the supply at ${near[2].toFixed(1)} V.` : r.runs ? 'Point at the plot to read a value.' : '';
}
/* Pointing at a plot reads its values */
for (const id of ['p-learn', 'p-measure']) {
  $(id).addEventListener('pointermove', e => { const s = e.target.closest('.sweep,.curve'); if (!s) return; const box = s.parentElement, r = s.getBoundingClientRect(), v = box.plot?.back((e.clientX - r.left) / r.width); if (v === undefined) return; if (s.classList.contains('sweep')) { sweepAt = v; sweepPaint(box, false) } else { curveAt = v; curvePaint(box, false) } });
  $(id).addEventListener('pointerleave', () => { }); $(id).addEventListener('pointerout', e => { const s = e.target.closest('.sweep,.curve'); if (!s || s.contains(e.relatedTarget)) return; sweepAt = curveAt = null; s.classList.contains('sweep') ? sweepPaint(s.parentElement, false) : curvePaint(s.parentElement, false) });
  $(id).addEventListener('change', e => { const k = e.target.dataset.cv; if (!k) return; curveSet[k] = k === 'lo' || k === 'hi' ? Math.max(-200, Math.min(200, +e.target.value || 0)) : e.target.value; if (curveSet.hi - curveSet.lo < .1) curveSet.hi = curveSet.lo + 1; curvePaint(e.target.closest('details') || $(id)) });
}
/* ---------- Spectrum ---------- */
let specTop = null, specWin = 10, specAt = null, specLast = 0;   // the frequencies shown (null is automatic), and how many ms of signal are used
const specBox = () => `<svg class="scope spec" viewBox="0 0 320 170" data-plot="hz" role="img" aria-label="Strength of each frequency"></svg><p class="mute" data-plot="say"></p>`;
function specPaint(box) {
  const g = box?.querySelector('[data-plot=hz]'); if (!g || !g.getClientRects().length) return; const now = performance.now(); if (now - specLast < 240 && g.firstChild) return; specLast = now;
  const fs = kind('gen').map(q => q.c.f), auto = Math.max(...fs, 0) * 3 || (kind('tr').length + kind('trct').length ? 600 : 5000), [lo, hi] = specTop || [0, auto], low = Math.min(...fs, Infinity), d = rawOf(specTop ? specWin : Math.max(5, Math.min(100, 1e4 / (Number.isFinite(low) ? low : 200)))), s = d ? spectrumOf(d, hi) : null, seen = s ? s.filter(q => q[0] >= lo) : [], top = Math.max(.01, ...seen.map(q => q[1])), e = [.01, .02, .03, .05, .1, .15, .2, .3, .5, 1, 1.5, 2, 3, 5, 10, 15, 20, 30, 50].find(v => v >= top * 1.08) || 100;
  /* The clear peaks: higher than their neighbors and at least 4% of the highest */
  const peaks = []; for (let i = 2; i < seen.length - 2; i++) if (seen[i][1] > top * .04 && seen[i][1] >= seen[i - 1][1] && seen[i][1] > seen[i + 1][1] && seen[i][1] > seen[i - 2][1] && seen[i][1] > seen[i + 2][1]) peaks.push(seen[i]); const near = specAt !== null && seen.length ? (peaks.length ? peaks : seen).reduce((a, b) => Math.abs(b[0] - specAt) < Math.abs(a[0] - specAt) ? b : a) : null;
  const k = plotSVG({ x: [lo, hi], y: [0, e], xs: stepsOf(lo, hi, 5), ys: stepsOf(0, e, 4), xt: v => v >= 1000 ? +(v / 1000).toPrecision(3) + 'k' : v, yt: v => v, name: 'Volts at each frequency (Hz)', lines: s ? [{ p: seen, c: CH1 }] : [], marks: near ? [near] : [], note: s ? '' : sim.on ? 'Collecting the signal' : 'Power is off' }); g.innerHTML = k.svg; box.plot = k;
  const say = f => f >= 1000 ? +(f / 1000).toFixed(2) + ' kHz' : Math.round(f) + ' Hz'; box.querySelector('[data-plot=say]').textContent = !s ? '' : near ? `${say(near[0])}: ${volts(near[1])}` : peaks.length ? 'Peaks at ' + peaks.sort((a, b) => b[1] - a[1]).slice(0, 5).sort((a, b) => a[0] - b[0]).map(q => say(q[0])).join(', ') + '.' : 'No clear peak in this range.';
}
for (const id of ['p-learn', 'p-measure']) { $(id).addEventListener('pointermove', e => { const s = e.target.closest('.spec'); if (!s) return; const r = s.getBoundingClientRect(); specAt = s.parentElement.plot?.back((e.clientX - r.left) / r.width) ?? null }); $(id).addEventListener('pointerout', e => { const s = e.target.closest('.spec'); if (s && !s.contains(e.relatedTarget)) specAt = null }) }
/* Called whenever the circuit changes or a panel is drawn again */
function plotsPaint() { for (const id of ['p-learn', 'p-measure']) if (!$(id).hidden) { for (const b of $(id).querySelectorAll('[data-box=sweep]')) sweepPaint(b); for (const b of $(id).querySelectorAll('[data-box=curve]')) curvePaint(b) } }
