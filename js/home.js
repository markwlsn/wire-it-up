/* WireItUp — the workspace: the start page, your projects, your progress, and backing everything up.
   Everything is kept in this browser. A project is one entry in the list (name, dates, picture) plus its circuit text.
   The address says where you are: #/home, #/projects, #/learn, #/experiments, #/challenges, #/tools,
   #/p/ID for a project, #/lab/ID, #/do/ID and #/fix/ID for a lesson, #/edit for a circuit that isn't saved yet. */
'use strict';
let cur = null, wipe = false, where = '', full1 = 0; // cur: the open project's id. wipe: the next circuit starts a new Undo history
const LIST = 'wireitup-projects', textKey = id => 'wireitup-p-' + id;
const mine = () => { try { return JSON.parse(store.get(LIST)) || [] } catch { return [] } }, setMine = l => store.set(LIST, JSON.stringify(l)), mineOf = id => mine().find(p => p.id === id);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fullUp = () => { if (Date.now() - full1 > 30000) { full1 = Date.now(); toast('This browser has no room left, so your changes aren’t being saved. Back up your projects, then delete a few.', 9000) } };

/* ---------- Pictures of circuits ---------- */
/* Around every part and every wire */
const whole = () => { const [x0, y0, x1, y1] = bounds(), q = S.wires.flatMap(w => corners(w.cells || [])).map(c => [c[0] / 2, c[1] / 2]); return [Math.min(x0, ...q.map(c => c[0])), Math.min(y0, ...q.map(c => c[1])), Math.max(x1, ...q.map(c => c[0])), Math.max(y1, ...q.map(c => c[1]))] };
const livePic = () => ({ b: whole().map(v => Math.round(v * 10) / 10), w: S.wires.map(w => [w.col, roundPath(wirePts(w))]) });
/* Draw a circuit that isn't the open one, without disturbing it */
function picOf(o) {
  const keep = [S, pinMap, nets]; try { S = clean(typeof o === 'string' ? o : structuredClone(o)); indexPins(); reroute(S.wires); nets = connect(new Set()); const col = wireColors(); for (const w of S.wires) w.col = col(w); return { parts: S.parts, pic: livePic() } } finally { [S, pinMap, nets] = keep }
}
function thumb(parts, pic) {
  if (!parts.length) return ''; const [x0, y0, x1, y1] = pic.b, m = 1, draw = p => `<g transform="${poseOf(p)}">${DEF[p.t].draw(p, {}).replace(/<text[\s\S]*?<\/text>/g, '')}</g>`;
  return `<svg viewBox="${(x0 - m) * P} ${(y0 - m) * P} ${(x1 - x0 + 2 * m) * P} ${(y1 - y0 + 2 * m) * P}" aria-hidden="true">${parts.filter(p => DEF[p.t].big).map(draw).join('')}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${pic.w.map(([c, d]) => `<path d="${d}" stroke="${mix(c || '#888888', '#000', .35)}" stroke-width="6.5"/><path d="${d}" stroke="${c}" stroke-width="4.5"/>`).join('')}</g>${parts.filter(p => !DEF[p.t].big).map(draw).join('')}</svg>`;
}
/* Look at the parts, not at the whole breadboard */
function closeUp(q) {
  const l = q.parts.filter(p => p.t !== 'bb').map(boxOf); if (!l.length) return; let [x0, y0, x1, y1] = [Math.min(...l.map(b => b[0])) - 1, Math.min(...l.map(b => b[1])) - 1, Math.max(...l.map(b => b[2])) + 1, Math.max(...l.map(b => b[3])) + 1]; const w = Math.max(x1 - x0, (y1 - y0) * 1.6), h = w / 1.6, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; q.pic.b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; q.pic.cover = 1;
}
const LESSON = { do: id => { const p = PROJECTS.find(p => p.id === id); return p && buildProject(p) }, lab: id => { const l = LABS.find(l => l.id === id); return l && buildLab(l) }, fix: id => { const f = FAULTS.find(f => f.id === id); return f && buildFault(f) } };
/* Pictures are drawn when their card scrolls into view, one at a time, so long lists open at once */
const drawn = new Map(); let waiting = [], painting = 0;
const eyes = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { eyes.unobserve(e.target); waiting.push(e.target) } if (!painting && waiting.length) painting = setTimeout(paintNext) }, { rootMargin: '200px' });
function paintNext() {
  painting = 0; const e = waiting.shift(); if (!e) return; if (e.isConnected) { const [k, id, at] = e.dataset.pic.split(':'), key = e.dataset.pic; let h = drawn.get(key);
    if (h === undefined) { try { if (k === 'p') { const o = JSON.parse(store.get(textKey(id))), m = mineOf(id); const q = m?.pic ? { parts: clean(o).parts, pic: m.pic } : picOf(o); h = thumb(q.parts, q.pic) } else { const q = picOf(LESSON[k](id)); if (k === 'lab') closeUp(q); h = thumb(q.parts, q.pic) } } catch { h = '' } drawn.set(key, h) }
    e.innerHTML = h || '<span>Empty</span>' }
  if (waiting.length) painting = setTimeout(paintNext);
}

/* ---------- Projects ---------- */
/* Called every time the circuit or the sketch is saved */
function keepMine(text) {
  if (!cur) return; const l = mine(), m = l.find(p => p.id === cur); if (!m) { cur = null; return } const same = store.get(textKey(cur)) === text, learnt = proj ? { ...proj, seen: null, hint: undefined } : null;
  if (same && JSON.stringify(m.learn || null) === JSON.stringify(learnt)) return; if (!same) { m.at = Date.now(); m.pic = livePic() } m.learn = learnt; if (!store.set(textKey(cur), text) || !setMine(l)) fullUp();
}
function addMine(name, o, more = {}) {
  const id = newId(), t = Date.now(), text = typeof o === 'string' ? o : JSON.stringify(o); let pic = null; try { pic = picOf(text).pic } catch { }
  if (!store.set(textKey(id), text)) { fullUp(); return null } if (!setMine([...mine(), { id, name: freeName(name), made: t, at: t, pic, ...more }])) { store.drop(textKey(id)); fullUp(); return null } return id;
}
const freeName = n => { n = (n || '').trim().slice(0, 80) || 'My circuit'; const used = new Set(mine().map(p => p.name)); if (!used.has(n)) return n; const base = n.replace(/ \d+$/, ''); let i = 2; while (used.has(`${base} ${i}`)) i++; return `${base} ${i}` };
/* Open a saved project. The one that was open is already saved */
function openMine(id) {
  const m = mineOf(id), t = m && store.get(textKey(id)); if (!t) { toast('That project isn’t in this browser.'); return false } stop(); ghost = null; wipe = true; trig = 0; split = false; specTop = null; proj = m.learn?.kind ? { ...m.learn } : null; if (proj && !project()) proj = null; const o = JSON.parse(t); cur = null; swapIn({ notes: '', ...o }, o.code ?? BLANK); cur = id; store.set('wireitup-cur', id); nameBar(); learn(); return true;
}
/* A lesson, a link or a file never overwrites the project that is open */
function leaveMine() { if (!cur) return; cur = null; wipe = true; store.set('wireitup-cur', '') }
const lessonOf = l => l?.kind ? { project: PROJECTS, lab: LABS, fault: FAULTS }[l.kind]?.find(x => x.id === l.id)?.title : null;
/* The circuit that isn't a project yet: what you did last, or an experiment you opened */
const loose = () => { const t = store.get('wireitup'); if (!t) return null; let l = null; try { l = JSON.parse(store.get('wireitup-learn')) } catch { } return { t, l } };
function openLoose() { const q = loose(); if (!q) return false; leaveMine(); stop(); proj = lessonOf(q.l) ? { ...q.l, seen: null } : null; ghost = null; trig = 0; split = false; specTop = null; try { const o = JSON.parse(q.t); swapIn({ notes: '', ...o }, o.code ?? BLANK) } catch { return false } learn(); return true }
/* Turn the circuit on the workbench into a project */
function keepThis() {
  const id = addMine(lessonOf(proj) || 'My circuit', full(), { pic: livePic(), learn: proj ? { ...proj, seen: null } : null }); if (!id) return; cur = id; store.set('wireitup-cur', id); store.drop('wireitup'); store.drop('wireitup-learn'); nav('#/p/' + id, true); nameBar(); const n = $('pname'); n.focus(); n.select(); toast('Saved to your projects. It saves by itself from now on.');
}
function nameBar() {
  const m = cur && mineOf(cur), n = $('pname'); n.value = m ? m.name : lessonOf(proj) || 'Not saved yet'; n.readOnly = !m; n.title = m ? 'Rename this project' : ''; $('keep').hidden = !!m; document.title = where === 'edit' ? `${n.value} – WireItUp` : 'WireItUp';
}
const rename = (id, name) => { const l = mine(), m = l.find(p => p.id === id); name = name.trim().slice(0, 80); if (!m || !name || name === m.name) return m?.name; m.name = l.some(p => p !== m && p.name === name) ? freeName(name) : name; setMine(l); return m.name };

/* ---------- Getting around ---------- */
const nav = (h, quiet) => { if (location.hash === h) return quiet ? 0 : visit(); try { history[quiet === 2 ? 'replaceState' : 'pushState'](null, '', h) } catch { } if (!quiet) visit() };
const PAGES = [['home', 'Home', 'M3 9.5L10 3l7 6.5M5 8v8.5h10V8'], ['projects', 'My projects', 'M2.5 5.5h5l1.5 2h8.5v9h-15z'], ['learn', 'Learn', 'M2 7.5L10 4l8 3.5L10 11zM5 9v4.5c3 2 7 2 10 0V9'], ['experiments', 'Experiments', 'M8 3h4M8.7 3v5L4 16.5h12L11.3 8V3M6 13h8'], ['challenges', 'Challenges', 'M10 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14 13l3.5 4M10 6v3.4M10 11.2v.2'], ['tools', 'Tools', 'M5 2.5h10v15H5zM7.5 5.5h5v2.5h-5zM7.7 11h.1M10 11h.1M12.3 11h.1M7.7 14h.1M10 14h.1M12.3 14h.1']];
function visit() {
  const [, a = '', b = ''] = decodeURIComponent(location.hash).match(/^#\/(\w*)\/?(.*)$/) || []; $('dlg').open && $('dlg').close();
  if (a === 'helper') { connectHelper(b); return nav('#/home', 2), visit() }
  if (a === 'p') { toEditor(); if (cur !== b && !openMine(b)) return nav('#/projects', 2), visit(); nameBar(); return }
  if (LESSON[a]) { const k = { do: 'project', lab: 'lab', fix: 'fault' }[a]; if (!LESSON[a](b)) return nav('#/home', 2), visit(); toEditor(); if (cur || proj?.kind !== k || proj.id !== b) ({ do: openProject, lab: openLab, fix: openFault })[a](b); nameBar(); return }
  if (a === 'edit') { toEditor(); if (cur && !openLoose()) return nav('#/p/' + cur, 2), nameBar(); nameBar(); save(); return }
  toSpace(PAGES.some(p => p[0] === a) ? a : 'home', b);
}
function toEditor() {
  if (where === 'edit') return; where = 'edit'; $('ws').hidden = true; document.body.classList.remove('at-ws'); $('stage').append($('toast')); $('side').append($('p-tools')); $('p-tools').hidden = tab !== 'tools'; if (page === 'build') fit(true); else go(page);
}
function toSpace(p, more) {
  if (where === 'edit') { stop(); if (page === 'd3') View3D.hide(); save(); if (cur && !mineOf(cur)) cur = null } where = p; document.body.classList.add('at-ws'); $('ws').hidden = false; $('ws').append($('toast')); $('side').append($('p-tools')); document.title = `${PAGES.find(q => q[0] === p)[1]} – WireItUp`;
  $('wsnav').innerHTML = `<a class="logo" href="#/home">${$('mark').outerHTML.replace(' id="mark"', '')}WireItUp</a>` + PAGES.map(([k, n, d]) => `<a href="#/${k}" ${k === p ? 'aria-current="page"' : ''}>${ICON(d)}<span>${n}</span></a>`).join(''); SPACE[p](more); $('wsmain').scrollTop = 0;
}

/* ---------- The pages ---------- */
const ago = t => { const s = (Date.now() - t) / 1000, d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5 + .5); return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' minutes ago' : d === 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) };
const mineCard = m => `<article class="tile"><a href="#/p/${m.id}" class="shot" data-pic="p:${m.id}:${m.at}" tabindex="-1" aria-hidden="true"></a><div class="cap"><a href="#/p/${m.id}"><b>${esc(m.name)}</b><span>${ago(m.at)[0].toUpperCase() + ago(m.at).slice(1)}</span></a><details class="more"><summary aria-label="More for ${esc(m.name)}">${ICON('M4 10h.1M10 10h.1M16 10h.1')}</summary><div><button data-ws="ren" data-id="${m.id}">Rename</button><button data-ws="dup" data-id="${m.id}">Duplicate</button><button data-ws="out" data-id="${m.id}">Save as a file</button><button data-ws="del" data-id="${m.id}" class="bad">Delete</button></div></details></div></article>`;
const lessonCard = (x, k, d) => `<article class="tile"><a href="#/${k}/${x.id}"><div class="shot" data-pic="${k}:${x.id}"></div><div class="cap"><div><b>${x.title}</b><span>${x.about || x.story}</span></div>${d.has(x.id) ? '<i>Done</i>' : ''}</div></a></article>`;
const NEWBTN = '<button class="go" data-ws="new">New project</button>', FILEBTN = '<button data-ws="pick">Open a file</button><input type="file" id="wspick" accept=".json,.wireitup" hidden>', BACKBTN = '<button data-ws="back">Back up all</button>';
const backNote = () => { const t = +store.get('wireitup-backup'); return `Your projects are saved in this browser only. ${t ? `You last backed them up ${ago(t)}.` : 'Back them up to keep a copy or move to another computer.'}` };
const byNew = () => mine().sort((a, b) => b.at - a.at);
/* [name, done, total, address] for each kind of lesson */
const progress = () => { const d = doneSet(), n = l => l.filter(x => d.has(x.id)).length; return [['Guided projects', n(PROJECTS), PROJECTS.length, '#/learn'], ...SUBJECTS.map(([k, name]) => { const l = LABS.filter(q => q.s === k); return [name, n(l), l.length, '#/experiments/' + k] }), ['Challenges', n(FAULTS), FAULTS.length, '#/challenges']] };
const nextUp = () => { const d = doneSet(); return PROJECTS.find(p => !d.has(p.id)) };
const SPACE = {
  home() {
    const l = byNew(), live = loose(), n = nextUp();
    fill(`<div class="top"><h2>Your projects</h2>${NEWBTN}${FILEBTN}${l.length ? BACKBTN : ''}</div>
    ${live ? `<a class="strip" href="#/edit"><b>${esc(lessonOf(live.l) || 'Unsaved circuit')}</b><span>${live.l?.kind === 'project' && lessonOf(live.l) ? `Step ${live.l.step + 1} of ${PROJECTS.find(p => p.id === live.l.id).steps.length}. ` : ''}Not in your projects yet</span><em>Carry on</em></a>` : ''}
    ${l.length ? `<div class="tiles">${l.slice(0, 8).map(mineCard).join('')}</div>${l.length > 8 ? `<p><a href="#/projects">All ${l.length} projects</a></p>` : ''}<p class="mute">${backNote()}</p>` : `<div class="first"><div class="shot" data-pic="do:blink"></div><div><h3>Start with your first circuit</h3><p>Light an LED with an Arduino Uno. It takes a few minutes, checks your wiring as you go, and needs no hardware.</p><p><a class="btn go" href="#/do/blink">Start Blink an LED</a></p><p class="mute">Know what you want to build? Make a new project and start from an empty breadboard.</p></div></div>`}
    <div class="two"><section><h2>Your progress</h2>${progress().map(([name, a, b, h]) => `<a class="bar" href="${h}"><span>${name}</span><span class="track"><i style="width:${100 * a / b}%"></i></span><span>${a} of ${b}</span></a>`).join('')}</section>
    ${n && (l.length || live) ? `<section><h2>Next to learn</h2>${lessonCard(n, 'do', new Set())}</section>` : ''}</div>`);
  },
  projects(q = '') {
    const l = byNew(); fill(`<div class="top"><h2>My projects</h2>${l.length > 6 ? '<input type="search" id="wsfind" placeholder="Find a project" aria-label="Find a project" autocomplete="off">' : ''}${NEWBTN}${FILEBTN}${l.length ? BACKBTN : ''}</div>${l.length ? `<div class="tiles">${l.map(mineCard).join('')}</div>` : '<p>Nothing here yet. Make a new project, or open an experiment and press Save to my projects.</p>'}<p class="mute">${backNote()} Opening a backup file adds its projects to this list.</p>`);
  },
  learn() {
    const d = doneSet(); fill(`<div class="top"><h2>Learn by building</h2></div><p class="mute">Each project goes one step at a time and checks your wiring as you go.</p><div class="tiles">${PROJECTS.map(x => lessonCard(x, 'do', d)).join('')}</div><h2>What can I build?</h2><p class="mute">Tick the parts you own.</p>${ownBox()}`);
  },
  experiments(k) {
    if (!SUBJECTS.some(s => s[0] === k)) k = store.get('wireitup-subject') || SUBJECTS[0][0]; store.set('wireitup-subject', k); const d = doneSet(), [, , say] = SUBJECTS.find(s => s[0] === k), l = LABS.filter(q => q.s === k);
    fill(`<div class="top"><h2>Experiments</h2><input type="search" id="wsfind" placeholder="Find an experiment" aria-label="Find an experiment" autocomplete="off"></div><p class="mute">Each one opens wired and running. Change anything and compare what you measure with the theory.</p>
    <nav class="chips" aria-label="Subjects">${SUBJECTS.map(([s, n]) => `<a href="#/experiments/${s}" ${s === k ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</nav><p class="mute" id="wssay">${say}. ${l.filter(x => d.has(x.id)).length} of ${l.length} done.</p><div class="tiles" id="wslist">${l.map(x => lessonCard(x, 'lab', d)).join('')}</div>`);
  },
  challenges() { const d = doneSet(); fill(`<div class="top"><h2>Find the fault</h2></div><p class="mute">These circuits are broken. Fix them with your eyes and the meter.</p><div class="tiles">${FAULTS.map(x => lessonCard(x, 'fix', d)).join('')}</div>`) },
  tools() { fill('<div id="wstools"></div>'); $('wstools').append($('p-tools')); $('p-tools').hidden = false }
};
function fill(html) { const m = $('wsmain'); if (m.contains($('p-tools'))) $('side').append($('p-tools')); m.innerHTML = html; look(m) }
const look = m => { for (const e of m.querySelectorAll('[data-pic]')) eyes.observe(e) };

/* ---------- Backing up ---------- */
const fileName = n => (n.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'circuit') + '.json';
function backUp() {
  const l = mine(); if (!l.length) return toast('There are no projects to back up yet.'); saveFile(`WireItUp backup ${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ wireitup: 1, projects: l.map(({ id, name, made, at, learn }) => ({ id, name, made, at, learn, circuit: JSON.parse(store.get(textKey(id)) || 'null') })).filter(p => p.circuit), done: [...doneSet()], own: myParts() }), 'application/json'); store.set('wireitup-backup', Date.now()); if (where !== 'edit') visit();
}
/* Do two saved circuits hold the same thing? */
const sameText = (a, b) => { try { return a === b || JSON.stringify(tameFile(JSON.parse(a))) === JSON.stringify(tameFile(JSON.parse(b))) } catch { return false } };
/* Add a circuit file, or every project in a backup. Nothing that is already here is replaced */
function takeIn(text, name) {
  let o; try { o = JSON.parse(text) } catch { } if (o?.wireitup && Array.isArray(o.projects)) {
    let n = 0, had = 0; for (const p of o.projects) { if (!Array.isArray(p?.circuit?.parts)) continue; let t; try { t = JSON.stringify(tameFile(p.circuit)) } catch { continue } if (mine().some(m => sameText(store.get(textKey(m.id)), t) && m.name === p.name)) { had++; continue } const id = addMine(String(p.name), t, { made: +p.made || Date.now(), at: +p.at || Date.now(), learn: p.learn?.kind ? p.learn : null }); if (!id) break; n++ }
    if (Array.isArray(o.own)) for (const r of o.own.slice(0, 200)) try { makeOwn(r); keepPart(r) } catch { }
    if (Array.isArray(o.done)) for (const id of o.done) if (LESSON.do(id) || LESSON.lab(id) || LESSON.fix(id)) setDone(id); nav('#/projects', location.hash === '#/projects' ? 0 : 1); visit(); toast(`${n} project${n === 1 ? '' : 's'} added.${had ? ` ${had} ${had === 1 ? 'was' : 'were'} already here.` : ''}`, 6000); return true
  }
  if (!Array.isArray(o?.parts)) { toast('That isn’t a WireItUp file.'); return false } let id = null; try { id = addMine(plainText(name || o.name, 80) || 'My circuit', JSON.stringify(tameFile(o))) } catch { toast('That isn’t a WireItUp file.'); return false } if (id) { nav('#/p/' + id); toast(`Opened “${mineOf(id).name}”.`) } return !!id;
}
/* Circuits saved before there was a workspace */
function moveOld() { let o; try { o = JSON.parse(store.get('wireitup-files')) } catch { } if (!o || store.get('wireitup-moved')) return; for (const n in o) try { addMine(n, o[n]) } catch { } store.set('wireitup-moved', '1') }

/* ---------- New project ---------- */
let startKind = 'uno'; const STARTS = [['uno', 'Arduino and breadboard', () => boardBase(startKind)], ['bat', 'Battery and breadboard', () => LESSON_BASE('bat9')], ['bb', 'Breadboard only', () => LESSON_BASE('bat9').filter(p => p.t === 'bb')], ['none', 'Empty mat', () => []]], LESSON_BASE = b => BASES[b].map(q => Object.assign(newPart(q.t, q.x, q.y, q.id), q.v ? { v: q.v } : {}));
let startWith = 'uno';
function newDialog() {
  const d = $('dlg'); d.setAttribute('aria-label', 'New project'); d.innerHTML = `<h2>New project</h2><form id="newf"><label>Name<input id="newname" value="${esc(freeName('My circuit'))}" maxlength="80" autocomplete="off"></label><fieldset class="starts"><legend>Start with</legend>${STARTS.map(([k, n, f]) => `<label><input type="radio" name="start" value="${k}" ${k === startWith ? 'checked' : ''}><span class="shot">${thumb(f(), { b: k === 'uno' ? boundsOf(f()) : [2, 5, 61, 27], w: [] }) || '<span>Nothing</span>'}</span>${n}</label>`).join('')}</fieldset><label id="startkind">Which Arduino?${kindList(startKind, 'newkind')}</label><p class="mute">To start from a finished circuit, open any <a href="#/experiments">experiment</a> and press Save to my projects.</p><div class="row"><span class="gap"></span><button type="button" data-act="close">Cancel</button><button class="go">Create project</button></div></form>`;
  if (!d.open) d.showModal(); $('newname').select();
}
$('dlg').addEventListener('submit', e => { if (e.target.id !== 'newf') return; e.preventDefault(); startWith = e.target.start.value; startKind = $('newkind').value; const id = addMine($('newname').value, { parts: STARTS.find(s => s[0] === startWith)[2](), wires: [], n: 60, sig: 0, code: BLANK }); $('dlg').close(); if (id) nav('#/p/' + id) });

$('dlg').addEventListener('change', e => { if (e.target.id !== 'newkind') return; startKind = e.target.value; const r = $('newf').querySelector('[value=uno]'); r.checked = true; r.nextElementSibling.innerHTML = thumb(boardBase(startKind), { b: boundsOf(boardBase(startKind)), w: [] }) });

/* ---------- Clicks ---------- */
$('ws').addEventListener('click', e => {
  const open1 = $('wsmain').querySelector('.more[open]'); if (open1 && !open1.contains(e.target)) open1.open = false; const b = e.target.closest('[data-ws]'); if (!b) return; const id = b.dataset.id, m = id && mineOf(id);
  switch (b.dataset.ws) {
    case 'new': return newDialog(); case 'pick': return $('wspick').click(); case 'back': return backUp();
    case 'out': return saveFile(fileName(m.name), JSON.stringify({ name: m.name, ...JSON.parse(store.get(textKey(id))) }), 'application/json');
    case 'dup': addMine(m.name + ' copy', store.get(textKey(id)), { learn: m.learn, pic: m.pic }); return visit();
    case 'del': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete?'; return } { const i = mine().findIndex(p => p.id === id); setMine(mine().filter(p => p.id !== id)); store.drop(textKey(id)); if (cur === id) { cur = null; store.set('wireitup-cur', '') } visit(); toast(`Deleted “${m.name}”.`) } return;
    case 'ren': { const t = b.closest('.tile').querySelector('b'), i = document.createElement('input'); i.value = m.name; i.maxLength = 80; i.setAttribute('aria-label', 'Project name'); b.closest('details').open = false; t.closest('a').replaceWith(i); i.focus(); i.select(); let over = false; const done = keep => { if (over) return; over = true; if (keep) rename(id, i.value); nameBar(); visit() }; i.onblur = () => done(true); i.onkeydown = q => { if (q.key === 'Enter') done(true); if (q.key === 'Escape') done(false) }; return }
  }
});
$('ws').addEventListener('change', e => { if (e.target.id === 'wspick' && e.target.files[0]) { const f = e.target.files[0]; f.text().then(t => takeIn(t, /backup/i.test(f.name) ? '' : f.name.replace(/\.\w+$/, ''))); e.target.value = '' } else ownTick(e) });
$('ws').addEventListener('input', e => {
  if (e.target.id !== 'wsfind') return; const q = e.target.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (where === 'projects') { const l = byNew().filter(m => q.every(w => m.name.toLowerCase().includes(w))); const t = $('wsmain').querySelector('.tiles'); t.innerHTML = l.map(mineCard).join('') || '<p>No project has that name.</p>'; look(t); return }
  const d = doneSet(), k = store.get('wireitup-subject'), l = LABS.filter(x => q.length ? q.every(w => (x.title + ' ' + x.about + ' ' + x.s + ' ' + x.why).toLowerCase().includes(w)) : x.s === k), t = $('wslist'); $('wsmain').querySelector('.chips').classList.toggle('off', !!q.length); $('wssay').textContent = q.length ? `${l.length} found in all subjects.` : SUBJECTS.find(s => s[0] === k)[2] + '.'; t.innerHTML = l.map(x => lessonCard(x, 'lab', d)).join('') || '<p>No experiment matches. Try a part or a law, like “op-amp” or “Ohm”.</p>'; look(t);
});
addEventListener('hashchange', visit); addEventListener('popstate', () => { if (location.hash.startsWith('#/') || !location.hash) visit() });
$('pname').addEventListener('change', e => { if (cur) { e.target.value = rename(cur, e.target.value) || mineOf(cur).name; nameBar() } }); $('pname').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur() }); $('keep').onclick = keepThis;
$('note').addEventListener('input', () => { S.notes = $('note').value; clearTimeout(noteT); noteT = setTimeout(save, 400) }); let noteT = 0;
