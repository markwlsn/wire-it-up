/* WireItUp — part catalog.
   To add a part: give it a name, category, search tags, pins as [name, x, y], a body box and a draw function.
   Positions are in pitches: 1 pitch = one breadboard hole = 16 px on screen. `big` parts sit on the mat, not in the breadboard. */
'use strict';
const P = 16, TAU = Math.PI * 2, $ = id => document.getElementById(id);
const RED = '#e02b2b', BLACK = '#1b1f24', SIGNAL = ['#f7c51e', '#2f7df0', '#2fae5b', '#f2711c', '#9b51e0', '#e84393'];
const LEDS = { red: ['#e5322d', 2], green: ['#26b45a', 2.1], blue: ['#2f7df0', 3], yellow: ['#f5c518', 2], white: ['#e8eef4', 3] };
const FONT = 'font-family="Rubik,sans-serif"';
const LEG = 'stroke="#8b98a5" stroke-width="2.5"';
const range = n => Array.from({ length: n }, (_, i) => i);
const unit = (v, u) => v >= 1e6 ? v / 1e6 + ' M' + u : v >= 1e3 ? v / 1e3 + ' k' + u : v + ' ' + u;
const ohm = v => unit(v, 'Ω');
const label = (x, y, s, size = 8, fill = '#fff', more = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="500" ${FONT} fill="${fill}" ${more}>${s}</text>`;
const plus = `<text x="-9" y="1" font-size="11" font-weight="700" text-anchor="middle" fill="#0d2238" stroke="#fff" stroke-width="2.5" paint-order="stroke" ${FONT}>+</text>`;
/* Gold header pins with labels under them, for modules */
const header = (pins, dy = 15, fill = '#fff') => pins.map(([n, x, y]) => `<rect x="${x * P - 4}" y="${y * P - 4}" width="8" height="${12}" fill="#e3b341" stroke="#8a6414" stroke-width=".7"/>` + (dy ? `<text transform="translate(${x * P + 3},${y * P + dy}) rotate(-90)" text-anchor="end" font-size="7.5" font-weight="500" ${FONT} fill="${fill}">${n}</text>` : '')).join('');
const shade = (x, y, w, h, r = 6) => `<rect x="${x + 4}" y="${y + 6}" width="${w}" height="${h}" rx="${r}" fill="#0d2238" opacity=".22"/>`;
const glow = (x, y, c, b) => b > .02 ? `<circle cx="${x}" cy="${y}" r="34" fill="${c}" opacity="${(.35 * b).toFixed(2)}"/><circle cx="${x}" cy="${y}" r="22" fill="${c}" opacity="${(.4 * b).toFixed(2)}"/>` : '';
const bright = mA => Math.min(1, Math.pow(Math.max(0, mA || 0) / 12, .6));
const BAND = ['#111', '#7a4a21', '#d3302b', '#f2711c', '#f5c518', '#2fae5b', '#2f7df0', '#9b51e0', '#8b98a5', '#fff'];

const unoPins = [];
['SCL', 'SDA', 'AREF', 'GND3', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'].forEach((n, i) => unoPins.push([n, 2 + i, 1]));
[7, 6, 5, 4, 3, 2, 1, 0].forEach((n, i) => unoPins.push(['D' + n, 13 + i, 1]));
['IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'].forEach((n, i) => unoPins.push([n, 6 + i, 15]));
range(6).forEach(i => unoPins.push(['A' + i, 15 + i, 15]));
const bbPins = [];
for (let c = 1; c <= 30; c++) {
  [...'abcde'].forEach((r, i) => bbPins.push([r + c, c, 4 + i]));
  [...'fghij'].forEach((r, i) => bbPins.push([r + c, c, 11 + i]));
  if (c % 6) bbPins.push(['tn' + c, c, 1], ['tp' + c, c, 2], ['bn' + c, c, 17], ['bp' + c, c, 18]);
}
const GATES = {
  '7408': ['AND', (a, b) => a && b], '7432': ['OR', (a, b) => a || b], '7400': ['NAND', (a, b) => !(a && b)],
  '7402': ['NOR', (a, b) => !(a || b)], '7486': ['XOR', (a, b) => a !== b], '7404': ['NOT', a => !a]
};
/* [output, input, input] pin numbers for each gate in the chip */
const gatePins = v => v === '7404' ? [[2, 1], [4, 3], [6, 5], [8, 9], [10, 11], [12, 13]] : v === '7402' ? [[1, 2, 3], [4, 5, 6], [10, 8, 9], [13, 11, 12]] : [[3, 1, 2], [6, 4, 5], [8, 9, 10], [11, 12, 13]];
const dip = (n, names) => { const h = n / 2; return range(n).map(i => i < h ? [names ? names[i] : String(i + 1), i, 3] : [names ? names[i] : String(i + 1), n - 1 - i, 0]) };
const chip = (w, name) => `<path d="${range(w).map(i => `M${i * P} -2V50`).join('')}" stroke="#b9c3cc" stroke-width="4"/><rect x="-8" y="8" width="${(w - 1) * P + 16}" height="32" rx="2" fill="#20262c"/><path d="M-8 19a5 5 0 0 1 0 10" fill="#59646e"/><circle cx="0" cy="34" r="2" fill="#8b98a5"/>${label((w - 1) * 8 + 2, 28, name, 11)}`;
const to92 = name => `<path d="M0 0V-10M16 0V-10M32 0V-10" ${LEG}/><path d="M-7 -8V-24a23 14 0 0 1 46 0V-8z" fill="#20262c" stroke="#0d2238"/>${label(16, -15, name, 8.5)}`;
const board = (w, h, c, r = 5) => shade(0, 10, w, h - 10, r) + `<rect y="10" width="${w}" height="${h - 10}" rx="${r}" fill="${c}"/>`;

const DEF = {
  /* ---------- Boards ---------- */
  uno: {
    name: 'Uno board', cat: 'Boards', big: 1, ref: 'A', pins: unoPins, body: [0, 0, 21, 16], tags: 'arduino microcontroller code', about: 'Runs your code. Its pins control and read the circuit.',
    draw(p, l) {
      const lab = unoPins.map(([n, x, y]) => `<text transform="translate(${x * P + 3},${(y === 1 ? 2.15 : 13.9) * P}) rotate(-90)" text-anchor="${y === 1 ? 'end' : 'start'}" font-size="8.5" ${FONT} font-weight="500" fill="#fff">${n.replace(/^GND\d/, 'GND').replace(/^D/, '')}</text>`).join('');
      return shade(0, 0, 21 * P, 16 * P, 10) + `<rect width="336" height="256" rx="10" fill="#0a7480"/><rect x="1.5" y="1.5" width="333" height="253" rx="9" fill="none" stroke="#3ba4ae"/>
      <rect x="-14" y="67" width="58" height="52" rx="3" fill="#b9c3cc"/><rect x="-14" y="67" width="58" height="9" fill="#dde4ea"/><rect x="-6" y="166" width="62" height="42" rx="4" fill="#20262c"/><rect x="-6" y="166" width="62" height="8" rx="4" fill="#3b444d"/>
      <path d="M23 7h162v18h-162zM199 7h130v18h-130zM87 231h114v18h-114zM231 231h98v18h-98z" fill="#14181c"/>
      <path d="${range(14).map(i => `M${140 + i * 12} 158v44`).join('')}" stroke="#b9c3cc" stroke-width="4"/><rect x="132" y="163" width="172" height="34" rx="3" fill="#20262c"/><circle cx="142" cy="180" r="4" fill="#3b444d"/>
      <text x="186" y="112" font-size="25" font-weight="700" ${FONT} fill="#fff" text-anchor="middle">Uno board</text>
      <rect x="90" y="74" width="10" height="6" rx="1" fill="${l.led ? '#ffd23f' : '#d8e3e4'}"/>${label(110, 81, 'L')}<rect x="250" y="74" width="10" height="6" rx="1" fill="${l.on ? '#5fe08a' : '#d8e3e4'}"/>${label(275, 81, 'ON')}${lab}` +
        unoPins.map(([, x, y]) => `<rect x="${x * P - 3}" y="${y * P - 3}" width="6" height="6" fill="#59646e"/>`).join('');
    }
  },
  bb: {
    name: 'Breadboard', cat: 'Boards', big: 1, pins: bbPins, body: [0, 0, 31, 19], tags: 'prototype board', about: 'Holes in the same short column are connected, and so is each long rail.',
    draw() {
      const t = (x, y, s, c = '#6d7883') => label(x * P, y * P, s, 8, c);
      const nums = [1, 5, 10, 15, 20, 25, 30].map(c => t(c, 3.4, c) + t(c, 16.25, c)).join(''), rows = [...'abcdefghij'].map((r, i) => { const y = (i < 5 ? 4 + i : 6 + i) + .18; return t(.38, y, r) + t(30.62, y, r) }).join('');
      const rail = (y, c) => `<path d="M12.8 ${y * P}H483" stroke="${c}" stroke-width="1.5"/>`;
      return shade(0, 0, 496, 304, 8) + `<rect width="496" height="304" rx="8" fill="#fbfaf6"/><rect y="145.6" width="496" height="12.8" fill="#dcdad2"/><path d="M0 44H496M0 263H496" stroke="#dcdad2"/>
      ${rail(.45, '#2c5fd0')}${rail(2.5, RED)}${rail(16.55, '#2c5fd0')}${rail(18.55, RED)}${t(.4, 1.2, '−', '#2c5fd0')}${t(.4, 2.2, '+', RED)}${t(.4, 17.2, '−', '#2c5fd0')}${t(.4, 18.2, '+', RED)}
      <path d="${bbPins.map(([, x, y]) => `M${x * P - 2.8} ${y * P - 2.8}h5.6v5.6h-5.6z`).join('')}" fill="#2a3138"/>${nums}${rows}`;
    }
  },
  /* ---------- Basics ---------- */
  led: {
    name: 'LED', cat: 'Basics', ref: 'LED', pins: [['+', 0, 0], ['−', 1, 0]], body: [-.4, -2.7, 1.4, -.5], tags: 'light lamp diode', about: 'Lights up. Current flows only from + to −.', vals: { label: 'Colour', opts: Object.keys(LEDS), def: 'red' },
    draw(p, l) {
      const c = LEDS[p.v][0], b = bright(l.mA), dead = l.dead;
      return glow(8, -26, c, b) + `<path d="M0 0V-12M16 0V-12" ${LEG}/><path d="M-4 -12V-30a12 12 0 0 1 24 0V-12z" fill="${dead ? '#40464c' : c}" stroke="#0d2238" stroke-opacity=".35"/>
      <rect x="-6" y="-14" width="28" height="5" rx="1" fill="${dead ? '#30353a' : c}" stroke="#0d2238" stroke-opacity=".35"/><path d="M1 -20v-9a6 6 0 0 1 5 -6" stroke="#fff" stroke-opacity=".75" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
        (b > .02 ? `<path d="M-1 -15V-30a9 9 0 0 1 18 0V-15z" fill="#fff" opacity="${(.65 * b).toFixed(2)}"/>` : '') + (dead ? '<path d="M2 -32l12 14M14 -32l-12 14" stroke="#fff" stroke-width="2.5"/>' : '') + plus;
    }
  },
  res: {
    name: 'Resistor', cat: 'Basics', ref: 'R', pins: [['1', 0, 0], ['2', 4, 0]], body: [.7, -.5, 3.3, .5], tags: 'ohm limit current', about: 'Limits current. Every LED needs one.', vals: { label: 'Resistance', opts: [47, 100, 220, 330, 470, 1000, 2200, 4700, 10000, 47000, 100000, 1000000], fmt: ohm, def: 220 },
    draw(p) { const s = String(p.v), b = [+s[0], +s[1], s.length - 2]; return `<path d="M0 0H64" ${LEG}/><rect x="12" y="-8" width="40" height="16" rx="7" fill="#e2c08d" stroke="#0d2238" stroke-opacity=".35"/>${b.map((k, i) => `<rect x="${18 + i * 8}" y="-7.5" width="4" height="15" fill="${k < 0 ? '#b58b2a' : BAND[k]}"/>`).join('')}<rect x="44" y="-7" width="3" height="14" fill="#b58b2a"/>` }
  },
  btn: {
    name: 'Button', cat: 'Basics', ref: 'SW', pins: [['L1', 0, 0], ['R1', 2, 0], ['L2', 0, 3], ['R2', 2, 3]], body: [-.4, .4, 2.4, 2.6], tags: 'push switch press input', about: 'Connects its left and right sides while you press it.',
    draw(p, l) { return `<path d="M0 0V48M32 0V48" stroke="#8b98a5" stroke-width="4"/><rect x="-6" y="7" width="44" height="34" rx="4" fill="#39434d" stroke="#0d2238" stroke-opacity=".5"/><circle cx="16" cy="24" r="13" fill="#20262c"/><circle cx="16" cy="24" r="${l.down ? 9 : 11}" fill="${l.down ? '#c95a0a' : '#ff7a1a'}"/>` }
  },
  sw: {
    name: 'Slide switch', cat: 'Basics', ref: 'SW', pins: [['1', 0, 0], ['C', 1, 0], ['2', 2, 0]], body: [-.6, -1.7, 2.6, -.35], tags: 'toggle on off', about: 'Joins the middle leg to one side or the other. Click it to flip.', ctl: [{ k: 'on', label: 'Position', toggle: ['Left', 'Right'], def: 0 }],
    draw(p) { return `<path d="M0 0V-8M16 0V-8M32 0V-8" ${LEG}/><rect x="-9" y="-26" width="50" height="19" rx="2" fill="#b9c3cc" stroke="#59646e"/><rect x="1" y="-22" width="30" height="9" fill="#20262c"/><rect x="${p.c.on ? 17 : 1}" y="-25" width="14" height="14" rx="1.5" fill="#ff7a1a" stroke="#8a4414"/>` }
  },
  pot: {
    name: 'Potentiometer', cat: 'Basics', ref: 'RV', pins: [['1', 0, 0], ['W', 1, 0], ['2', 2, 0]], body: [-.8, -3.5, 2.8, -.45], tags: 'knob dial variable resistor volume', about: 'A knob. Its middle leg gives a voltage between the outer two.', vals: { label: 'Resistance', opts: [1000, 10000, 100000], fmt: ohm, def: 10000 }, ctl: [{ k: 'pos', label: 'Knob', min: 0, max: 100, step: 1, unit: '%', def: 50 }],
    draw(p) { return `<path d="M0 0V-10M16 0V-10M32 0V-10" ${LEG}/><rect x="-12" y="-56" width="56" height="48" rx="5" fill="#2b62b8" stroke="#0d2238" stroke-opacity=".4"/><circle cx="16" cy="-33" r="18" fill="#e9eef3" stroke="#8b98a5"/><g transform="rotate(${p.c.pos * 2.7 - 135} 16 -33)"><path d="M16 -33V-48" stroke="#20262c" stroke-width="4" stroke-linecap="round"/></g>` }
  },
  cap: {
    name: 'Capacitor', cat: 'Basics', ref: 'C', pins: [['+', 0, 0], ['−', 1, 0]], body: [-.7, -3.2, 1.7, -.5], tags: 'store charge electrolytic smooth', about: 'Stores charge. The striped side is −.', vals: { label: 'Capacitance', opts: [.1, 1, 10, 47, 100, 470, 1000, 2200], fmt: v => v < 1 ? v * 1000 + ' nF' : v + ' µF', def: 100 },
    draw(p, l) {
      const d = l.dead; return `<path d="M0 0V-10M16 0V-10" ${LEG}/><rect x="-11" y="-51" width="38" height="43" rx="4" fill="${d ? '#40464c' : '#27408f'}" stroke="#0d2238" stroke-opacity=".5"/><rect x="16" y="-51" width="8" height="43" fill="${d ? '#767d84' : '#c8d3ea'}"/><path d="M18 -30h4" stroke="#27408f" stroke-width="2"/><text transform="translate(2,-12) rotate(-90)" font-size="8.5" font-weight="700" fill="#fff" ${FONT}>${DEF.cap.vals.fmt(p.v)}</text>` + plus +
        (d ? `<path d="M8 -84l5 16 15 -8 -7 15 16 5 -17 5 5 13 -17 -7 -17 7 5 -13 -17 -5 16 -5 -7 -15 15 8z" fill="#ffd23f" stroke="#e5322d" stroke-width="2"/><g transform="rotate(${-90 * p.r} 8 -56)">${label(8, -52, 'Pop!', 11, '#0d2238')}</g>` : '');
    }
  },
  dio: {
    name: 'Diode', cat: 'Basics', ref: 'D', pins: [['A', 0, 0], ['K', 4, 0]], body: [.9, -.5, 3.1, .5], tags: 'rectifier one way', about: 'Lets current through one way, towards the silver stripe.',
    draw() { return `<path d="M0 0H64" ${LEG}/><rect x="15" y="-8" width="34" height="16" rx="3" fill="#2a3138" stroke="#0d2238"/><rect x="41" y="-8" width="5" height="16" fill="#e6ecf0"/><path d="M22 -4v8l8 -4z" fill="#8b98a5"/>` }
  },
  npn: {
    name: 'NPN transistor', cat: 'Basics', ref: 'Q', pins: [['E', 0, 0], ['B', 1, 0], ['C', 2, 0]], body: [-.5, -2.4, 2.5, -.4], tags: '2n2222 bc547 amplifier switch', about: 'A small current into B switches a big current from C to E.',
    draw() { return to92('2N2222') + `<g font-size="8" font-weight="700" ${FONT} text-anchor="middle" fill="#0d2238" stroke="#fff" stroke-width="2.5" paint-order="stroke"><text x="0" y="13">E</text><text x="16" y="13">B</text><text x="32" y="13">C</text></g>` }
  },
  rgb: {
    name: 'RGB LED', cat: 'Basics', ref: 'LED', pins: [['R', 0, 0], ['−', 1, 0], ['G', 2, 0], ['B', 3, 0]], body: [-.4, -3, 3.4, -.5], tags: 'colour light mix', about: 'Three LEDs in one, sharing a − leg. Mix them to make any colour.',
    draw(p, l) {
      const m = (l.all || []).map(bright), on = m.some(b => b > .02), c = on ? `rgb(${[0, 1, 2].map(i => Math.round(255 * m[i]))})` : '#eef2f5', b = Math.max(0, ...m);
      return glow(24, -30, c, b) + `<path d="M0 0L14 -12M16 0L20 -12M32 0L28 -12M48 0L34 -12" ${LEG} fill="none"/><path d="M8 -12V-32a16 16 0 0 1 32 0V-12z" fill="${l.dead ? '#40464c' : c}" stroke="#0d2238" stroke-opacity=".4"/><rect x="5" y="-14" width="38" height="5" rx="1" fill="#d5dce2" stroke="#0d2238" stroke-opacity=".3"/><g font-size="8" font-weight="700" ${FONT} text-anchor="middle" stroke="#fff" stroke-width="2.5" paint-order="stroke"><text x="0" y="13" fill="#c01f1f">R</text><text x="16" y="13" fill="#0d2238">−</text><text x="32" y="13" fill="#157a35">G</text><text x="48" y="13" fill="#1c55c4">B</text></g>`;
    }
  },
  /* ---------- Power ---------- */
  bat: {
    name: 'Battery', cat: 'Power', big: 1, ref: 'BT', pins: [['+', 2, 0], ['−', 4, 0]], body: [0, .6, 6, 9.5], tags: 'supply 9v 5v cell', about: 'Powers a circuit without an Uno.', vals: { label: 'Voltage', opts: [1.5, 3, 5, 6, 9, 12], fmt: v => v + ' V', def: 9 },
    draw(p) { return shade(0, 12, 96, 140) + `<rect y="12" width="96" height="140" rx="6" fill="#20262c"/><path d="M0 52h96v94a6 6 0 0 1 -6 6h-84a6 6 0 0 1 -6 -6z" fill="#f2a51c"/>${label(48, 112, p.v + ' V', 24, '#20262c', 'font-weight="700"')}${label(32, 42, '+', 18)}${label(64, 42, '−', 18)}` + header(DEF.bat.pins, 0) }
  },
  tr: {
    name: 'Transformer', cat: 'Power', big: 1, ref: 'T', pins: [['AC1', 15, 4], ['AC2', 15, 8]], body: [0, 0, 14.4, 12], tags: 'ac 220v mains wall', about: 'Turns 220 V AC from the wall into a safer 9 V AC.',
    draw() {
      return `<path d="M10 150C-40 170 -30 220 -52 226" fill="none" stroke="#20262c" stroke-width="7"/>` + shade(0, 0, 230, 192, 8) + `<rect width="230" height="192" rx="8" fill="#e9e4d6"/><rect x="26" y="22" width="150" height="148" rx="4" fill="#6b7680"/>${range(13).map(i => `<path d="M26 ${32 + i * 11}h150" stroke="#55606a"/>`).join('')}
      <rect x="48" y="44" width="40" height="104" rx="6" fill="#c4682a"/><rect x="114" y="44" width="40" height="104" rx="6" fill="#d98a3a"/>${range(12).map(i => `<path d="M48 ${52 + i * 8}h40M114 ${52 + i * 8}h40" stroke="#8a4414" stroke-opacity=".55"/>`).join('')}
      ${label(68, 38, '220 V~', 12)}${label(134, 38, '9 V~', 12)}${label(101, 164, 'Transformer 60 Hz', 11)}
      ${[4, 8].map((y, i) => `<rect x="196" y="${y * P - 14}" width="30" height="28" rx="3" fill="#2b8a4b"/><circle cx="211" cy="${y * P}" r="7" fill="#d6dde2"/><path d="M206 ${y * P}h10" stroke="#59646e" stroke-width="2"/><path d="M226 ${y * P}h14" stroke="#b9c3cc" stroke-width="4"/><rect x="236" y="${y * P - 4}" width="8" height="8" fill="#59646e"/>${label(211, y * P + 25, 'AC ' + (i + 1), 8, '#0d2238')}`).join('')}`;
    }
  },
  reg: {
    name: '7805 regulator', cat: 'Power', ref: 'U', pins: [['IN', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]], body: [-.6, -2.6, 2.6, -.45], tags: '5v voltage steady lm7805', about: 'Turns 7 V or more into a steady 5 V.',
    draw(p) { return `<path d="M0 0V-10M16 0V-10M32 0V-10" stroke="#8b98a5" stroke-width="3"/><rect x="-9" y="-42" width="50" height="14" rx="2" fill="#b9c3cc" stroke="#0d2238" stroke-opacity=".35"/><circle cx="16" cy="-36" r="3.5" fill="#59646e"/><rect x="-9" y="-31" width="50" height="23" rx="2" fill="#2a3138"/>${label(16, -15.5, '7805', 12, '#fff', p.r === 2 ? 'transform="rotate(180 16 -19.5)"' : '')}` }
  },
  load: {
    name: 'Load resistor', cat: 'Power', ref: 'R', pins: [['1', 0, 0], ['2', 4, 0]], body: [.5, -.65, 3.5, .65], tags: 'power 5w heat', about: 'A big resistor that stands in for something using power.', vals: { label: 'Resistance', opts: [22, 47, 100, 220, 1000], fmt: ohm, def: 100 },
    draw(p) { return `<path d="M0 0H64" ${LEG}/><rect x="8" y="-10" width="48" height="20" rx="2" fill="#f3f1ea" stroke="#59646e"/>${label(32, 4, p.v + ' Ω 5W', 10, '#20262c', p.r === 2 ? 'transform="rotate(180 32 0)"' : '')}` }
  },
  /* ---------- Sensors ---------- */
  ldr: {
    name: 'Light sensor', cat: 'Sensors', ref: 'LDR', pins: [['1', 0, 0], ['2', 1, 0]], body: [-.5, -2.2, 1.5, -.4], tags: 'ldr photoresistor dark sun', about: 'Its resistance drops when light hits it.', ctl: [{ k: 'light', label: 'Light', min: 0, max: 100, step: 1, unit: '%', def: 60 }],
    draw(p) { return `<path d="M0 0V-14M16 0V-14" ${LEG}/><circle cx="8" cy="-20" r="14" fill="#f3d9a4" stroke="#8a6414"/><path d="M-2 -26h7v5h6v-5h7M-1 -14h6v-4M17 -14h-6v-4" fill="none" stroke="#a3541b" stroke-width="2"/><circle cx="8" cy="-20" r="14" fill="#fff9d0" opacity="${p.c.light / 170}"/>` }
  },
  tmp: {
    name: 'Temperature sensor', cat: 'Sensors', ref: 'U', pins: [['V+', 0, 0], ['OUT', 1, 0], ['GND', 2, 0]], body: [-.5, -2.4, 2.5, -.4], tags: 'tmp36 lm35 heat analog', about: 'Gives a voltage that rises with temperature: 0.5 V plus 0.01 V per °C.', pwr: ['V+', 'GND', 2.5], ctl: [{ k: 'temp', label: 'Temperature', min: -20, max: 100, step: 1, unit: '°C', def: 28 }],
    draw() { return to92('TMP36') }
  },
  sonar: {
    name: 'Ultrasonic sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 7, 0], ['TRIG', 8, 0], ['ECHO', 9, 0], ['GND', 10, 0]], body: [0, .6, 17, 7.4], tags: 'hc-sr04 distance range parking', about: 'Measures distance with sound, from 2 to 400 cm.', pwr: ['VCC', 'GND', 4.5], ctl: [{ k: 'cm', label: 'Distance', min: 2, max: 400, step: 1, unit: 'cm', def: 60 }],
    draw(p) { return board(272, 118, '#1d5fa8') + [62, 210].map(x => `<circle cx="${x}" cy="72" r="38" fill="#c9d1d8" stroke="#8b98a5" stroke-width="2"/><circle cx="${x}" cy="72" r="30" fill="#39434d"/><path d="M${x - 22} 60h44M${x - 28} 72h56M${x - 22} 84h44M${x - 12} 46v52M${x} 42v60M${x + 12} 46v52" stroke="#6b7680"/>`).join('') + label(136, 92, 'HC-SR04', 10) + label(136, 108, Math.round(p.c.cm) + ' cm', 12, '#ffe27a') + header(DEF.sonar.pins, 15) }
  },
  dht: {
    name: 'Humidity sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 1, 0], ['DATA', 2, 0], ['GND', 3, 0]], body: [0, .6, 4.4, 7], tags: 'dht11 temperature weather', about: 'Reads air temperature and humidity over one wire.', pwr: ['VCC', 'GND', 3], ctl: [{ k: 'temp', label: 'Temperature', min: 0, max: 50, step: 1, unit: '°C', def: 30 }, { k: 'hum', label: 'Humidity', min: 20, max: 90, step: 1, unit: '%', def: 65 }],
    draw() { return board(70, 112, '#1b2b3a') + `<rect x="9" y="46" width="52" height="58" rx="4" fill="#3aa0dc"/>${range(4).map(i => `<path d="M15 ${54 + i * 12}h40" stroke="#1d6b9c" stroke-width="5" stroke-dasharray="8 4"/>`).join('')}` + header(DEF.dht.pins, 15) }
  },
  pir: {
    name: 'Motion sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 3, 0], ['OUT', 4, 0], ['GND', 5, 0]], body: [0, .6, 8, 8], tags: 'pir hc-sr501 movement alarm', about: 'Its output goes HIGH when something warm moves.', pwr: ['VCC', 'GND', 4.5], ctl: [{ k: 'move', label: 'Motion', toggle: ['None', 'Moving'], def: 0 }],
    draw(p) { return board(128, 128, '#237a43') + `<circle cx="64" cy="82" r="42" fill="#f4f6f7" stroke="#b9c3cc"/><path d="M64 40v84M22 82h84M34 52l60 60M94 52l-60 60" stroke="#cfd8de"/><circle cx="64" cy="82" r="20" fill="${p.c.move ? '#ffb35c' : '#e6ebef'}" stroke="#cfd8de"/>` + header(DEF.pir.pins, 15) }
  },
  /* ---------- Outputs ---------- */
  buz: {
    name: 'Buzzer', cat: 'Outputs', ref: 'BZ', pins: [['+', 0, 0], ['−', 3, 0]], body: [-.6, -4.2, 3.6, -.45], tags: 'sound speaker tone piezo alarm', about: 'Makes a sound. Use tone() for notes.',
    draw(p, l) { return `<path d="M0 0L12 -12M48 0L36 -12" ${LEG}/><circle cx="24" cy="-36" r="29" fill="#20262c" stroke="#0d2238"/><circle cx="24" cy="-36" r="22" fill="none" stroke="#3b444d" stroke-width="2"/><circle cx="24" cy="-36" r="5" fill="#59646e"/>` + (l.hz ? `<path d="M58 -52a24 24 0 0 1 0 32M66 -60a36 36 0 0 1 0 48M-10 -52a24 24 0 0 0 0 32M-18 -60a36 36 0 0 0 0 48" fill="none" stroke="#ff7a1a" stroke-width="3" stroke-linecap="round"/>` : '') + plus }
  },
  servo: {
    name: 'Servo motor', cat: 'Outputs', big: 1, ref: 'M', pins: [['GND', 2, 0], ['V+', 3, 0], ['SIG', 4, 0]], body: [0, 2.4, 9, 8], tags: 'sg90 angle arm', about: 'Turns to the angle you ask for, 0 to 180°.', pwr: ['V+', 'GND', 4],
    draw(p, l) { return `<path d="M32 0C32 24 26 24 26 42" stroke="#6b3f1e" stroke-width="4" fill="none"/><path d="M48 0C48 24 34 24 34 42" stroke="#e02b2b" stroke-width="4" fill="none"/><path d="M64 0C64 24 42 24 42 42" stroke="#f2a51c" stroke-width="4" fill="none"/>` + shade(0, 38, 144, 90) + `<rect x="0" y="66" width="144" height="34" rx="3" fill="#2f7df0"/><rect x="14" y="38" width="116" height="90" rx="6" fill="#1c62cc"/><circle cx="92" cy="83" r="26" fill="#2f7df0"/><g transform="rotate(${-(l.ang ?? 90)} 92 83)"><rect x="80" y="73" width="70" height="20" rx="10" fill="#f4f6f7" stroke="#b9c3cc"/><circle cx="92" cy="83" r="6" fill="#b9c3cc"/></g>${label(44, 88, Math.round(l.ang ?? 90) + '°', 15)}` + header(DEF.servo.pins, 0) }
  },
  motor: {
    name: 'DC motor', cat: 'Outputs', big: 1, ref: 'M', pins: [['+', 3, 0], ['−', 4, 0]], body: [0, 1, 8, 8.5], tags: 'fan spin wheel', about: 'Spins. It needs more current than a pin can give, so use a transistor.',
    draw(p, l) { return `<path d="M48 0C48 20 54 14 54 30" stroke="${RED}" stroke-width="4" fill="none"/><path d="M64 0C64 20 74 14 74 30" stroke="${BLACK}" stroke-width="4" fill="none"/>` + `<circle cx="68" cy="86" r="50" fill="#0d2238" opacity=".2"/><circle cx="64" cy="80" r="50" fill="#b9c3cc" stroke="#8b98a5" stroke-width="2"/><circle cx="64" cy="80" r="40" fill="#d6dde2"/><g transform="rotate(${((l.spin || 0) * 57.3) % 360} 64 80)">${[0, 120, 240].map(a => `<path transform="rotate(${a} 64 80)" d="M64 80c-14 -10 -14 -32 0 -38c12 10 10 26 0 38z" fill="#f2711c"/>`).join('')}<circle cx="64" cy="80" r="7" fill="#39434d"/></g>` + header(DEF.motor.pins, 0) }
  },
  lcd: {
    name: 'LCD 16x2 (I2C)', cat: 'Outputs', big: 1, ref: 'DS', pins: [['GND', 2, 0], ['VCC', 3, 0], ['SDA', 4, 0], ['SCL', 5, 0]], body: [0, .6, 31, 13], tags: 'display screen text liquidcrystal', about: 'Shows two lines of 16 characters. Address 0x27.', pwr: ['VCC', 'GND', 4.5],
    draw(p, l) {
      const s = l.lcd, on = s && s.bl, esc = c => c === '&' ? '&amp;' : c === '<' ? '&lt;' : c;
      return board(496, 208, '#1a6b46') + `<rect x="36" y="48" width="424" height="136" rx="5" fill="#20262c"/><rect x="52" y="66" width="392" height="100" fill="${on ? '#2f63e0' : l.on ? '#26407f' : '#3b4a5c'}"/>` +
        range(2).map(r => range(16).map(c => { const ch = s ? s.buf[r][c] : ' ', x = 62 + c * 23.5, y = 76 + r * 44; return `<rect x="${x}" y="${y}" width="19" height="36" fill="#fff" opacity=".07"/>` + (ch && ch !== ' ' ? `<text x="${x + 9.5}" y="${y + 27}" text-anchor="middle" font-size="27" font-family="Consolas,Menlo,monospace" fill="${on ? '#fff' : '#8ea3d6'}">${esc(ch)}</text>` : '') }).join('')).join('') + header(DEF.lcd.pins, 15);
    }
  },
  seg: {
    name: '7-segment display', cat: 'Outputs', ref: 'DS', pins: [['g', 0, 0], ['f', 1, 0], ['K1', 2, 0], ['a', 3, 0], ['b', 4, 0], ['e', 0, 6], ['d', 1, 6], ['K2', 2, 6], ['c', 3, 6], ['dp', 4, 6]], body: [-.5, .4, 4.5, 5.6], tags: 'number digit counter', about: 'Shows a digit. K legs go to GND, and each segment needs a resistor.',
    draw(p, l) {
      const m = (l.all || []).map(bright), shape = { a: 'M20 20h26', b: 'M48 23l-3 20', c: 'M44 51l-3 20', d: 'M13 74h26', e: 'M15 51l-3 20', f: 'M19 23l-3 20', g: 'M17 47h26' };
      return `<path d="${range(5).map(i => `M${i * P} -2V10M${i * P} 86V98`).join('')}" stroke="#b9c3cc" stroke-width="4"/><rect x="-8" y="7" width="80" height="82" rx="3" fill="#20262c"/>` + Object.keys(shape).map((k, i) => `<path d="${shape[k]}" stroke="${m[i] > .02 ? '#ff4a3d' : '#4a3230'}" stroke-opacity="${m[i] > .02 ? .5 + m[i] / 2 : 1}" stroke-width="6" stroke-linecap="round"/>`).join('') + `<circle cx="54" cy="75" r="4" fill="${m[7] > .02 ? '#ff4a3d' : '#4a3230'}"/>`;
    }
  },
  /* ---------- Chips ---------- */
  ic: {
    name: 'Logic gate chip', cat: 'Chips', ref: 'U', pins: dip(14), body: [-.5, .4, 6.5, 2.6], tags: 'and or not nand nor xor 74hc 7408 digital', about: 'Four or six logic gates. Pin 14 is 5 V and pin 7 is GND.', vals: { label: 'Gate', opts: Object.keys(GATES), fmt: v => v + ' ' + GATES[v][0], def: '7408' },
    draw(p) { return chip(7, p.v + ' ' + GATES[p.v][0]) }
  },
  ne555: {
    name: '555 timer', cat: 'Chips', ref: 'U', pins: dip(8, ['GND', 'TRIG', 'OUT', 'RST', 'CTL', 'THR', 'DIS', 'VCC']), body: [-.5, .4, 3.5, 2.6], tags: 'ne555 oscillator blink clock pulse', about: 'Makes pulses and delays without any code.',
    draw() { return chip(4, '555') }
  }
};
/* Pins that behave the same either way round, used when checking a student's circuit */
const SWAP = { res: [['1', '2']], load: [['1', '2']], ldr: [['1', '2']], tr: [['AC1', 'AC2']], btn: [['L1', 'R1'], ['L2', 'R2']] };
const nice = q => {
  const { p, n } = q, d = DEF[p.t];
  if (p.t === 'uno') { const s = n.replace(/^GND\d/, 'GND'); return /^D(3|5|6|9|10|11)$/.test(s) ? s + ' (PWM)' : s }
  if (p.t === 'bb') return /^[tb][np]/.test(n) ? (n[0] === 't' ? 'top ' : 'bottom ') + (n[1] === 'n' ? '− rail' : '+ rail') : n;
  if (p.t === 'btn') return 'Button ' + (n[0] === 'L' ? 'left' : 'right') + ' side';
  if (p.t === 'dio') return n === 'A' ? 'Diode + leg' : 'Diode striped leg';
  if (p.t === 'res' || p.t === 'load' || p.t === 'ldr') return d.name + ' leg';
  if (p.t === 'ic') return p.v + ' pin ' + n + (n === '14' ? ' (VCC)' : n === '7' ? ' (GND)' : (g => g ? ' (output)' : ' (input)')(gatePins(p.v).some(g => g[0] === +n)));
  if (p.t === 'pot') return n === 'W' ? 'Potentiometer middle leg' : 'Potentiometer outer leg';
  return d.name.replace(' (I2C)', '') + ' ' + n.replace(/^K\d/, 'K (GND)');
};
const newPart = (t, x, y, id) => { const d = DEF[t], p = { id, t, x, y, r: 0 }; if (d.vals) p.v = d.vals.def; p.c = {}; for (const c of d.ctl || []) p.c[c.k] = c.def; return p };
