/* Checks the simulated ATmega328P and ATmega2560: a small compiled program against the circuit around it. Run: node test/chip.js
   With a folder of sketches from test/compiled, compiled to .hex files, it also checks the modules against the real Arduino
   libraries: node test/chip.js folder. The workflow in .github does that with the real Arduino tools */
const fs = require('fs'), path = require('path'), HEX = {}, dir = process.argv[2];
if (dir) for (const f of fs.readdirSync(dir)) if (f.endsWith('.hex')) HEX[f.replace(/(\.ino)?\.hex$/, '')] = fs.readFileSync(path.join(dir, f), 'utf8');
require('./load').run(`
const CHIP = ${JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures/chip.hex'), 'utf8'))}, MEGA = ${JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures/mega.hex'), 'utf8'))}, HEX = ${JSON.stringify(HEX)}, again = b => { b.circ = new Circuit({ press: pressed, pins: b.p, was: b.circ, board: b }); b.link() };
const refuses = (name, text, want) => { let got = 'nothing'; try { readHex(text) } catch (e) { got = e.message } say(got.includes(want), name, got) };
test('hex', () => {
  const h = readHex(CHIP); say(h.size > 200 && h.bytes[0] === 0x0C, 'Reads a .hex file', h.size + ' bytes'); refuses('Not a program', '# My notes', 'isn’t a compiled sketch'); refuses('A damaged file', CHIP.replace(/^(:.{20})(.)/, (m, a, b) => a + (b === '0' ? '1' : '0')), 'damaged');
  refuses('Half a file', CHIP.slice(0, CHIP.indexOf('\\n', 200)), 'end of this file'); refuses('A program for an ESP32 or an UNO R4', ':020000040800F2\\n:0400000000000020DC\\n:00000001FF', 'another kind of board'); refuses('A program without the vectors of an Uno', ':04000000AABBCCDDEE\\n:00000001FF', 'another kind of board');
});
test('run', () => {
  net({ u: 'uno', p: ['pot', 10000, { pos: 30 }], b: 'btn', r: ['res', 220], l: 'led' }, 'u:5V p:1', 'u:GND1 p:2 b:R1 l:−', 'p:W u:A0', 'u:D2 b:L1', 'u:D9 r:1', 'r:2 l:+'); let edges = 0, was = 0, out;
  const r = flash(CHIP, 1000, (M, c, t, b) => { const v = b.p[13].hi; if (v !== was) { edges++; was = v } if (t === 3e5) M.rx.push(65); if (t === 5e5) { pressed.add('b'); again(b) } if (t === 6e5) { pressed.clear(); again(b) } if (t === 7e5) c.take(); if (t === 1e6) out = c.take() });
  const l = r.out.split('\\n'); near('Analog reading', +l[0], .3 * 1024, .6); say(l[1] === 'Bp', 'Serial in and out, then one interrupt', JSON.stringify(l[1])); near('D13 changes every 50 ms', edges, 20, 6); near('PWM from Timer 1, average mA in the LED', out.l.mA, 11.7 / 4, 4);
  const i = inspectChip(readHex(CHIP)); say(i.outs.has(13) && i.outs.has(9) && !i.outs.has(2), 'Knows which pins are outputs', [...i.outs].join(' '))
});
test('mega', () => {
  net({ u: 'mega', p: ['pot', 10000, { pos: 70 }], r: ['res', 220], l: 'led' }, 'u:5V p:1', 'u:GND1 p:2 l:−', 'p:W u:A9', 'u:D18 u:D19', 'u:D49 u:D21', 'u:D44 r:1', 'r:2 l:+'); let edges = 0, was = 0, out, same = true;
  const r = flash(MEGA, 1000, (M, c, t, b) => { const v = b.p[13].hi; if (v !== was) { edges++; was = v } if (t > 2e5 && v !== b.p[49].hi) same = false; if (t === 7e5) c.take(); if (t === 1e6) out = c.take() }), l = r.out.split('\\n');
  near('A9 of a Mega', +l[0], .7 * 1024, .6); say(l[1] === '5U', 'An interrupt on pin 21, and the second serial port', JSON.stringify(l[1])); near('Pin 13 changes every 50 ms', edges, 20, 6); say(same, 'and so does pin 49', same); near('PWM from Timer 5, average mA in the LED', out.l.mA, 11.7 / 4, 4);
  const no = (name, hex, m) => { let got = 'nothing'; try { readHex(hex, m) } catch (e) { got = e.message } say(got.includes('another kind of board'), name, got) }; no('A program for a Mega on an Uno', MEGA); no('A program for an Uno on a Mega', CHIP, BOARDS.mega.mcu);
});
test('mixed', () => {
  net({ u: 'uno', w: 'uno' }, 'u:D1 w:D0', 'w:D1 u:D0'); const mem = new Map(), a = new Board('u'), b = new Board('w'); a.memory = b.memory = mem; a.mates = [b]; b.mates = [a]; a.M = inBoard('u', () => new Chip(readHex(CHIP), a)); b.M = inBoard('w', () => new Sketch('void setup(){pinMode(13,OUTPUT);Serial.begin(9600);delay(100);Serial.print("C");}void loop(){if(Serial.available())digitalWrite(13,Serial.read()==68);}', b));
  const c = new Circuit({ press: pressed, rigs: { u: a.p, w: b.p }, board: a }); for (const q of [a, b]) { q.circ = c; inBoard(q.id, () => q.link()) } let lit = 0; for (let t = 200; t <= 4e5; t += 200) { for (const q of [a, b]) inBoard(q.id, () => q.M.run(t)); c.advance(t) } say(a.M.out.includes('D') && b.p[13].hi === 1, 'A compiled board and a built-in one talk over serial', JSON.stringify(a.M.out))
});
test('speed', () => { net({ u: 'uno' }); const t = performance.now(); flash(CHIP, 1000); const ms = performance.now() - t; say(ms < 2500, 'One second of an Uno', Math.round(ms) + ' ms') });
${dir ? fs.readFileSync(path.join(__dirname, 'real-libraries.js'), 'utf8') : 'report();'}
`);
