/* WireItUp — plug-in modules: sensors, displays, motor drivers and a few extra parts. Everything about a module is in its entry here:
     pins, body, about   as in parts.js. Boards sit on the mat, with their pins in a row along the top edge
     pwr, opt, one       supply pins and lowest voltage, pins that may stay open, and pins of which one is enough
     net(n)              what it does electrically. n has R (resistor), out (a voltage against GND), D (LED) and K (something that switches)
     mark, sheets, live  what is printed on it, printed or lit surfaces higher up, and glowing details for the 2D view
     d3(p, g, n, A)      moving pieces in the 3D view
     state(p, s)         what it shows right now. s has c (the circuit), sk (the running sketch) and bd (the Uno's pins)
     clock(p, bd)        for parts that react to every change of a pin
     play(p, x, y, on)   using it with the mouse while the circuit runs
     demo                an example: which Uno pins it uses, and a sketch. {OUT} in the sketch becomes the pin that OUT was wired to
   Its picture and 3D model come from models/parts_mods.py, and its Arduino library, if it has one, from libs.js. */
'use strict';
/* 5 × 7 dot characters for the LCD, five columns each, from a space to ~ */
const DOTS = (h => range(95).map(i => range(5).map(k => parseInt(h.substr((i * 5 + k) * 2, 2), 16))))('000000000000005f00000007000700147f147f14242a7f2a12231308646236495522500005030000001c2241000041221c00082a1c2a0808083e080800503000000808080808006060000020100804023e5149453e00427f400042615149462141454b311814127f1027454545393c4a49493001710905033649494936064949291e003636000000563600000008142241141414141441221408000201510906324979413e7e1111117e7f494949363e414141227f4141221c7f494949417f090901013e414151327f0808087f00417f41002040413f017f081422417f404040407f0204027f7f0408107f3e4141413e7f090909063e4151215e7f09192946464949493101017f01013f4040403f1f2040201f7f2018207f63140814630304780403615149454300007f4141020408102041417f000004020102044040404040000102040020545454787f484444383844444420384444487f3854545418087e090102081454543c7f0804047800447d40002040443d00007f10284400417f40007c041804787c0804047838444444387c14141408081414187c7c080404084854545420043f4440203c4040207c1c2040201c3c4030403c44281028440c5050503c4464544c44000836410000007f0000004136080008082a1c08');
const MOD = {};
const topNames = (t, y = 34) => DEF[t].pins.filter(q => q[2] === 0).map(([n, x]) => label(x * P, y, n.replace(/^(GND|RST)\d/, '$1'), 6.3)).join('');
const badge = (x, y, s) => { const w = String(s).length * 5.4 + 10; return `<rect x="${x - w / 2}" y="${y - 11.5}" width="${w}" height="16" rx="3" fill="#0d1a2c" opacity=".85"/>` + label(x, y, s, 10) };
const chipLed = (x, y, c, on) => on ? `<circle cx="${x * P}" cy="${y * P}" r="13" fill="url(#glow-${c})"/><rect x="${x * P - 4}" y="${y * P - 2.4}" width="8" height="4.8" rx="1" fill="#fff" opacity=".92"/>` : '';
const slider = (k, name, def, unit = '%', min = 0, max = 100) => ({ k, label: name, min, max, step: 1, unit, def }), LIMIT = slider('lim', 'Trigger level', 50);
const row = (names, x0) => names.split(' ').map((n, i) => [n, x0 + i, 0]);
const i2cOK = (p, s) => { const u = uno(); return !!u && s.c.f(p.id + ':SDA') === s.c.f(u.id + ':A4') && s.c.f(p.id + ':SCL') === s.c.f(u.id + ':A5') };
/* The object in the sketch that talks to this module, matched by the pins it uses */
const device = (s, kind, pins) => s.sk?.devs.find(o => o.kind === kind && pins(o).every(([n, key]) => n >= 0 && n < 20 && s.bd.net(n) === s.c.f(key)));
const setup = (io, more = '') => `void setup() {\n  Serial.begin(9600);\n${io}}\n${more}`;

/* Sensor boards with a comparator: AO follows the reading, DO switches at the trigger level */
const analogBoard = (o, volts, high, k) => ({ pwr: ['VCC', 'GND', 3], opt: [], one: ['DO', 'AO'], net: n => { const hot = () => n.p.c[k] > n.p.c.lim; n.R('VCC', 'GND', 1500); n.out('AO', () => volts(n.p.c[k] / 100), 500); n.out('DO', () => hot() === high ? 5 : 0, 500) }, ...o, hot: p => p.c[k] > p.c.lim });

MOD.soil = {
  name: 'Soil moisture sensor', cat: 'Sensors', pins: row('GND VCC AO', 1), body: [0, .6, 4, 15.8], tags: 'plant water garden capacitive humidity earth', about: 'Push it into soil. Its AO voltage falls as the soil gets wetter.', pwr: ['VCC', 'GND', 3], ctl: [slider('wet', 'Moisture', 40)],
  net: n => { n.R('VCC', 'GND', 1000); n.out('AO', () => 2.95 - 1.55 * n.p.c.wet / 100, 500) }, mark: p => topNames('soil') + '<path d="M0 104H64" stroke="#fff" stroke-width="1.2" stroke-dasharray="4 3"/>' + label(32, 98, 'soil line', 6.5) + `<g transform="translate(35 182) rotate(-90)">${label(0, 0, 'SOIL MOISTURE', 9)}</g>`, live: p => badge(32, 124, p.c.wet + '%'),
  demo: { w: { VCC: '5V', GND: 'GND', AO: 'A0' }, code: `const int sensor = {AO};\n\n${setup('')}\nvoid loop() {\n  int reading = analogRead(sensor);\n  int percent = map(reading, 604, 286, 0, 100);\n  Serial.print("Moisture: ");\n  Serial.print(percent);\n  Serial.println("%");\n  if (percent < 30) Serial.println("Time to water the plant!");\n  delay(1000);\n}\n` }
};
MOD.water = {
  name: 'Water level sensor', cat: 'Sensors', pins: row('S VCC GND', 1), body: [0, .6, 4, 13.4], tags: 'rain liquid tank flood', about: 'The more of its silver lines are under water, the higher the voltage on S.', pwr: ['VCC', 'GND', 3], ctl: [slider('wet', 'Water level', 30)],
  net: n => { n.R('VCC', 'GND', 3000); n.out('S', () => n.p.c.wet ? .7 + 2.6 * n.p.c.wet / 100 : 0, 500) }, mark: () => topNames('water'), live: p => { const y = 207 - 126 * p.c.wet / 100; return (p.c.wet ? `<path d="M-6 ${y}q9 -4 19 0t19 0t19 0t19 0V207H-6z" fill="#3f8fe0" opacity=".42"/><path d="M-6 ${y}q9 -4 19 0t19 0t19 0t19 0" fill="none" stroke="#bfe0ff" stroke-width="1.4"/>` : '') + badge(32, 74, p.c.wet + '%') },
  demo: { w: { VCC: '5V', GND: 'GND', S: 'A0' }, code: `const int sensor = {S};\n\n${setup('')}\nvoid loop() {\n  int level = analogRead(sensor);\n  Serial.println(level);\n  if (level > 500) Serial.println("The tank is almost full!");\n  delay(500);\n}\n` }
};
MOD.gas = analogBoard({
  name: 'Gas and smoke sensor', cat: 'Sensors', pins: row('VCC GND DO AO', 2), body: [0, .6, 8, 11], tags: 'mq2 mq-2 fire alarm lpg air quality', about: 'AO rises with gas or smoke. DO goes LOW when it passes the trigger level.', ctl: [slider('gas', 'Gas or smoke', 15), LIMIT],
  mark: () => topNames('gas') + label(20, 128, 'MQ-2', 8) + label(19, 62, 'PWR', 6) + label(109, 62, 'GAS', 6), live: (p, l) => chipLed(1.2, 3.1, 'green', l.on) + chipLed(6.8, 3.1, 'red', l.hot) + badge(64, 134, p.c.gas + '%'),
  demo: { w: { VCC: '5V', GND: 'GND', AO: 'A0', DO: 'D2' }, code: `const int level = {AO}, alarm = {DO};\n\n${setup('  pinMode(alarm, INPUT);\n')}\nvoid loop() {\n  Serial.print("Gas: ");\n  Serial.print(analogRead(level));\n  // DO goes LOW when there is too much gas\n  if (digitalRead(alarm) == LOW) Serial.print("  DANGER!");\n  Serial.println();\n  delay(500);\n}\n` }
}, x => .4 + 4.2 * x, false, 'gas');
MOD.flame = analogBoard({
  name: 'Flame sensor', cat: 'Sensors', pins: row('VCC GND DO AO', 1), body: [0, .6, 5, 10.2], tags: 'fire infrared ky-026', about: 'Sees the infrared light of a flame. AO falls, and DO goes LOW past the trigger level.', ctl: [slider('fire', 'Flame', 0), LIMIT],
  mark: () => topNames('flame'), live: (p, l) => chipLed(1, 2.75, 'green', l.on) + chipLed(4, 2.75, 'red', l.hot) + (p.c.fire > 4 ? `<g transform="translate(40 ${180 + 6 * (1 - p.c.fire / 100)}) scale(${(.35 + p.c.fire / 130).toFixed(2)})"><path d="M0 34C-17 34 -22 20 -14 8C-9 1 -8 -5 -9 -13C1 -9 5 -2 5 4C8 2 9 -1 9 -5C17 4 23 34 0 34z" fill="#ff8a1c"/><path d="M0 34C-9 34 -11 25 -6 17C-2 11 -1 8 -1 4C7 11 12 34 0 34z" fill="#ffe05a"/></g>` : ''),
  demo: { w: { VCC: '5V', GND: 'GND', AO: 'A0', DO: 'D2' }, code: `const int light = {AO}, fire = {DO};\n\n${setup('  pinMode(fire, INPUT);\n')}\nvoid loop() {\n  Serial.print(analogRead(light));\n  if (digitalRead(fire) == LOW) Serial.print("  Fire!");\n  Serial.println();\n  delay(300);\n}\n` }
}, x => 4.8 - 4.5 * x, false, 'fire');
MOD.sound = analogBoard({
  name: 'Sound sensor', cat: 'Sensors', pins: row('VCC GND DO AO', 1), body: [0, .6, 5, 9.6], tags: 'microphone clap noise ky-038 ky-037', about: 'Hears how loud it is. AO rises with the noise, and DO goes HIGH past the trigger level.', ctl: [slider('loud', 'Loudness', 20), LIMIT],
  mark: () => topNames('sound'), live: (p, l) => chipLed(1, 2.75, 'green', l.on) + chipLed(4, 2.75, 'red', l.hot) + (p.c.loud > 8 ? [1, 2, 3].filter(k => p.c.loud > k * 25 - 20).map(k => `<path d="M${40 - 18 - k * 7} ${126 - 9 - k * 5}q${-6 - k} ${9 + k * 5} 0 ${18 + k * 10}M${40 + 18 + k * 7} ${126 - 9 - k * 5}q${6 + k} ${9 + k * 5} 0 ${18 + k * 10}" fill="none" stroke="${HI}" stroke-width="2" stroke-linecap="round"/>`).join('') : ''),
  demo: { w: { VCC: '5V', GND: 'GND', AO: 'A0', DO: 'D2' }, code: `// Make a loud noise (move the Loudness slider) to turn the light on or off\nconst int ear = {DO}, led = 13;\nbool on = false, before = false;\n\nvoid setup() {\n  pinMode(ear, INPUT);\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  bool loud = digitalRead(ear);\n  if (loud && !before) {\n    on = !on;\n    digitalWrite(led, on);\n  }\n  before = loud;\n  delay(20);\n}\n` }
}, x => .3 + 4.4 * x, true, 'loud');
MOD.irs = {
  name: 'Obstacle sensor', cat: 'Sensors', pins: row('VCC GND OUT', 1), body: [0, .6, 4, 9.9], tags: 'infrared ir line follower robot fc-51 proximity', about: 'Shines infrared light and looks for it bouncing back. OUT goes LOW when something is close.', pwr: ['VCC', 'GND', 3], ctl: [{ k: 'near', label: 'In front', toggle: ['Nothing', 'Object'], def: 0 }],
  net: n => { n.R('VCC', 'GND', 250); n.out('OUT', () => n.p.c.near ? 0 : 5, 500) }, mark: () => topNames('irs'), live: (p, l) => chipLed(.9, 2.75, 'green', l.on) + chipLed(3.1, 2.75, 'red', l.on && p.c.near) + (p.c.near ? `<rect x="-6" y="172" width="76" height="12" rx="2" fill="#8d6a43" stroke="#5f452a"/>` + (l.on ? '<path d="M17 162l7 8M47 162l-7 8" stroke="#ff5a4c" stroke-width="1.6" stroke-dasharray="2.5 2"/>' : '') : ''),
  demo: { w: { VCC: '5V', GND: 'GND', OUT: 'D2' }, code: `const int eye = {OUT}, led = 13;\n\nvoid setup() {\n  pinMode(eye, INPUT);\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  // LOW means that something is in front\n  digitalWrite(led, digitalRead(eye) == LOW);\n}\n` }
};
MOD.touch = {
  name: 'Touch sensor', cat: 'Controls', pins: row('VCC SIG GND', 1), body: [0, .6, 4, 6.4], tags: 'ttp223 button finger capacitive', about: 'A button without moving parts. SIG is HIGH while you touch the gold pad.', pwr: ['VCC', 'GND', 2], press: 1, net: n => { n.R('VCC', 'GND', 5e4); n.out('SIG', () => n.down() ? 5 : 0, 500) },
  mark: () => topNames('touch') + label(32, 99.5, 'TOUCH', 6), live: (p, l) => l.down ? '<circle cx="32" cy="72" r="30" fill="url(#glow-white)"/><circle cx="32" cy="72" r="17" fill="#000" opacity=".28"/>' : '', play: (p, x, y, on) => { if (on && Math.hypot(x - 2, y - 4.5) > 1.7 && !pressed.has(p.id)) return false; on ? pressed.add(p.id) : pressed.delete(p.id) },
  demo: { w: { VCC: '5V', GND: 'GND', SIG: 'D2' }, code: `const int pad = {SIG}, led = 13;\n\nvoid setup() {\n  pinMode(pad, INPUT);\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(led, digitalRead(pad));\n}\n` }
};
MOD.joy = {
  name: 'Joystick', cat: 'Controls', pins: row('GND +5V VRx VRy SW', 2), body: [0, .6, 8, 10.4], tags: 'thumb stick game controller ky-023 analog', about: 'Two knobs and a button in one. Drag the stick while the circuit runs, or press it.', pwr: ['+5V', 'GND', 3], opt: ['SW', 'VRx', 'VRy'], ctl: [slider('x', 'Left to right', 50), slider('y', 'Up to down', 50)],
  net: n => { for (const [k, v] of [['VRx', 'x'], ['VRy', 'y']]) { const a = Math.min(.999, Math.max(.001, n.p.c[v] / 100)); n.R('+5V', k, 1e4 * (1 - a)); n.R(k, 'GND', 1e4 * a) } n.R('SW', 'GND', n.down() ? 1 : 1e9) }, mark: () => topNames('joy'),
  live: (p, l) => `<g transform="translate(${(p.c.x - 50) * .32} ${(p.c.y - 50) * .32})"><circle cx="66" cy="101" r="31" fill="#000" opacity=".3"/><g transform="translate(64 97.6) scale(${l.down ? .93 : 1}) translate(-64 -97.6)">${pic('joy-cap')}</g></g>`,
  d3: (p, g, n, A) => { const k = A.pivot(n.cap, 4, 2.6, 6.1); A.move(() => { k.rotation.z = -(p.c.x - 50) * .0085; k.rotation.x = (p.c.y - 50) * .0085; k.position.y = pressed.has(p.id) ? 2.45 : 2.6 }) },
  play: (p, x, y, on, first) => { const dx = x - 4, dy = y - 6.1; if (first) { if (Math.hypot(dx, dy) > 2.6) return false; p.hold = [x, y]; pressed.add(p.id); return } if (!on) { pressed.delete(p.id); p.c.x = p.c.y = 50; delete p.hold; return } const mx = x - p.hold[0], my = y - p.hold[1], r = Math.hypot(mx, my); if (r > .3) pressed.delete(p.id); const k = r > 1.8 ? 1.8 / r : 1; p.c.x = Math.round(50 + mx * k / 1.8 * 50); p.c.y = Math.round(50 + my * k / 1.8 * 50) },
  demo: { w: { '+5V': '5V', GND: 'GND', VRx: 'A0', VRy: 'A1', SW: 'D2' }, code: `// Power on, then drag the stick with the mouse\nconst int xPin = {VRx}, yPin = {VRy}, button = {SW};\n\n${setup('  pinMode(button, INPUT_PULLUP);\n')}\nvoid loop() {\n  Serial.print("x ");\n  Serial.print(analogRead(xPin));\n  Serial.print("  y ");\n  Serial.print(analogRead(yPin));\n  if (digitalRead(button) == LOW) Serial.print("  pressed");\n  Serial.println();\n  delay(200);\n}\n` }
};
const KEYS = [...'123A456B789C*0#D'], keyBox = i => [.95 + (i & 3) * 2.87, 2.75 + (i >> 2) * 2.9];
MOD.keypad = {
  name: 'Keypad 4x4', cat: 'Controls', pins: row('R1 R2 R3 R4 C1 C2 C3 C4', 3), body: [0, .6, 13, 14.5], tags: 'buttons numbers password code lock matrix', about: '16 buttons on 8 pins. Each key joins one row to one column. Click the keys while the circuit runs.',
  net: () => { }, join: (p, k, join, press) => { if (press !== true) for (let i = 0; i < 16; i++) if (press.has(p.id + ':' + i)) join(k('R' + ((i >> 2) + 1)), k('C' + ((i & 3) + 1))) }, box: [['R1', 'R2', 'R3', 'R4'], ['C1', 'C2', 'C3', 'C4']], mark: () => topNames('keypad', 33.5),
  sheets: [{ x: .9, y: 2.7, w: 11.3, h: 11.4, z: 1.632, svg: p => KEYS.map((s, i) => { const [x, y] = keyBox(i), on = sim.on && pressed.has(p.id + ':' + i); return (on ? `<rect x="${x * P}" y="${y * P}" width="40" height="40" rx="5" fill="#000" opacity=".34"/>` : '') + label(x * P + 20, y * P + 27.5, s, 21, (i & 3) === 3 || i === 12 || i === 14 ? '#fff' : INK) }).join(''), live: 1 }],
  play: (p, x, y, on, first) => { if (!on) { for (const k of [...pressed]) if (k.startsWith(p.id + ':')) pressed.delete(k); return } if (!first) return; const i = KEYS.findIndex((_, i) => { const [a, b] = keyBox(i); return x >= a && x <= a + 2.5 && y >= b && y <= b + 2.5 }); if (i < 0) return false; pressed.add(p.id + ':' + i) },
  demo: { w: { R1: 'D9', R2: 'D8', R3: 'D7', R4: 'D6', C1: 'D5', C2: 'D4', C3: 'D3', C4: 'D2' }, code: `#include <Keypad.h>\n\nconst byte ROWS = 4, COLS = 4;\nchar keys[ROWS][COLS] = {\n  {'1', '2', '3', 'A'},\n  {'4', '5', '6', 'B'},\n  {'7', '8', '9', 'C'},\n  {'*', '0', '#', 'D'}\n};\nbyte rowPins[ROWS] = {{R1}, {R2}, {R3}, {R4}};\nbyte colPins[COLS] = {{C1}, {C2}, {C3}, {C4}};\nKeypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);\n\nvoid setup() {\n  Serial.begin(9600);\n  Serial.println("Click a key on the keypad");\n}\n\nvoid loop() {\n  char key = keypad.getKey();\n  if (key) Serial.println(key);\n}\n` }
};
MOD.tilt = {
  name: 'Tilt switch', cat: 'Controls', big: 0, pins: [['1', 0, 0], ['2', 1, 0]], body: [-.5, -3, 1.5, -.4], tags: 'ball angle shake sw-520d', about: 'A small ball inside joins the two legs while it stands upright.', ctl: [{ k: 'over', label: 'Position', toggle: ['Upright', 'Tilted'], def: 0 }], two: ['1', '2'], sym: 'btn', swap: [['1', '2']],
  net: n => n.R('1', '2', n.p.c.over ? 1e9 : 1), live: p => p.c.over ? tag(p, 8, -56, 'Tilted') : '', d3: (p, g, n, A) => { const k = A.pivot(n.body, .5, 0, 0); A.move(() => { k.rotation.z = p.c.over ? -.5 : 0 }) },
  demo: { w: { 1: 'D2', 2: 'GND' }, code: `const int tilt = {1}, led = 13;\n\nvoid setup() {\n  pinMode(tilt, INPUT_PULLUP);  // HIGH when the switch is open\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(led, digitalRead(tilt));\n}\n` }
};
MOD.fsr = {
  name: 'Pressure sensor', cat: 'Sensors', big: 0, pins: [['1', 0, 0], ['2', 1, 0]], body: [-1.3, -5.7, 2.3, -.4], tags: 'force weight fsr squeeze touch pad', about: 'The harder you press the pad, the lower its resistance.', ctl: [slider('push', 'Pressure', 0)], two: ['1', '2'], sym: 'res', swap: [['1', '2']],
  net: n => n.R('1', '2', 1e6 * Math.pow(1 / 1000, n.p.c.push / 100), { main: 1 }), live: p => p.c.push ? `<circle cx="8" cy="-62.4" r="${(8 + p.c.push * .16).toFixed(1)}" fill="${HI}" opacity="${(.2 + p.c.push / 220).toFixed(2)}"/>` : '',
  demo: { w: { 1: 'A0', 2: 'GND' }, code: `const int pad = {1};\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(pad, INPUT_PULLUP);  // the Uno's own resistor completes the divider\n}\n\nvoid loop() {\n  int push = 1023 - analogRead(pad);  // bigger means harder\n  Serial.println(push);\n  delay(200);\n}\n` }
};

/* ---------- Displays ---------- */
MOD.oled = {
  name: 'OLED display', cat: 'Displays', pins: row('GND VCC SCL SDA', 4), body: [0, .6, 11, 11.4], tags: 'ssd1306 screen graphics i2c 128x64', about: 'A sharp little screen, 128 by 64 dots, for text and drawings. Address 0x3C.', pwr: ['VCC', 'GND', 3], i2c: 1, net: n => { n.R('VCC', 'GND', 400); n.R('VCC', 'SDA', 1e4); n.R('VCC', 'SCL', 1e4) }, mark: () => topNames('oled'),
  sheets: [{ x: .7, y: 3.2, w: 9.6, h: 4.8, z: 1.52, k: 5, glow: 1, svg: (p, l) => l.oled ? `<path transform="translate(11.2 51.2)" d="${l.oled}" fill="${'#bfe6ff'}"/>` : '' }],
  state: (p, s) => { if (!s.c.powered(p) || !i2cOK(p, s)) return {}; const o = s.sk?.devs.find(o => o.kind === 'oled' && o.ready); return o ? { oled: o.path ?? (o.path = oledPath(o)) } : {} },
  demo: { w: { VCC: '5V', GND: 'GND', SCL: 'A5', SDA: 'A4' }, code: `#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\nint x = 10, y = 30, dx = 3, dy = 2;\n\nvoid setup() {\n  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n  display.setTextColor(SSD1306_WHITE);\n}\n\nvoid loop() {\n  display.clearDisplay();\n  display.setTextSize(2);\n  display.setCursor(10, 0);\n  display.print("WireItUp");\n  display.drawRect(0, 18, 128, 46, SSD1306_WHITE);\n  display.fillCircle(x, y, 5, SSD1306_WHITE);\n  display.display();\n  x += dx;\n  y += dy;\n  if (x < 7 || x > 120) dx = -dx;\n  if (y < 25 || y > 56) dy = -dy;\n  delay(30);\n}\n` }
};
/* Lit dots as one path, joined into runs */
function oledPath(o) { let d = ''; const z = 1.2; for (let y = 0; y < o.h; y++)for (let x = 0; x < o.w; x++) if (o.shown[y * o.w + x] ^ o.inv) { let n = 1; while (x + n < o.w && o.shown[y * o.w + x + n] ^ o.inv) n++; d += `M${+(x * z).toFixed(1)} ${+(y * z).toFixed(1)}h${+(n * z).toFixed(1)}v1.22h${-+(n * z).toFixed(1)}z`; x += n } return d }
const digit4 = (seg, i, colon) => `<g transform="translate(${15 + i * 45 + (i > 1 ? 9 : 0)} 41) scale(.7 .8) skewX(-5)">${SEG.map((d, k) => `<path d="${d}" fill="${seg >> k & 1 ? '#ff5a4c' : '#6b6664'}" opacity="${seg >> k & 1 ? 1 : .45}"/>`).join('')}</g>` + (i === 1 ? [66, 88].map(y => `<circle cx="105" cy="${y}" r="3.2" fill="${colon ? '#ff5a4c' : '#6b6664'}" opacity="${colon ? 1 : .45}"/>`).join('') : '');
MOD.tm = {
  name: '4-digit display', cat: 'Displays', pins: row('CLK DIO VCC GND', 5), body: [0, .6, 13, 8], tags: 'tm1637 clock number timer 7-segment counter', about: 'Four red digits with a colon, on only two signal wires.', pwr: ['VCC', 'GND', 3], net: n => { n.R('VCC', 'GND', 250); n.R('VCC', 'CLK', 1e4); n.R('VCC', 'DIO', 1e4) }, mark: () => topNames('tm'),
  sheets: [{ x: .5, y: 2.55, w: 12, h: 4.95, z: 3.53, k: 5, glow: 1, svg: (p, l) => { const s = l.tm || []; return [0, 1, 2, 3].map(i => digit4(s[i] || 0, i, s[1] & 128)).join('') } }],
  state: (p, s) => { if (!s.c.powered(p)) return {}; const o = device(s, 'tm', o => [[o.clk, p.id + ':CLK'], [o.dio, p.id + ':DIO']]); return { tm: o && o.lit ? o.seg : [] } },
  demo: { w: { VCC: '5V', GND: 'GND', CLK: 'D2', DIO: 'D3' }, code: `#include <TM1637Display.h>\n\nTM1637Display display({CLK}, {DIO});\n\nvoid setup() {\n  display.setBrightness(5);\n}\n\nvoid loop() {\n  // minutes and seconds since the start, with the colon on\n  int seconds = millis() / 1000;\n  display.showNumberDecEx(seconds / 60 * 100 + seconds % 60, 0b01000000, true);\n  delay(100);\n}\n` }
};
MOD.matrix = {
  name: 'LED matrix 8x8', cat: 'Displays', pins: row('VCC GND DIN CS CLK', 4), body: [0, .6, 12, 14.6], tags: 'max7219 dots grid pixels animation smiley', about: '64 red LEDs in a square, for icons and simple animations. A chip inside does the hard work.', pwr: ['VCC', 'GND', 4], net: n => n.R('VCC', 'GND', 60), mark: () => topNames('matrix'),
  sheets: [{ x: .05, y: 2.6, w: 11.9, h: 11.9, z: 3.42, k: 4, glow: 1, svg: (p, l) => { let d = '', off = ''; for (let r = 0; r < 8; r++)for (let c = 0; c < 8; c++) { const x = (.81 + c * 1.483) * P, y = (3.36 + r * 1.483) * P; if (l.dots && l.dots[r] >> (7 - c) & 1) d += `<circle cx="${x}" cy="${y}" r="12.5" fill="#ff3b2a" opacity=".28"/><circle cx="${x}" cy="${y}" r="9" fill="#ff4a38"/><circle cx="${x}" cy="${y}" r="4.5" fill="#ffc2b8"/>`; else if (l.d3) off += `<circle cx="${x}" cy="${y}" r="9" fill="#8f8a83"/>` } return off + d } }],
  state: (p, s) => { if (!s.c.powered(p)) return {}; const o = device(s, 'matrix', o => [[o.din, p.id + ':DIN'], [o.clk, p.id + ':CLK'], [o.cs, p.id + ':CS']]); return o && o.awake ? { dots: o.rows } : {} },
  demo: { w: { VCC: '5V', GND: 'GND', DIN: 'D12', CS: 'D10', CLK: 'D11' }, code: `#include <LedControl.h>\n\nLedControl lc = LedControl({DIN}, {CLK}, {CS}, 1);\n\nbyte smile[8] = {B00111100, B01000010, B10100101, B10000001, B10100101, B10011001, B01000010, B00111100};\nbyte heart[8] = {B01100110, B11111111, B11111111, B11111111, B01111110, B00111100, B00011000, B00000000};\n\nvoid show(byte picture[]) {\n  for (int row = 0; row < 8; row++) lc.setRow(0, row, picture[row]);\n}\n\nvoid setup() {\n  lc.shutdown(0, false);  // wake it up\n  lc.setIntensity(0, 8);\n  lc.clearDisplay(0);\n}\n\nvoid loop() {\n  show(smile);\n  delay(1000);\n  show(heart);\n  delay(1000);\n}\n` }
};
const TL = [['red', 4.4, '#ff4a3a'], ['yellow', 8, '#ffd23f'], ['green', 11.6, '#3dff7c']];
MOD.traffic = {
  name: 'Traffic light module', cat: 'Displays', pins: row('GND R Y G', 1), body: [0, .6, 5, 14.2], tags: 'led red yellow green stoplight', about: 'Three LEDs with their resistors already built in. Each one lights when its pin is HIGH.', opt: ['R', 'Y', 'G'], net: n => ['R', 'Y', 'G'].forEach((k, i) => { n.R(k, '_' + k, 220); n.D('_' + k, 'GND', [2, 2, 2.1][i]) }),
  mark: () => topNames('traffic'), live: (p, l) => TL.map(([c, y, hex], i) => { const b = bright(l.all?.[i]); return b > .02 ? lamp(40, y * P, 52, c, b) + `<circle cx="40" cy="${y * P}" r="22" fill="${hex}" opacity="${(.75 * b).toFixed(2)}"/><circle cx="40" cy="${y * P}" r="15" fill="url(#core)" opacity="${b.toFixed(2)}"/>` : '' }).join(''),
  d3: (p, g, n, A) => TL.forEach(([, y, hex], i) => { const s = A.shine(g, 2.5, 3.2, y, 6, hex), c = A.shine(g, 2.5, 3, y, 2.6); A.move(() => { const b = bright(A.live(p).all?.[i]); s.material.opacity = b * .7; c.material.opacity = b * .8 }) }),
  demo: { w: { GND: 'GND', R: 'D4', Y: 'D3', G: 'D2' }, code: `const int red = {R}, yellow = {Y}, green = {G};\n\nvoid light(int r, int y, int g, int ms) {\n  digitalWrite(red, r);\n  digitalWrite(yellow, y);\n  digitalWrite(green, g);\n  delay(ms);\n}\n\nvoid setup() {\n  pinMode(red, OUTPUT);\n  pinMode(yellow, OUTPUT);\n  pinMode(green, OUTPUT);\n}\n\nvoid loop() {\n  light(1, 0, 0, 3000);\n  light(0, 0, 1, 3000);\n  light(0, 1, 0, 1000);\n}\n` }
};
const pixX = i => (1.85 + i * 2.04) * P;
MOD.neo = {
  name: 'RGB LED strip', cat: 'Displays', pins: row('GND VCC DIN', 1), body: [0, .6, 18, 5.6], tags: 'neopixel ws2812 rainbow colour light addressable', about: 'Eight LEDs that can each be any colour, all from one pin.', pwr: ['VCC', 'GND', 3.5], net: n => { n.R('VCC', 'GND', 100); n.R('DIN', 'GND', 1e5) }, mark: () => topNames('neo'),
  sheets: [{ x: 0, y: 1.2, w: 18, h: 4.8, z: 1.56, k: 3, glow: 1, svg: (p, l) => range(8).map(i => { const c = l.px?.[i], on = c && c[0] + c[1] + c[2] > 0; if (!on) return `<circle cx="${pixX(i)}" cy="57.6" r="10" fill="#e6dfc0"/>`; const m = Math.max(...c), k = Math.pow(m / 255, .4), rgb = c.map(v => Math.round(255 * Math.pow(v / m, .6))).join(); return `<circle cx="${pixX(i)}" cy="57.6" r="19" fill="rgb(${rgb})" opacity="${(.38 * k).toFixed(2)}"/><circle cx="${pixX(i)}" cy="57.6" r="11" fill="rgb(${rgb})" opacity="${(.45 + .55 * k).toFixed(2)}"/><circle cx="${pixX(i)}" cy="57.6" r="7.5" fill="url(#core)" opacity="${(.75 * k).toFixed(2)}"/>` }).join('') }],
  state: (p, s) => s.c.powered(p) ? { px: device(s, 'neo', o => [[o.pin, p.id + ':DIN']])?.shown } : {},
  demo: { w: { VCC: '5V', GND: 'GND', DIN: 'D6' }, code: `#include <Adafruit_NeoPixel.h>\n\nAdafruit_NeoPixel strip(8, {DIN}, NEO_GRB + NEO_KHZ800);\nlong hue = 0;\n\nvoid setup() {\n  strip.begin();\n  strip.setBrightness(150);\n}\n\nvoid loop() {\n  // a rainbow that moves along the strip\n  for (int i = 0; i < 8; i++) {\n    strip.setPixelColor(i, strip.ColorHSV(hue + i * 8192L));\n  }\n  strip.show();\n  hue += 600;\n  delay(20);\n}\n` }
};

/* ---------- Motors and drivers ---------- */
MOD.relay = {
  name: 'Relay module', cat: 'Motors', pins: [...row('VCC GND IN', 3), ['NO', 2, 15], ['COM', 4, 15], ['NC', 6, 15]], body: [0, .6, 8, 14.6], tags: 'switch lamp pump high power mains', about: 'A switch that the Uno can flip, for things that need more power. IN LOW joins COM to NO. Otherwise COM is joined to NC.', pwr: ['VCC', 'GND', 4], opt: ['NO', 'COM', 'NC'], box: [['VCC', 'IN', 'GND'], ['NO', 'COM', 'NC']],
  net: n => { n.R('VCC', 'GND', 5000); n.R('VCC', 'IN', 4000); const no = n.R('COM', 'NO', 0), nc = n.R('COM', 'NC', 0); n.K(() => n.on() && n.v('IN', 'GND') < 2, s => { no.g = s ? 20 : 0; nc.g = s ? 0 : 20 }) },
  mark: () => topNames('relay') + ['NO', 'COM', 'NC'].map((s, i) => label((2 + i * 2) * P, 173.5, s, 6.2)).join('') + label(16, 60, 'PWR', 5.6) + label(112, 60, 'ON', 5.6), live: (p, l) => chipLed(1, 3, 'green', l.on) + chipLed(7, 3, 'red', l.closed),
  sheets: [{ x: 1.1, y: 3.8, w: 5.8, h: 6.7, z: 6.82, k: 5, live: 1, svg: (p, l) => label(64, 84, 'RELAY', 13) + label(64, 97, 'SRD-05VDC', 7.5) + label(64, 107, '10 A 250 V AC', 6.4) + `<rect x="30" y="${l.closed ? 122 : 122}" width="68" height="19" rx="3" fill="#0d1a2c" opacity=".8"/>` + label(64, 135.5, l.closed ? 'COM to NO' : 'COM to NC', 9.5) }],
  state: (p, s) => ({ closed: s.c.K.find(k => k.p.id === p.id)?.st === true }),
  demo: { w: { VCC: '5V', GND: 'GND', IN: 'D7' }, code: `const int relay = {IN};\n\nvoid setup() {\n  digitalWrite(relay, HIGH);  // HIGH is off for this module\n  pinMode(relay, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(relay, LOW);   // on: COM joins NO\n  delay(1000);\n  digitalWrite(relay, HIGH);  // off: COM joins NC\n  delay(1000);\n}\n` }
};
const COILS = { 1: 0, 3: 1, 2: 2, 6: 3, 4: 4, 12: 5, 8: 6, 9: 7 };
MOD.step = {
  name: 'Stepper motor', cat: 'Motors', pins: row('IN1 IN2 IN3 IN4 GND VCC', 3), body: [-.6, .6, 11.6, 17.8], tags: '28byj-48 uln2003 precise turn driver', about: 'Turns in tiny exact steps, 2048 for a full turn. Its driver board is included.', pwr: ['VCC', 'GND', 4], net: n => { n.R('VCC', 'GND', 60); for (let i = 1; i < 5; i++)n.R('IN' + i, 'GND', 1e4) },
  mark: () => topNames('step') + label(60, 99, 'ULN2003', 6.5), live: (p, l) => range(4).map(i => chipLed(1.4 + i * 1.1, 2.85, 'red', l.coils >> i & 1)).join('') + `<g transform="rotate(${(l.turn || 0).toFixed(1)} 88 180.8)">${pic('step-rotor')}</g>` + badge(88, 262, Math.round(((l.turn || 0) % 360 + 360) % 360) + '°'),
  d3: (p, g, n, A) => { const k = A.pivot(n.rotor, 5.5, 0, 11.3); A.move(() => { k.rotation.y = -(A.live(p).turn || 0) * Math.PI / 180 }) },
  clock: (p, bd) => { const m = bd.mem(p.id, () => ({ pos: 0, last: -1, coils: 0 })), pins = [1, 2, 3, 4].map(i => bd.pinOf(p.id + ':IN' + i)); return { pins, tick() { const b = pins.reduce((s, n, i) => s | (n >= 0 && bd.p[n].mode === 1 && bd.p[n].hi ? 1 << i : 0), 0), k = COILS[b]; m.coils = b; if (k === undefined || !bd.circ.powered(p)) return; if (m.last >= 0) { const d = (k - m.last + 12) % 8 - 4; if (Math.abs(d) < 4) m.pos += d } m.last = k } } },
  state: (p, s) => { const m = s.bd.mem(p.id); return m ? { turn: m.pos / 4096 * 360, coils: s.c.powered(p) ? m.coils : 0 } : {} },
  demo: { w: { VCC: '5V', GND: 'GND', IN1: 'D8', IN2: 'D9', IN3: 'D10', IN4: 'D11' }, code: `#include <Stepper.h>\n\n// 2048 steps make one full turn. The middle two pins are swapped on purpose\nStepper motor(2048, {IN1}, {IN3}, {IN2}, {IN4});\n\nvoid setup() {\n  motor.setSpeed(12);  // turns per minute\n}\n\nvoid loop() {\n  motor.step(1024);    // half a turn\n  delay(500);\n  motor.step(-1024);   // and back\n  delay(500);\n}\n` }
};
MOD.l298 = {
  name: 'Motor driver L298N', cat: 'Motors', pins: [...row('ENA IN1 IN2 IN3 IN4 ENB', 5), ...['OUT1', 'OUT2', '12V', 'GND', '5V', 'OUT3', 'OUT4'].map((n, i) => [n, 1 + i * 2, 16])], body: [0, .6, 14.6, 15.6], tags: 'h-bridge dc motor robot car speed direction', about: 'Runs two DC motors both ways, at any speed. The motors get their power from a battery on 12V.', pwr: ['12V', 'GND', 4.5], opt: ['5V', 'ENA', 'ENB', 'IN1', 'IN2', 'IN3', 'IN4', 'OUT1', 'OUT2', 'OUT3', 'OUT4'], box: [['12V', '5V', 'ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB', 'GND'], ['OUT1', 'OUT2', 'OUT3', 'OUT4']], slow: 1,
  net: n => { n.R('12V', 'GND', 1000); n.R('5V', 'GND', 1e4); n.R('ENA', '_J', 1e4); n.R('ENB', '_J', 1e4); n.out('_J', () => 5, 1000); for (const [o, i, e] of [[1, 1, 'ENA'], [2, 2, 'ENA'], [3, 3, 'ENB'], [4, 4, 'ENB']]) { n.R('IN' + i, 'GND', 1e5); const hi = n.R('12V', 'OUT' + o, 0), lo = n.R('OUT' + o, 'GND', 0); n.K(() => !n.on() || n.v(e, 'GND') < 2 ? 0 : n.v('IN' + i, 'GND') > 2 ? 1 : 2, s => { hi.g = s === 1 ? .5 : 0; lo.g = s === 2 ? .5 : 0 }) } },
  mark: () => topNames('l298') + ['OUT1', 'OUT2', '12V', 'GND', '5V', 'OUT3', 'OUT4'].map((s, i) => label((1 + i * 2) * P, 191.5, s, 6.4)).join('') + label(24, 62, 'L298N', 9), live: (p, l) => chipLed(12.6, 3.2, 'red', l.on),
  demo: { w: { GND: 'GND', ENA: 'P9', IN1: 'D8', IN2: 'D7' }, more: [{ t: 'bat', id: 'B', at: [2, 19], v: 9 }, { t: 'motor', id: 'M', at: [-10, 14] }], wires: [['12V', 'B:+'], ['GND', 'B:−'], ['OUT1', 'M:+'], ['OUT2', 'M:−']], code: `const int speed = {ENA}, forward = {IN1}, backward = {IN2};\n\nvoid drive(int power) {\n  digitalWrite(forward, power > 0);\n  digitalWrite(backward, power < 0);\n  analogWrite(speed, abs(power));\n}\n\nvoid setup() {\n  pinMode(speed, OUTPUT);\n  pinMode(forward, OUTPUT);\n  pinMode(backward, OUTPUT);\n}\n\nvoid loop() {\n  drive(255);   // full speed ahead\n  delay(2000);\n  drive(0);     // stop\n  delay(1000);\n  drive(-120);  // slowly back\n  delay(2000);\n  drive(0);\n  delay(1000);\n}\n` }
};

/* ---------- Chips ---------- */
const Q8 = range(8).map(i => 'Q' + i);
MOD.hc595 = {
  name: 'Shift register 74HC595', cat: 'Chips', big: 0, ref: 'U', pins: dip(16, ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'GND', 'Q7S', 'MR', 'SHCP', 'STCP', 'OE', 'DS', 'Q0', 'VCC']), body: [-.5, .4, 7.5, 2.6], tags: 'serial output expander more pins shiftout 595', about: 'Gives you 8 outputs from 3 pins. MR goes to 5V and OE goes to GND.', pwr: ['VCC', 'GND', 2], opt: [...Q8, 'Q7S'], slow: 1, box: [['VCC', 'DS', 'SHCP', 'STCP', 'MR', 'OE', 'GND'], [...Q8, 'Q7S']],
  net: n => { const e = [...Q8, 'Q7S'].map(q => [n.R('VCC', q, 0), n.R(q, 'GND', 0)]), m = () => n.mem() || { sh: 0, out: 0 }; for (const k of ['MR', 'OE', 'DS', 'SHCP', 'STCP']) n.R(k, 'GND', 1e7); n.K(() => { const off = !n.on() || n.v('OE', 'GND') > 2.5; return (off ? -1 : m().out) + 1 + (m().sh >> 7 & 1) * 512 }, s => { const on = (s & 511) > 0, v = (s & 511) - 1 | (s & 512 ? 256 : 0); e.forEach(([hi, lo], i) => { const live = i === 8 || on, b = v >> i & 1; hi.g = live && b ? 1 / 45 : 0; lo.g = live && !b ? 1 / 45 : 0 }) }, () => m().out + ':' + (m().sh >> 7)) },
  clock: (p, bd) => {
    const m = bd.mem(p.id, () => ({ sh: 0, out: 0, was: [0, 0] })), k = n => p.id + ':' + n, sh = bd.pinOf(k('SHCP')), st = bd.pinOf(k('STCP')), ds = bd.pinOf(k('DS')), high = n => n >= 0 && bd.p[n].mode === 1 && bd.p[n].hi ? 1 : 0, from = kind('hc595').find(q => q !== p && bd.circ.f(q.id + ':Q7S') === bd.circ.f(k('DS'))), fixed = bd.circ.f(k('DS')) === bd.circ.f(uno().id + ':5V') ? 1 : 0;
    /* look() reads the data pin of every chip before any of them shifts, so chips in a chain pass their bits along */
    return { pins: [sh, st], look() { this.bit = from ? (bd.mem(from.id)?.sh ?? 0) >> 7 & 1 : ds >= 0 ? high(ds) : fixed }, tick() { const a = high(sh), b = high(st); if ((bd.circ.at(k('MR')) || 0) < 1.5) m.sh = 0; else if (a && !m.was[0]) m.sh = (m.sh << 1 | this.bit) & 255; if (b && !m.was[1]) m.out = m.sh; m.was = [a, b] } }
  },
  mark: p => `<g ${flip(p, 57, 24)}>${label(58, 24, '74HC595', 10.5, '#c3c7cb')}${label(58, 33.5, 'SHIFT REGISTER', 6.5, '#9ba0a5')}</g>`, pic: 'dip16'
};
MOD.rtc = {
  name: 'Clock module', cat: 'Chips', pins: row('SCL SDA VCC GND', 2), body: [0, .6, 7, 13.6], tags: 'rtc real time date ds3231 ds1307 calendar', about: 'Keeps the time and date, even when the Uno is off, thanks to its coin battery.', pwr: ['VCC', 'GND', 3], i2c: 1, net: n => { n.R('VCC', 'GND', 5000); n.R('VCC', 'SDA', 4700); n.R('VCC', 'SCL', 4700) }, mark: () => topNames('rtc') + label(53, 71, 'DS3231', 6.2, '#aeb3b8') + label(84, 60, '', 6),
  demo: { w: { VCC: '5V', GND: 'GND', SCL: 'A5', SDA: 'A4' }, code: `#include <Wire.h>\n#include <RTClib.h>\n\nRTC_DS3231 rtc;\n\nvoid two(int n) {  // always print two digits\n  if (n < 10) Serial.print("0");\n  Serial.print(n);\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  if (!rtc.begin()) Serial.println("Can't find the clock. Check SDA and SCL.");\n}\n\nvoid loop() {\n  DateTime now = rtc.now();\n  Serial.print(now.year());\n  Serial.print("-");\n  two(now.month());\n  Serial.print("-");\n  two(now.day());\n  Serial.print("  ");\n  two(now.hour());\n  Serial.print(":");\n  two(now.minute());\n  Serial.print(":");\n  two(now.second());\n  Serial.println();\n  delay(1000);\n}\n` }
};

/* Turns the entries above into parts */
function register() {
  for (const t in MOD) {
    if (DEF[t]) continue;
    const d = DEF[t] = { big: 1, ref: 'U', ...MOD[t], mod: 1 }; if (!d.big) delete d.big; if (d.swap) SWAP[t] = d.swap;
    d.printed = (p, l) => (d.mark ? d.mark(p, l) : ''); d.draw = (p, l = {}) => pic(d.pic || t) + d.printed(p, l) + (d.sheets || []).map(s => s.svg(p, l)).join('') + (d.live ? d.live(p, l) : '') + (l.dead ? tag(p, (d.body[0] + d.body[2]) * P / 2, d.body[1] * P - 8, d.broken || 'Burned out') : '');
  }
}
register();
/* Examples for the parts from parts.js */
DEF.sonar.demo = { w: { VCC: '5V', GND: 'GND', TRIG: 'D7', ECHO: 'D6' }, code: `const int trig = {TRIG}, echo = {ECHO};\n\n${setup('  pinMode(trig, OUTPUT);\n  pinMode(echo, INPUT);\n')}\nvoid loop() {\n  digitalWrite(trig, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(trig, LOW);\n  long time = pulseIn(echo, HIGH);\n  Serial.print(time / 58);  // sound needs 58 millionths of a second per cm, there and back\n  Serial.println(" cm");\n  delay(300);\n}\n` };
DEF.dht.demo = { w: { VCC: '5V', GND: 'GND', DATA: 'D2' }, code: `#include <DHT.h>\n\nDHT dht({DATA}, DHT11);\n\nvoid setup() {\n  Serial.begin(9600);\n  dht.begin();\n}\n\nvoid loop() {\n  Serial.print(dht.readTemperature());\n  Serial.print(" C   ");\n  Serial.print(dht.readHumidity());\n  Serial.println(" %");\n  delay(2000);\n}\n` };
DEF.pir.demo = { w: { VCC: '5V', GND: 'GND', OUT: 'D2' }, code: `const int motion = {OUT}, led = 13;\n\nvoid setup() {\n  pinMode(motion, INPUT);\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(led, digitalRead(motion));\n}\n` };
DEF.servo.demo = { w: { 'V+': '5V', GND: 'GND', SIG: 'P9' }, code: `#include <Servo.h>\n\nServo arm;\n\nvoid setup() {\n  arm.attach({SIG});\n}\n\nvoid loop() {\n  for (int angle = 0; angle <= 180; angle++) {\n    arm.write(angle);\n    delay(10);\n  }\n  for (int angle = 180; angle >= 0; angle--) {\n    arm.write(angle);\n    delay(10);\n  }\n}\n` };
DEF.lcd.demo = { w: { VCC: '5V', GND: 'GND', SDA: 'A4', SCL: 'A5' }, code: `#include <Wire.h>\n#include <LiquidCrystal_I2C.h>\n\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.print("Hello, maker!");\n}\n\nvoid loop() {\n  lcd.setCursor(0, 1);\n  lcd.print(millis() / 1000);\n  lcd.print(" seconds");\n  delay(200);\n}\n` };
DEF.btn.play = (p, x, y, on) => { on ? pressed.add(p.id) : pressed.delete(p.id) };
