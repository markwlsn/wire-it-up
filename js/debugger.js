/* WireItUp — the code debugger: stop at a line, go line by line, and watch the variables.
   The stopping itself happens in js/arduino.js. While the code waits, the whole circuit waits with it. */
'use strict';
const stops = new Set(); let nowLine = 0, varsWere = new Map(), linesWere = 1;
const debugOf = () => stops.size ? { stops } : undefined;
/* Click a line number, or press F9, to make the code stop there */
function toggleStop(n) { if (!(n > 0) || n > src.value.split('\n').length) return; stops.has(n) ? stops.delete(n) : stops.add(n); paintCode(); if (builtOf()) toast('Stops only work with Built in, not with the real compiler.'); else if (sim.on && !sim.sk?.dbg) toast('Press Debug or Run code to use the stop.') }
/* Stops stay with their lines while the code is edited */
function shiftStops() { const n = src.value.split('\n').length, d = n - linesWere; linesWere = n; if (!d || !stops.size) return; const at = src.value.slice(0, src.selectionStart).split('\n').length, from = d > 0 ? at - d : at, l = [...stops]; stops.clear(); for (const s of l) if (s <= from) stops.add(s); else if (s + d > from || d > 0) stops.add(s + d) }
const clearStops = () => { stops.clear(); linesWere = src.value.split('\n').length; nowLine = 0 };
/* Called when the code stops at a line, goes on, or is switched off */
function debugPaint(fresh) {
  const sk = sim.on && sim.sk?.dbg ? sim.sk : null, at = sk?.paused ? sk.at : null; $('dbg').hidden = !sk; $('debug').hidden = !!sk || !!builtOf(); const line = at && sim.src === S.code ? at.line : 0;
  if (line !== nowLine) { nowLine = line; paintCode(); if (line) { const h = parseFloat(getComputedStyle(src).lineHeight), y = (line - 1) * h; if (y < src.scrollTop || y > src.scrollTop + src.clientHeight - 3 * h) src.scrollTop = Math.max(0, y - src.clientHeight / 2) } }
  if (!sk) { varsWere.clear(); return } for (const k of ['in', 'over', 'out']) $('dbg').querySelector(`[data-dbg=${k}]`).disabled = !at; const go = $('dbg').querySelector('[data-dbg=go]'); go.textContent = at ? 'Continue' : 'Pause'; go.classList.toggle('go', !!at);
  if (at) { $('cstat').className = 'ok'; $('cstat').textContent = `Stopped before line ${at.line}. The circuit waits too.` } else if (fresh) { $('cstat').className = 'mute'; $('cstat').textContent = sk.mode === 'go' ? 'Running.' : 'Stopping at the next line…' }
  if (!at) { $('vars').classList.add('old'); return } $('vars').classList.remove('old'); const l = sk.values(), html = l.length ? l.map(v => { const k = v.global + v.name, new1 = varsWere.has(k) && varsWere.get(k) !== v.value; return `<tr class="${new1 ? 'new' : ''}"><th scope="row">${esc(v.name)}</th><td title="${esc(v.type)}">${esc(v.value)}</td><td>${v.global ? 'whole sketch' : 'this function'}</td></tr>` }).join('') : '<tr><td>No variables here yet.</td></tr>';
  varsWere = new Map(l.map(v => [v.global + v.name, v.value])); $('vars').innerHTML = `<table><thead><tr><th scope="col">Variable</th><th scope="col">Value</th><th scope="col">Used in</th></tr></thead><tbody>${html}</tbody></table>`;
}
function debugDo(how) { const sk = sim.sk; if (!sk?.dbg) return; if (how === 'go' && !sk.paused) { sk.mode = 'in'; return debugPaint(true) } if (!sk.paused) return; sk.resume(how); sim.last = performance.now(); debugPaint(true) }
$('debug').onclick = () => { if (!uno()) return toast('Add an Uno board to run code.'); start({ stops, step: true }); if (sim.on) setTab('code') };
$('dbg').addEventListener('click', e => { const k = e.target.closest('[data-dbg]')?.dataset.dbg; if (k) debugDo(k) });
$('which1').addEventListener('click', e => { const b = e.target.closest('[data-board]'); if (b) useBoard(b.dataset.board) });
$('nums').addEventListener('click', e => { const h = parseFloat(getComputedStyle($('nums')).lineHeight), r = $('nums').getBoundingClientRect(); toggleStop(Math.floor((e.clientY - r.top + $('nums').scrollTop - 8) / h) + 1) });
addEventListener('keydown', e => {
  if (where !== 'edit' || $('dlg').open) return; if (e.key === 'F9' && document.activeElement === src) { e.preventDefault(); toggleStop(src.value.slice(0, src.selectionStart).split('\n').length) } else if (e.key === 'F10' && sim.sk?.paused) { e.preventDefault(); debugDo(e.shiftKey ? 'in' : 'over') } else if (e.key === 'F8' && sim.sk?.dbg) { e.preventDefault(); debugDo('go') }
});
