/* WireItUp — the real Arduino compiler, for sketches that use any library.
   The compiled program comes from the helper, a small program on the learner's own computer (the helper folder), or from a .hex file
   that the Arduino IDE made. chip.js runs it. S.built has an entry for every board that runs one: { bin, size, ram, of, file },
   where bin is the program in base64, of tells which text it was made from, and file is the name of a .hex file */
'use strict';
const HELPER = 'http://127.0.0.1:8437', RELEASES = 'https://github.com/markwlsn/wire-it-up/releases/latest/download/wireitup-helper-', HELPKEY = 'wireitup-helper';
const helper = { get key() { return store.get(HELPKEY) || '' }, on: false, busy: false };
/* off: the program is kept, but the board uses the built-in simulator again */
const builtOf = (id = uno()?.id) => { const q = id && S.built?.[id]; return q && !q.off && mcuOf(part(id)).real ? q : null }, textSum = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return h >>> 0 };
const packBin = (b, n) => { let s = ''; for (let i = 0; i < n; i += 4096) s += String.fromCharCode(...b.subarray(i, Math.min(n, i + 4096))); return btoa(s) }, openBin = (q, m) => { const s = atob(q.bin), bytes = new Uint8Array(coreOf(m).flash).fill(255); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); return { bytes, size: s.length } };
/* Is there no program yet, or one that was made from other code? */
const isStale = id => { const q = builtOf(id); return !!q && (!q.bin || (!q.file && q.of !== textSum(codeOf(id)))) };
function setBuilt(id, q) { const all = { ...S.built }; if (q) all[id] = q; else delete all[id]; S.built = Object.keys(all).length ? all : undefined; errLine = 0; testCode(); compilerBar(); check(); showNotes(); learn(); save() }
/* What goes into a saved project. A share link leaves the programs out, because they are too long for it */
const builtSave = link => { const l = Object.entries(S.built || {}).filter(([id]) => part(id)); const keep = link ? l.filter(([, q]) => !q.off).map(([id]) => [id, {}]) : l; return keep.length ? Object.fromEntries(keep) : undefined };

/* ---------- The emulator, loaded when it is first needed ---------- */
let chipLoad = null; const loadChip = () => chipLoad ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/avr8js.js'; s.onload = ok; s.onerror = () => { chipLoad = null; no() }; document.head.append(s) });
const chipReady = () => typeof avr8js !== 'undefined', chipSeen = new Map();
/* Which pins a compiled sketch uses. Before there is a program, the built-in simulator reads the code, if it can. blind: nobody knows yet */
function chipInfo(id) {
  const q = builtOf(id), none = { outs: new Set(), used: new Set(), blind: true }; if (!q?.bin) { const g = inBoard(id, () => inspectSketch(codeOf(id) || BLANK)); return g.error ? none : g } if (!chipReady()) { loadChip().then(() => { testCode(); check(); showNotes(); learn() }, () => { }); return none }
  let r = chipSeen.get(q.bin); if (!r) { if (chipSeen.size > 8) chipSeen.clear(); r = inBoard(id, () => inspectChip(openBin(q, mcuOf(part(id))))); chipSeen.set(q.bin, r) } return r;
}
/* Takes the place of testCode() for a board that runs a compiled sketch */
function builtTest() {
  const id = uno().id, q = builtOf(id), say = (t, c = 'ok') => { $('cstat').className = c; $('cstat').textContent = t }; codeInfo = chipInfo(id); if (helper.busy) return; paintCode(); const pc = (n, of) => Math.max(1, Math.round(n / of * 100));
  if (!q.bin) say(helper.key ? 'Not compiled yet. Press Run code.' : 'Not compiled yet. Press Set up, or open a .hex file.', 'mute'); else if (q.file) say(`Runs ${q.file}. The code below isn’t used.`); else if (isStale(id)) say(helper.key ? 'Changed. Press Run code to compile and use it.' : 'Changed. The board still runs the program from before.', 'mute'); else say(`Compiled. It fills ${pc(q.size, mcuOf(part(id)).rom)}% of the ${boardName(id)}${q.ram ? ` and ${pc(q.ram, mcuOf(part(id)).ram)}% of its memory` : ''}.`);
}
/* Called by start(). Gives true when it has to wait for the emulator or the compiler, which then start again by themselves */
function waitForChip(dbg) {
  const l = boards().filter(p => builtOf(p.id)); if (!l.length) return false; if (helper.busy) return true; if (!chipReady()) { loadChip().then(() => start(dbg), () => toast('A part of WireItUp didn’t load. Check the internet connection and try again.')); return true }
  const p = l.find(p => isStale(p.id)); if (!p || (builtOf(p.id).bin && !helper.key)) return false; if (uno().id !== p.id) useBoard(p.id); setTab('code'); if (!helper.key) { helperWindow(); return true } build(p.id).then(ok => { if (ok) start(dbg) }); return true;
}

/* ---------- Talking to the helper ---------- */
async function askHelper(path, body) {
  let r; try { r = await fetch(HELPER + path, { method: body ? 'POST' : 'GET', headers: { 'X-Key': helper.key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), cache: 'no-store' }) } catch { helper.on = false; throw new Error('I can’t reach the helper. Open it on this computer, and allow this page to connect if your browser asks.') }
  helper.on = r.ok; if (r.status === 401) throw new Error('This page isn’t connected to your helper yet. Close the helper and open it again.'); if (!r.ok) throw new Error('The helper doesn’t accept this page.'); return r.json();
}
const rest1 = ms => new Promise(r => setTimeout(r, ms));
/* Waits until the helper has its compiler. The first time, it has to download it */
async function helperReady(say) { for (; ;) { const h = await askHelper('/hello'); helper.version = h.version; if (h.ready) return; if (/^Setting up didn/.test(h.doing || '')) throw new Error(h.doing); say(h.doing || 'The helper is getting ready…'); await rest1(1200) } }
async function build(id) {
  const code = codeOf(id), say = (t, c = 'mute') => { $('cstat').className = c; $('cstat').textContent = t }, off = on => { helper.busy = on; for (const k of ['run', 'rerun']) $(k).disabled = on }; if (helper.busy) return false; off(true); errLine = 0; paintCode(); say('Compiling…');
  try {
    await helperReady(say); if (/^(mega|mini)$/.test(mcuOf(part(id)).real) && helper.version === '1.0.0') throw new Error('Your helper is older than this board. Download the new one under Set up.'); say('Compiling…'); const r = await askHelper('/compile', { code, board: mcuOf(part(id)).real }); off(false); if (!part(id) || !builtOf(id)) return false;
    if (r.ok) { const h = readHex(r.hex, mcuOf(part(id))); setBuilt(id, { bin: packBin(h.bytes, h.size), size: r.flash || h.size, ram: r.ram || 0, of: textSum(code) }); return codeOf(id) === code }
    const p = r.problems?.[0]; if (p) { const n = r.problems.length - 1; showError({ line: Math.max(1, p.line), message: `${p.text}${n ? ` (and ${n} more)` : ''}` }) } else say(r.said || 'The compiler stopped without a reason.', 'bad'); if (r.missing) libraryWindow(r.missing); return false;
  } catch (e) { off(false); say(e.message, 'bad'); if (!helper.on) helperWindow(e.message); return false } finally { off(false); compilerBar() }
}
/* The helper opens this page with its key in the address */
function connectHelper(key) { if (!/^[0-9a-f]{32}$/.test(key)) return; store.set(HELPKEY, key); toast('The helper is connected. In a project, choose Real compiler above the code.', 8000) }

/* ---------- The bar above the code, and its windows ---------- */
function compilerBar() { const u = uno(), q = builtOf(); $('cc').hidden = !u; for (const b of $('cc').querySelectorAll('[data-cc=sim],[data-cc=real]')) b.setAttribute('aria-pressed', (b.dataset.cc === 'real') === !!q); $('ccno').textContent = u && !mcuOf(u).real ? `The ${BOARDS[u.t].short} runs with Built in. Real compiler works for the Uno, Nano, Pro Mini and Mega.` : ''; $('cc').querySelector('[data-cc=real]').disabled = !u || !mcuOf(u).real; $('ccmore').hidden = !q; $('ccmore').querySelector('[data-cc=libs]').hidden = !helper.key; $('debug').hidden = !!q || !!(sim.on && sim.sk?.dbg) }
const SYSTEMS = { windows: ['Windows', 'windows.exe'], mac: ['Mac with an Apple chip', 'mac-apple.zip'], macintel: ['Mac with an Intel chip', 'mac-intel.zip'], linux: ['Linux', 'linux.tar.gz'] }, mySystem = () => { const s = (navigator.userAgentData?.platform || navigator.platform || '') + navigator.userAgent; return /android|iphone|ipad/i.test(s) ? '' : /win/i.test(s) ? 'windows' : /mac/i.test(s) ? 'mac' : /linux|x11/i.test(s) ? 'linux' : '' };
/* Is there a release of the helper to download? Asked when the window opens, until the answer is yes */
let helperOut = false; const lookForHelper = async () => { if (helperOut) return; try { helperOut = (await fetch('https://api.github.com/repos/markwlsn/wire-it-up/releases/latest')).status !== 404 } catch { helperOut = true } if (!helperOut && $('gethelp')) $('gethelp').innerHTML = '<p>The download isn’t ready yet. Use the Arduino IDE for now, as below.</p>' };
function helperWindow(why = '') {
  const me = mySystem(), link = (k, go) => `<a class="btn${go ? ' go' : ''}" href="${RELEASES + SYSTEMS[k][1]}">${go ? 'Download for ' + SYSTEMS[k][0] : SYSTEMS[k][0]}</a>`, small = matchMedia('(pointer:coarse)').matches && !me; $('dlg').setAttribute('aria-label', 'Use any Arduino library');
  $('dlg').innerHTML = `<h2>Use any Arduino library</h2><p>The real Arduino compiler turns your sketch into a program, and WireItUp runs that program on a simulated copy of the chip on your board. So every library that works on a real one works here. This is for the Uno, the Nano, the Pro Mini and the Mega.</p>
  <h3>Compile here</h3>${small ? '<p>This needs a computer. On a phone or tablet, open a .hex file instead.</p>' : ''}<div id="gethelp"><ol><li>Download the WireItUp helper. It’s free, and runs on your own computer.</li><li>Open it and keep its window open. The first time, it also downloads the compiler from Arduino.</li><li>It opens WireItUp and connects by itself. If your browser asks to reach apps on this device, allow it.</li></ol>
  <div class="row">${me ? link(me, 1) : ''}${Object.keys(SYSTEMS).filter(k => k !== me).map(k => link(k)).join('')}</div></div><div class="row"><button data-cc="check">Check the connection</button><span id="ccsay" role="status" class="${why ? 'bad' : 'mute'}">${esc(why)}</span></div>
  <p class="mute">The helper isn’t signed, so Windows and macOS warn that they don’t know it. You can read <a href="https://github.com/markwlsn/wire-it-up/tree/main/helper" target="_blank" rel="noopener">its source code</a> first.</p>
  <h3>Or use the Arduino IDE</h3><p>There, choose Sketch, then Export Compiled Binary. Open the file that ends in .ino.hex here.</p><div class="row"><button data-cc="file">Open a .hex file</button><span class="gap"></span><button data-act="close">Close</button></div>`; lookForHelper(); if (!$('dlg').open) $('dlg').showModal();
}
function pickHex() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.hex'; i.onchange = async () => { const f = i.files[0]; if (!f) return; try { if (!uno()) return toast('Add a board first.'); const h = readHex(await f.text(), mcuOf(uno())), name = f.name.replace(/[^\w .()+-]/g, '').slice(0, 60) || 'program.hex'; $('dlg').close(); stop(); setBuilt(uno().id, { bin: packBin(h.bytes, h.size), size: h.size, ram: 0, of: 0, file: name }); setTab('code'); toast(`${name} is on the ${boardName(uno().id)}. Power on to run it.`) } catch (e) { toast(e.message, 7000) } }; i.click();
}
/* Finds, adds and removes libraries. want: a missing header, or nothing to see what is installed */
let libs1 = [], libJob = 0;
async function libraryWindow(want = '') {
  $('dlg').setAttribute('aria-label', 'Libraries'); $('dlg').innerHTML = `<h2>Libraries</h2><p class="mute">${want ? `The sketch needs ${esc(want)}, and no library on this computer has it.` : 'These are shared with the Arduino IDE on this computer.'}</p><form id="libform" class="row"><input id="libq" type="search" aria-label="Find a library" placeholder="Find a library" autocomplete="off" value="${esc(want)}"><button>Search</button></form><p id="libsay" role="status"></p><ul id="liblist"></ul><div class="row"><span class="gap"></span><button data-act="close">Close</button></div>`;
  if (!$('dlg').open) $('dlg').showModal(); $('libform').onsubmit = e => { e.preventDefault(); findLibs($('libq').value.trim()) }; findLibs(want);
}
async function findLibs(q) {
  const me = ++libJob, say = (t, bad) => { if (me === libJob && $('libsay')) { $('libsay').textContent = t; $('libsay').className = bad ? 'bad' : 'mute' } }; say(q ? 'Searching…' : 'Looking…'); $('liblist').innerHTML = '';
  try {
    await helperReady(say); const a = await askHelper('/libraries'), b = q ? await askHelper('/search?q=' + encodeURIComponent(q)) : a; if (me !== libJob || !$('liblist')) return; libs1 = a.list.map(l => l.name); if (b.error) return say(b.error, 1); say(!b.list.length ? q ? 'Nothing found. Try a shorter word.' : 'No libraries yet. Search for one above.' : '');
    $('liblist').innerHTML = b.list.map(l => { const have = libs1.includes(l.name); return `<li><div><b>${esc(l.name)}</b> <span class="mute">${esc(l.version || '')}</span><p>${esc(l.sentence || '')}</p></div><button data-lib="${esc(l.name)}" data-how="${have ? 'remove' : 'install'}">${have ? 'Remove' : 'Install'}</button></li>` }).join('');
  } catch (e) { say(e.message, 1) }
}
$('dlg').addEventListener('click', async e => {
  const b = e.target.closest('[data-lib],[data-cc]'); if (!b) return; if (b.dataset.cc === 'file') return pickHex();
  if (b.dataset.cc === 'check') { const s = $('ccsay'); s.className = 'mute'; s.textContent = 'Looking…'; try { if (!helper.key) throw new Error('Not connected yet. Open the helper, and it connects by itself.'); await helperReady(t => { s.textContent = t }); s.className = 'ok'; s.textContent = 'Connected and ready.' } catch (x) { s.className = 'bad'; s.textContent = x.message } compilerBar(); return }
  const add = b.dataset.how === 'install', all = $('liblist').querySelectorAll('button'); all.forEach(q => { q.disabled = true }); b.textContent = add ? 'Installing…' : 'Removing…';
  try { const r = await askHelper('/' + b.dataset.how, { name: b.dataset.lib }); if (!r.ok) throw new Error(r.error); b.dataset.how = add ? 'remove' : 'install'; b.textContent = add ? 'Remove' : 'Install'; if ($('libsay')) { $('libsay').className = 'ok'; $('libsay').textContent = add ? `${b.dataset.lib} is installed. Close this and press Run code.` : `${b.dataset.lib} is gone.` } } catch (x) { b.textContent = add ? 'Install' : 'Remove'; if ($('libsay')) { $('libsay').className = 'bad'; $('libsay').textContent = x.message } } all.forEach(q => { q.disabled = false });
});
$('cc').addEventListener('click', e => {
  const k = e.target.closest('[data-cc]')?.dataset.cc, id = uno()?.id; if (!k || !id || helper.busy) return; if (k === 'file') return pickHex(); if (k === 'libs') return libraryWindow(); if (k === 'setup') return helperWindow(); if ((k === 'real') === !!builtOf()) return;
  if (sim.on) stop(); setBuilt(id, k === 'real' ? { ...S.built?.[id], off: undefined } : builtOf().bin ? { ...builtOf(), off: 1 } : null); if (k === 'real' && !helper.key) helperWindow();
});
