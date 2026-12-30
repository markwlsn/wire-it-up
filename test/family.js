/* Every Arduino board with the built-in simulator: pins, voltages, sizes and buses. Run: node test/family.js */
const { run } = require('./load');
run(`
const board = (t, parts, ...nets) => net({ U: [t], ...parts }, ...nets), has = (n, got, want) => say(String(got).includes(want), n, JSON.stringify(String(got).slice(0, 110)));
const S0 = 'void setup(){ Serial.begin(115200); ', L0 = ' } void loop(){}', one = (code, ms = 60, each) => sketch(S0 + code + L0, ms, each).out.trim();
/* What Arduino says about each: volts, bytes of an int, number of LED_BUILTIN, A0, SDA, SCL, how many analog pins */
const FACTS = { uno: [5, 2, 13, 14, 18, 19, 6], mega: [5, 2, 13, 54, 20, 21, 16], nano: [5, 2, 13, 14, 18, 19, 8], unor4: [5, 4, 13, 14, 18, 19, 6], unor4w: [5, 4, 13, 14, 18, 19, 6], unowifi: [5, 2, 25, 14, 20, 21, 6], leonardo: [5, 2, 13, 18, 2, 3, 12], zero: [3.3, 4, 13, 14, 20, 21, 6], due: [3.3, 4, 13, 54, 20, 21, 12], every: [5, 2, 13, 14, 22, 23, 8], nano33iot: [3.3, 4, 13, 14, 18, 19, 8], nano33ble: [3.3, 4, 13, 14, 18, 19, 8], nanoesp: [3.3, 4], micro: [5, 2, 13, 18, 2, 3, 12], promini: [5, 2, 13, 14, 18, 19, 8], mkrzero: [3.3, 4, 32, 15, 11, 12, 7], mkr1010: [3.3, 4, 6, 15, 11, 12, 7] };
for (const t in BOARDS) {
  test(t, () => {
    const b = BOARDS[t], m = b.mcu, v = m.v, f = FACTS[t] || [v, m.wide ? 4 : 2];
    /* Every pin number is a pin of the drawing, or the light on the board */
    const lost = m.io.map((k, i) => k && k !== 'LED' && !m.own.has(k) ? i + '=' + k : 0).filter(Boolean); say(!lost.length, b.short + ': every pin number has a pin', lost.join(' ') || m.io.length + ' numbers');
    board(t, { R: ['res', 1000] }, 'U:D8 R:1', 'R:2 U:GND1'); let hi = 0, led = 0; const r = sketch('void setup(){ pinMode(8, OUTPUT); pinMode(LED_BUILTIN, OUTPUT); digitalWrite(8, HIGH); digitalWrite(LED_BUILTIN, HIGH); }' + ' void loop(){}', 20, (M, c) => { hi = V(c, 'U:D8', 'U:GND1'); const q = M.hw.p[m.led]; led = q && q.mode === 1 && q.hi }); within(b.short + ': a pin that is HIGH', r.out.startsWith('ERR') ? r.out : hi, v * .9, v); say(!!led, b.short + ': LED_BUILTIN', m.led);
    const [a, ...rest] = one('Serial.print(sizeof(int)); Serial.print(" "); Serial.print(LED_BUILTIN); Serial.print(" "); Serial.print(A0); Serial.print(" "); Serial.print(SDA); Serial.print(" "); Serial.print(SCL); Serial.print(" "); Serial.print(NUM_ANALOG_INPUTS);').split(' ').map(Number); say(a === f[1] && (f.length < 3 || rest.join() === f.slice(2).join()), b.short + ': int, LED_BUILTIN, A0, SDA, SCL, analog pins', [a, ...rest].join(' '));
    /* Half of the pin voltage on A0 */
    const rail = v < 5 ? '3V3' : '5V'; if (m.own.has(rail)) { board(t, { a: ['res', 1000], b: ['res', 1000] }, 'U:' + rail + ' a:1', 'a:2 b:1 U:A0', 'b:2 U:GND1'); near(b.short + ': analogRead() of half', +one('delay(5); Serial.print(analogRead(A0));'), t === 'nanoesp' ? 2048 : 512, 3) }
    /* A slow filter shows the average of a PWM wave */
    const pin = [...m.pwm].find(n => m.io[n] && m.io[n] !== 'LED' && !(m.dac || []).includes(n)); board(t, { R: ['res', 10000], C: ['cap', 10] }, 'U:' + m.io[pin] + ' R:1', 'R:2 C:+', 'C:− U:GND1'); let av = 0; sketch('void setup(){ pinMode(' + pin + ', OUTPUT); analogWrite(' + pin + ', 64); } void loop(){}', 900, (M, c) => { av = V(c, 'C:+', 'U:GND1') }); near(b.short + ': analogWrite(' + pin + ', 64)', av, v * 64 / 255, 6);
  });
}
test('serial ports of the Mega', () => { board('mega', {}, 'U:D18 U:D19', 'U:D16 U:D17', 'U:D14 U:D15'); has('Serial1, 2 and 3 of a Mega', one('Serial1.begin(9600); Serial2.begin(19200); Serial3.begin(115200); Serial1.print("one"); Serial2.print("two"); Serial3.print("three"); delay(20); while (Serial1.available()) Serial.write(Serial1.read()); while (Serial2.available()) Serial.write(Serial2.read()); while (Serial3.available()) Serial.write(Serial3.read());', 100), 'onetwothree') });
test('no more than there is', () => {
  board('uno', {}); has('an Uno has no Serial1', one('Serial1.begin(9600);'), 'ERR 1'); has('an Uno has no pin 30', one('pinMode(30, OUTPUT); digitalWrite(30, HIGH); Serial.print("done");'), 'ERR'); has('an Uno has no A8', one('Serial.print(analogRead(A8));'), 'ERR');
  board('mega', {}); has('a Mega has pin 53 and A15', one('pinMode(53, OUTPUT); digitalWrite(53, HIGH); Serial.print(digitalRead(53)); Serial.print(A15);'), '169');
  board('zero', {}); has('a Zero has no SoftwareSerial', sketch('#include <SoftwareSerial.h>\\nSoftwareSerial s(2, 3);\\nvoid setup(){} void loop(){}', 5).out, 'ERR 1'); has('a Zero has no EEPROM', sketch('#include <EEPROM.h>\\nvoid setup(){ EEPROM.write(0, 1); } void loop(){}', 5).out, 'ERR 1');
});
test('sizes', () => {
  board('mega', {}); has('int on a Mega goes round at 32767', one('int x = 32767; x++; Serial.print(x);'), '-32768'); board('due', {}); has('int on a Due does not', one('int x = 32767; x++; Serial.print(x);'), '32768'); has('unsigned long still goes round', one('unsigned long x = 4294967295; x++; Serial.print(x);'), '0'); has('int on a Due goes round at 2147483647', one('int x = 2147483647; x++; Serial.print(x);'), '-2147483648');
});
test('real voltages', () => {
  const dac = (t, pin, name, code, want) => { board(t, { R: ['res', 100000] }, 'U:' + pin + ' R:1', 'R:2 U:GND1'); let v = 0; const r = sketch('void setup(){ ' + code + ' } void loop(){}', 20, (M, c) => { v = V(c, 'U:' + pin, 'U:GND1') }); near(name, r.out.startsWith('ERR') ? r.out : v, want, 3) };
  dac('unor4', 'A0', 'DAC of an Uno R4', 'analogWrite(DAC, 128);', 5 * 128 / 255); dac('zero', 'A0', 'DAC of a Zero', 'analogWrite(A0, 64);', 3.3 * 64 / 255); dac('zero', 'A0', 'with 10 bits', 'analogWriteResolution(10); analogWrite(A0, 512);', 3.3 * 512 / 1023);
  dac('due', 'DAC1', 'DAC1 of a Due goes from 0.55 to 2.75 V', 'analogWriteResolution(12); analogWrite(DAC1, 2048);', 1.65);
});
test('finer analogRead', () => { board('unor4', { a: ['res', 1000], b: ['res', 1000] }, 'U:5V a:1', 'a:2 b:1 U:A1', 'b:2 U:GND1'); near('14 bits on an Uno R4', +one('analogReadResolution(14); delay(5); Serial.print(analogRead(A1));'), 8192, 2) });
test('interrupts', () => {
  const tick = (t, pin, gen) => { board(t, {}, 'U:D' + pin + ' U:D' + gen); return sketch('volatile int n = 0; void up(){ n++; } void setup(){ Serial.begin(9600); pinMode(' + gen + ', OUTPUT); pinMode(' + pin + ', INPUT); attachInterrupt(digitalPinToInterrupt(' + pin + '), up, RISING); for (int i = 0; i < 5; i++) { digitalWrite(' + gen + ', HIGH); delay(2); digitalWrite(' + gen + ', LOW); delay(2); } Serial.print(n); } void loop(){}', 60).out.trim() };
  has('pin 20 of a Mega', tick('mega', 20, 30), '5'); has('pin 7 of a Leonardo', tick('leonardo', 7, 8), '5'); has('any pin of a Nano Every', tick('every', 8, 9), '5'); has('pin 9 of a Zero', tick('zero', 9, 10), '5'); has('not pin 9 of an Uno', tick('uno', 9, 10), 'ERR');
});
test('I2C', () => {
  const scan = '#include <Wire.h>\\nvoid setup(){ Serial.begin(9600); Wire.begin(); for (int a = 1; a < 127; a++) { Wire.beginTransmission(a); if (!Wire.endTransmission()) { Serial.print(a, HEX); Serial.print(" "); } } } void loop(){}';
  const at = (t, sda, scl, p) => { board(t, { M: [p] }, 'U:' + sda + ' M:SDA', 'U:' + scl + ' M:SCL', 'U:GND1 M:GND', 'U:' + (BOARDS[t].mcu.v < 5 ? '3V3' : '5V') + ' M:' + DEF[p].pins.map(q => q[0]).find(n => /^(VCC|VIN|3\\.3V|V\\+|\\+)$/.test(n))); return sketch(scan, 200).out.trim() };
  has('a Mega finds an OLED on 20 and 21', at('mega', 'D20', 'D21', 'oled'), '3C'); has('and not on A4 and A5', at('mega', 'A4', 'A5', 'oled') || 'nothing', 'nothing'); has('a Leonardo finds it on 2 and 3', at('leonardo', 'D2', 'D3', 'oled'), '3C'); has('a Due finds it on 20 and 21', at('due', 'D20', 'D21', 'oled'), '3C'); has('a Zero finds it on SDA and SCL', at('zero', 'SDA', 'SCL', 'oled'), '3C'); has('an MKR finds it on 11 and 12', at('mkrzero', 'D11', 'D12', 'oled'), '3C');
});
test('a pin of 5 V into a board of 3.3 V, and the other way', () => {
  board('mega', { b: ['btn'] }, 'U:3V3 b:1', 'b:2 U:D30'); const lvl = t => { board(t, { a: ['res', 1000], b: ['res', 1800] }, 'U:' + (t === 'due' ? '3V3' : '5V') + ' a:1', 'a:2 b:1 U:D7', 'b:2 U:GND1'); return one('pinMode(7, INPUT); delay(5); Serial.print(digitalRead(7));') }; has('64% of the voltage is HIGH', lvl('mega') + lvl('due'), '11');
});
test('protecting a pin does not cut the signal', () => {
  board('due', { L: ['lvl'], M: ['lcd'] }, 'U:3V3 L:LV', 'U:5V L:HV M:VCC', 'U:GND1 L:GND1 M:GND', 'U:D20 L:LV1', 'U:D21 L:LV2', 'L:HV1 M:SDA', 'L:HV2 M:SCL');
  let top = 0; const lcd = sketch('#include <Wire.h>\\n#include <LiquidCrystal_I2C.h>\\nLiquidCrystal_I2C lcd(0x27, 16, 2);\\nvoid setup(){ Serial.begin(9600); Wire.begin(); Wire.beginTransmission(0x27); Serial.print(Wire.endTransmission()); lcd.init(); } void loop(){}', 60, (M, c) => { top = Math.max(top, V(c, 'U:D20', 'U:GND1')) }); has('an LCD behind a level converter', lcd.out, '0'); within('and the Due only sees 3.3 V', top, 3, 3.4);
  board('due', { s: ['sonar', null, { cm: 100 }], a: ['res', 1000], b: ['res', 2000] }, 'U:5V s:VCC', 'U:GND1 s:GND b:2', 'U:D9 s:TRIG', 's:ECHO a:1', 'a:2 b:1 U:D10');
  within('an ultrasonic sensor behind a voltage divider', +sketch('void setup(){ Serial.begin(9600); pinMode(9, OUTPUT); pinMode(10, INPUT); digitalWrite(9, LOW); delayMicroseconds(2); digitalWrite(9, HIGH); delayMicroseconds(10); digitalWrite(9, LOW); Serial.print(pulseIn(10, HIGH)); } void loop(){}', 100).out, 5700, 5960);
  board('uno', { n: ['neo'], r: ['res', 330] }, 'U:5V n:VCC', 'U:GND1 n:GND', 'U:D6 r:1', 'r:2 n:DIN'); const neo = sketch('#include <Adafruit_NeoPixel.h>\\nAdafruit_NeoPixel s(8, 6, NEO_GRB + NEO_KHZ800);\\nvoid setup(){ s.begin(); s.setPixelColor(0, 9, 8, 7); s.show(); } void loop(){}', 30); has('an RGB strip behind its 330 Ω resistor', JSON.stringify(DEF.neo.state(part('n'), { c: neo.c, sk: neo.M, bd: neo.b })), '9,8,7');
  for (const [t, rail, v] of [['due', '3V3', 3.3], ['uno', '5V', 5]]) { board(t, { f: ['flame'] }, 'U:' + rail + ' f:VCC', 'U:GND1 f:GND', 'U:D2 f:DO'); let q = 0; sketch('void setup(){ pinMode(2, INPUT); } void loop(){}', 20, (M, c) => { q = V(c, 'U:D2', 'U:GND1') }); near('a sensor on ' + v + ' V answers with ' + v + ' V', q, v, 3) }
});
test('the grid of an Uno R4 WiFi', () => {
  const draw = (code, ms = 30) => { board('unor4w', {}); const r = sketch('#include "Arduino_LED_Matrix.h"\\nArduinoLEDMatrix matrix;\\n' + code, ms); return r.out.startsWith('ERR') ? r.out : inBoard('U', () => gridNow(r.M)).map(x => x.join('')).join(' ') };
  has('a frame of three numbers', draw('const uint32_t heart[] = { 0x3184a444, 0x44042081, 0x100a0040 };\\nvoid setup(){ matrix.begin(); matrix.loadFrame(heart); } void loop(){}'), '001100011000 010010100100 010001000100 010000000100 001000001000 000100010000 000010100000 000001000000');
  has('a drawing of 8 rows', draw('byte f[8][12] = { { 1, 0, 1 }, { 0 }, { 0 }, { 0 }, { 0 }, { 0 }, { 0 }, { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 } };\\nvoid setup(){ matrix.begin(); matrix.renderBitmap(f, 8, 12); } void loop(){}'), '101000000000 000000000000 000000000000 000000000000 000000000000 000000000000 000000000000 000000000001');
  const film = ms => draw('const uint32_t f[][4] = { { 0x80000000, 0, 0, 100 }, { 0x40000000, 0, 0, 100 }, { 0x20000000, 0, 0, 100 } };\\nvoid setup(){ matrix.begin(); matrix.loadSequence(f); matrix.play(true); } void loop(){}', ms).slice(0, 4); has('an animation', film(50) + ' ' + film(150) + ' ' + film(250) + ' ' + film(350), '1000 0100 0010 1000');
  board('uno', {}); has('not on an Uno', sketch('#include "Arduino_LED_Matrix.h"\\nArduinoLEDMatrix matrix;\\nvoid setup(){ matrix.begin(); } void loop(){}', 5).out, 'ERR 1');
});
report();
`);
