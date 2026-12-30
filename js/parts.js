/* WireItUp — part catalog.
   To add a part: give it a name, category, search tags, pins as [name, x, y] and a body box here, a look in looks.js,
   and a Blender model in models/.
   Positions are in pitches: 1 pitch = one breadboard hole = 16 px on screen. `big` parts sit on the mat, not in the breadboard. */
'use strict';
const P = 16, TAU = Math.PI * 2, $ = id => document.getElementById(id);
const RED = '#cf2b27', BLACK = '#1d1f22', SIGNAL = ['#e8b71a', '#2668c9', '#2a9150', '#e0701c', '#7f4cb8', '#c8528b'];
const LEDS = { red: ['#e5322d', 2], green: ['#26b45a', 2.1], blue: ['#2f7df0', 3], yellow: ['#f5c518', 2], white: ['#e8eef4', 3] };
const FONT = 'font-family="IBM Plex Sans,system-ui,sans-serif"';
const range = n => Array.from({ length: n }, (_, i) => i);
const unit = (v, u) => v >= 1e6 ? v / 1e6 + ' M' + u : v >= 1e3 ? v / 1e3 + ' k' + u : v + ' ' + u;
const ohm = v => unit(v, 'Ω');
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
  '7402': ['NOR', (a, b) => !(a || b)], '7486': ['XOR', (a, b) => a !== b], '7404': ['NOT', a => !a], '7266': ['XNOR', (a, b) => a === b], '7414': ['Schmitt NOT', a => !a],
  '7410': ['3-input NAND', (a, b, c) => !(a && b && c)], '7411': ['3-input AND', (a, b, c) => a && b && c], '7427': ['3-input NOR', (a, b, c) => !(a || b || c)], '7420': ['4-input NAND', (a, b, c, d) => !(a && b && c && d)], '7421': ['4-input AND', (a, b, c, d) => a && b && c && d]
};
/* [output, input, input] pin numbers for each gate in the chip */
const gatePins = v => /^74(10|11|27)$/.test(v) ? [[12, 1, 2, 13], [6, 3, 4, 5], [8, 9, 10, 11]] : /^742[01]$/.test(v) ? [[6, 1, 2, 4, 5], [8, 9, 10, 12, 13]] : v === '7266' ? [[3, 1, 2], [4, 5, 6], [10, 8, 9], [11, 12, 13]] : v === '7404' || v === '7414' ? [[2, 1], [4, 3], [6, 5], [8, 9], [10, 11], [12, 13]] : v === '7402' ? [[1, 2, 3], [4, 5, 6], [10, 8, 9], [13, 11, 12]] : [[3, 1, 2], [6, 4, 5], [8, 9, 10], [11, 12, 13]];
const dip = (n, names) => { const h = n / 2; return range(n).map(i => i < h ? [names ? names[i] : String(i + 1), i, 3] : [names ? names[i] : String(i + 1), n - 1 - i, 0]) };

const DEF = {
  /* ---------- Boards ---------- */
  uno: {
    cat: 'Boards', big: 1, brain: 1, ref: 'A', pins: unoPins // the rest is in boards.js, with the other boards
  },
  bb: {
    name: 'Breadboard', cat: 'Boards', big: 1, pins: bbPins, body: [0, 0, 31, 19], tags: 'prototype board', about: 'Holes in the same short column are connected, and so is each long rail.'
  },
  /* ---------- Basics ---------- */
  led: {
    name: 'LED', cat: 'Basics', ref: 'LED', pins: [['+', 0, 0], ['−', 1, 0]], body: [-.4, -2.7, 1.4, -.5], tags: 'light lamp diode', about: 'Lights up. Current flows only from + to −.', vals: { label: 'Colour', opts: Object.keys(LEDS), def: 'red' }
  },
  res: {
    name: 'Resistor', cat: 'Basics', ref: 'R', pins: [['1', 0, 0], ['2', 4, 0]], body: [.7, -.5, 3.3, .5], tags: 'ohm limit current', about: 'Limits current. Every LED needs one.', vals: { label: 'Resistance', opts: [47, 100, 220, 330, 470, 1000, 2200, 4700, 10000, 47000, 100000, 1000000], fmt: ohm, def: 220 }
  },
  btn: {
    name: 'Button', cat: 'Controls', ref: 'SW', pins: [['L1', 0, 0], ['R1', 2, 0], ['L2', 0, 3], ['R2', 2, 3]], body: [-.4, .4, 2.4, 2.6], tags: 'push switch press input', about: 'Connects its left and right sides while you press it.'
  },
  sw: {
    name: 'Slide switch', cat: 'Controls', ref: 'SW', pins: [['1', 0, 0], ['C', 1, 0], ['2', 2, 0]], body: [-.6, -1.7, 2.6, -.35], tags: 'toggle on off', about: 'Joins the middle leg to one side or the other. Click it to flip.', ctl: [{ k: 'on', label: 'Position', toggle: ['Left', 'Right'], def: 0 }]
  },
  pot: {
    name: 'Potentiometer', cat: 'Controls', ref: 'RV', pins: [['1', 0, 0], ['W', 1, 0], ['2', 2, 0]], body: [-.8, -3.5, 2.8, -.45], tags: 'knob dial variable resistor volume', about: 'A knob. Its middle leg gives a voltage between the outer two.', vals: { label: 'Resistance', opts: [1000, 10000, 100000], fmt: ohm, def: 10000 }, ctl: [{ k: 'pos', label: 'Knob', min: 0, max: 100, step: 1, unit: '%', def: 50 }]
  },
  cap: {
    name: 'Capacitor', cat: 'Basics', ref: 'C', pins: [['+', 0, 0], ['−', 1, 0]], body: [-.7, -3.2, 1.7, -.5], tags: 'store charge electrolytic smooth', about: 'Stores charge. The striped side is −.', vals: { label: 'Capacitance', opts: [.1, 1, 10, 47, 100, 470, 1000, 2200], fmt: v => v < 1 ? v * 1000 + ' nF' : v + ' µF', def: 100 }
  },
  dio: {
    name: 'Diode', cat: 'Basics', ref: 'D', pins: [['A', 0, 0], ['K', 4, 0]], body: [.9, -.5, 3.1, .5], tags: 'rectifier one way', about: 'Lets current through one way, towards the silver stripe.'
  },
  npn: {
    name: 'NPN transistor', cat: 'Basics', ref: 'Q', pins: [['E', 0, 0], ['B', 1, 0], ['C', 2, 0]], body: [-.5, -2.4, 2.5, -.4], tags: '2n2222 bc547 amplifier switch', about: 'A small current into B switches a big current from C to E.'
  },
  rgb: {
    name: 'RGB LED', cat: 'Displays', ref: 'LED', pins: [['R', 0, 0], ['−', 1, 0], ['G', 2, 0], ['B', 3, 0]], body: [-.4, -3, 3.4, -.5], tags: 'colour light mix', about: 'Three LEDs in one, sharing a − leg. Mix them to make any colour.'
  },
  /* ---------- Power ---------- */
  bat: {
    name: 'Battery', cat: 'Power', big: 1, ref: 'BT', pins: [['+', 2, 0], ['−', 4, 0]], body: [0, .6, 6, 9.5], tags: 'supply 9v 5v cell', about: 'Powers a circuit without an Uno.', vals: { label: 'Voltage', opts: [1.5, 3, 5, 6, 9, 12], fmt: v => v + ' V', def: 9 }
  },
  tr: {
    name: 'Transformer', cat: 'Power', big: 1, ref: 'T', pins: [['AC1', 15, 4], ['AC2', 15, 8]], body: [0, 0, 14.4, 12], tags: 'ac 220v mains wall', about: 'Turns 220 V AC from the wall into a safer 9 V AC.'
  },
  reg: {
    name: '7805 regulator', cat: 'Power', ref: 'U', pins: [['IN', 0, 0], ['GND', 1, 0], ['OUT', 2, 0]], body: [-.6, -2.6, 2.6, -.45], tags: '5v voltage steady lm7805', about: 'Turns 7 V or more into a steady 5 V.'
  },
  load: {
    name: 'Load resistor', cat: 'Power', ref: 'R', pins: [['1', 0, 0], ['2', 4, 0]], body: [.5, -.65, 3.5, .65], tags: 'power 5w heat', about: 'A big resistor that stands in for something using power.', vals: { label: 'Resistance', opts: [22, 47, 100, 220, 1000], fmt: ohm, def: 100 }
  },
  /* ---------- Sensors ---------- */
  ldr: {
    name: 'Light sensor', cat: 'Sensors', ref: 'LDR', pins: [['1', 0, 0], ['2', 1, 0]], body: [-.5, -2.2, 1.5, -.4], tags: 'ldr photoresistor dark sun', about: 'Its resistance drops when light hits it.', ctl: [{ k: 'light', label: 'Light', min: 0, max: 100, step: 1, unit: '%', def: 60 }]
  },
  tmp: {
    name: 'Temperature sensor', cat: 'Sensors', ref: 'U', pins: [['V+', 0, 0], ['OUT', 1, 0], ['GND', 2, 0]], body: [-.5, -2.4, 2.5, -.4], tags: 'tmp36 lm35 heat analog', about: 'Gives a voltage that rises with temperature: 0.5 V plus 0.01 V per °C.', pwr: ['V+', 'GND', 2.5], ctl: [{ k: 'temp', label: 'Temperature', min: -20, max: 100, step: 1, unit: '°C', def: 28 }]
  },
  sonar: {
    name: 'Ultrasonic sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 7, 0], ['TRIG', 8, 0], ['ECHO', 9, 0], ['GND', 10, 0]], body: [0, .6, 17, 7.4], tags: 'hc-sr04 distance range parking', about: 'Measures distance with sound, from 2 to 400 cm.', pwr: ['VCC', 'GND', 4.5], ctl: [{ k: 'cm', label: 'Distance', min: 2, max: 400, step: 1, unit: 'cm', def: 60 }]
  },
  dht: {
    name: 'Humidity sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 1, 0], ['DATA', 2, 0], ['GND', 3, 0]], body: [0, .6, 4.4, 7], tags: 'dht11 temperature weather', about: 'Reads air temperature and humidity over one wire.', pwr: ['VCC', 'GND', 3], ctl: [{ k: 'temp', label: 'Temperature', min: 0, max: 50, step: 1, unit: '°C', def: 30 }, { k: 'hum', label: 'Humidity', min: 20, max: 90, step: 1, unit: '%', def: 65 }]
  },
  pir: {
    name: 'Motion sensor', cat: 'Sensors', big: 1, ref: 'U', pins: [['VCC', 3, 0], ['OUT', 4, 0], ['GND', 5, 0]], body: [0, .6, 8, 8], tags: 'pir hc-sr501 movement alarm', about: 'Its output goes HIGH when something warm moves.', pwr: ['VCC', 'GND', 4.5], ctl: [{ k: 'move', label: 'Motion', toggle: ['None', 'Moving'], def: 0 }]
  },
  /* ---------- Outputs ---------- */
  buz: {
    name: 'Buzzer', cat: 'Motors', ref: 'BZ', pins: [['+', 0, 0], ['−', 3, 0]], body: [-.6, -4.2, 3.6, -.45], tags: 'sound speaker tone piezo alarm', about: 'Makes a sound. Use tone() for notes.'
  },
  servo: {
    name: 'Servo motor', cat: 'Motors', big: 1, ref: 'M', pins: [['GND', 2, 0], ['V+', 3, 0], ['SIG', 4, 0]], body: [0, 2.4, 9, 8], tags: 'sg90 angle arm', about: 'Turns to the angle you ask for, 0 to 180°.', pwr: ['V+', 'GND', 4]
  },
  motor: {
    name: 'DC motor', cat: 'Motors', big: 1, ref: 'M', pins: [['+', 3, 0], ['−', 4, 0]], body: [0, 1, 8, 8.5], tags: 'fan spin wheel', about: 'Spins. It needs more current than a pin can give, so use a transistor.'
  },
  lcd: {
    name: 'LCD 16x2 (I2C)', cat: 'Displays', big: 1, ref: 'DS', pins: [['GND', 2, 0], ['VCC', 3, 0], ['SDA', 4, 0], ['SCL', 5, 0]], body: [0, .6, 31, 13], tags: 'display screen text liquidcrystal', about: 'Shows two lines of 16 characters. Address 0x27.', pwr: ['VCC', 'GND', 4.5]
  },
  seg: {
    name: '7-segment display', cat: 'Displays', ref: 'DS', pins: [['g', 0, 0], ['f', 1, 0], ['K1', 2, 0], ['a', 3, 0], ['b', 4, 0], ['e', 0, 6], ['d', 1, 6], ['K2', 2, 6], ['c', 3, 6], ['dp', 4, 6]], body: [-.5, .4, 4.5, 5.6], tags: 'number digit counter', about: 'Shows a digit. With a common cathode the K legs go to GND, with a common anode they go to 5 V. Each segment needs a resistor.', vals: { label: 'Type', opts: ['Common cathode', 'Common anode'], def: 'Common cathode' }
  },
  /* ---------- Chips ---------- */
  ic: {
    name: 'Logic gate chip', cat: 'Chips', ref: 'U', pins: dip(14), body: [-.5, .4, 6.5, 2.6], tags: 'and or not nand nor xor xnor 74hc 74ls 7400 7402 7404 7408 7410 7411 7414 7420 7421 7427 7432 7486 7266 digital schmitt', about: 'Four or six logic gates. Pin 14 is 5 V and pin 7 is GND.', vals: { label: 'Gate', opts: Object.keys(GATES).sort(), fmt: v => v + ' ' + GATES[v][0], def: '7408' }
  },
  ne555: {
    name: '555 timer', cat: 'Chips', ref: 'U', pins: dip(8, ['GND', 'TRIG', 'OUT', 'RST', 'CTL', 'THR', 'DIS', 'VCC']), body: [-.5, .4, 3.5, 2.6], tags: 'ne555 oscillator blink clock pulse', about: 'Makes pulses and delays without any code.'
  }
};
/* Pins that behave the same either way round, used when checking a student's circuit */
const SWAP = { res: [['1', '2']], load: [['1', '2']], ldr: [['1', '2']], tr: [['AC1', 'AC2']], btn: [['L1', 'R1'], ['L2', 'R2']] };
const nice = q => {
  const { p, n } = q, d = DEF[p.t];
  if (d.brain) { const s = pinWord(p.t, n), i = d.mcu.io.indexOf(n); return s + (n === '5V' && s !== '5V' ? d.mcu.no5 ? ' (not connected)' : ' (5 V)' : n === '3V3' && s !== '3V3' ? ' (3.3 V)' : i >= 0 && d.mcu.pwm.has(i) ? ' (PWM)' : i >= 0 && d.mcu.dac?.includes(i) ? ' (DAC)' : '') }
  if (p.t === 'bb') return /^[tb][np]/.test(n) ? (n[0] === 't' ? 'top ' : 'bottom ') + (n[1] === 'n' ? '− rail' : '+ rail') : n;
  if (p.t === 'btn') return 'Button ' + (n[0] === 'L' ? 'left' : 'right') + ' side';
  if (p.t === 'dio') return n === 'A' ? 'Diode + leg' : 'Diode striped leg';
  if (p.t === 'res' || p.t === 'load' || p.t === 'ldr') return d.name + ' leg';
  if (p.t === 'ic') return p.v + ' pin ' + n + (n === '14' ? ' (VCC)' : n === '7' ? ' (GND)' : (g => g ? ' (output)' : ' (input)')(gatePins(p.v).some(g => g[0] === +n)));
  if (p.t === 'pot') return n === 'W' ? 'Potentiometer middle leg' : 'Potentiometer outer leg';
  if (p.t === 'seg' && p.v === 'Common anode') return d.name + ' ' + n.replace(/^K\d/, 'shared leg (5 V)');
  return d.name.replace(' (I2C)', '') + ' ' + n.replace(/^K\d/, 'K (GND)');
};
const newPart = (t, x, y, id) => { const d = DEF[t], p = { id, t, x, y, r: 0 }; if (d.vals) p.v = d.vals.def; p.c = {}; for (const c of d.ctl || []) p.c[c.k] = c.def; return p };
