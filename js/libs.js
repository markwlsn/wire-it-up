/* WireItUp — Arduino libraries for the modules. They act on the module directly instead of sending its real signals,
   so only the pins and the wiring have to be right. Methods get (M, object, ...arguments), as in arduino.js. */
'use strict';
Object.assign(LIBS, { 'Keypad.h': 'Keypad', 'Adafruit_GFX.h': 0, 'Adafruit_SSD1306.h': 'Adafruit_SSD1306', 'TM1637Display.h': 'TM1637Display', 'LedControl.h': 'LedControl', 'Adafruit_NeoPixel.h': 'Adafruit_NeoPixel', 'Stepper.h': 'Stepper', 'ESP32Servo.h': 'Servo', 'Arduino_LED_Matrix.h': 'ArduinoLEDMatrix', 'RTClib.h': 'RTC_DS3231 RTC_DS1307 DateTime' });
Object.assign(CONST, { NO_KEY: 0, SSD1306_WHITE: 1, SSD1306_BLACK: 0, SSD1306_INVERSE: 2, WHITE: 1, BLACK: 0, INVERSE: 2, SSD1306_SWITCHCAPVCC: 2, SSD1306_EXTERNALVCC: 1, NEO_GRB: 82, NEO_RGB: 6, NEO_BRG: 88, NEO_GRBW: 210, NEO_KHZ800: 0, NEO_KHZ400: 256, SEG_A: 1, SEG_B: 2, SEG_C: 4, SEG_D: 8, SEG_E: 16, SEG_F: 32, SEG_G: 64, SEG_DP: 128 });
const made = (M, o) => { M.devs.push(o); return o }, V0 = (f, ...a) => n2('void', f, ...a), arr = p => p && p.o ? p.o.slice(p.k) : p || [], atLeast = (min, d) => ({ ...d, min }), few = n => Array(n).fill('any');
BUILTIN.makeKeymap = n2('any', (M, k) => k, 'any');

/* ---------- Keypad ---------- */
LIB.Keypad = {
  need: 5, say: n => `Tell ${n} its keys and pins: Keypad ${n} = Keypad(makeKeymap(keys), rowPins, colPins, 4, 4);`, args: few(5), make: (M, keys, r, c, R, C) => { const flat = arr(keys).flat(3), o = { kind: 'keypad', keys: flat, r: arr(r).slice(0, R), c: arr(c).slice(0, C), last: 0, t: -1e6, gap: 10000 }; for (const n of [...o.r, ...o.c]) M.hw.own(n); return made(M, o) },
  m: {
    getKey: n2('char', (M, o) => scanKeys(M, o)), waitForKey: { t: 'char', a: [], gen: function* (M, o) { for (; ;) { const k = scanKeys(M, o); if (k) return k; yield* M.wait(5000) } } }, isPressed: n2('bool', (M, o, k) => (scanKeys(M, o), o.last === k), 'char'), setDebounceTime: V0((M, o, ms) => { o.gap = ms * 1000 }, 'u16'), setHoldTime: V0(() => 0, 'u16')
  }
};
const scanKeys = (M, o) => { M.us += 60; if (M.us - o.t < o.gap) return 0; o.t = M.us; let k = 0; o.r.forEach((r, i) => o.c.forEach((c, j) => { if (!k && M.hw.joined(r, c)) k = o.keys[i * o.c.length + j] })); if (k === o.last) return 0; o.last = k; return k };

/* ---------- OLED: a 1-bit picture, as in Adafruit_GFX ---------- */
const GFX = {
  px(o, x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= o.w || y >= o.h) return; const i = y * o.w + x; o.buf[i] = c === 2 ? o.buf[i] ^ 1 : c ? 1 : 0 },
  rect(o, x, y, w, h, c) { if (w < 0) { x += w + 1; w = -w } if (h < 0) { y += h + 1; h = -h } for (let j = Math.max(0, y); j < Math.min(o.h, y + h); j++)for (let i = Math.max(0, x); i < Math.min(o.w, x + w); i++)GFX.px(o, i, j, c) },
  line(o, a, b, c, d, k) { const dx = Math.abs(c - a), dy = -Math.abs(d - b), sx = a < c ? 1 : -1, sy = b < d ? 1 : -1; let e = dx + dy; for (let n = 0; n < 2000; n++) { GFX.px(o, a, b, k); if (a === c && b === d) break; const f = 2 * e; if (f >= dy) { e += dy; a += sx } if (f <= dx) { e += dx; b += sy } } },
  ring(o, x, y, r, c, fill, w = 0, h = 0) { let i = r, j = 0, e = 1 - r; const done = new Set(), put = (a, b) => { const k = a * 1000 + b; if (!done.has(k)) { done.add(k); GFX.px(o, a, b, c) } }, row = (b, m) => { if (fill) for (let a = x - m; a <= x + w + m; a++)put(a, b); else { put(x - m, b); put(x + w + m, b) } }; while (i >= j) { row(y - j, i); row(y + h + j, i); row(y - i, j); row(y + h + i, j); if (!fill) { put(x - j, y - i); put(x + w + j, y - i) } j++; if (e < 0) e += 2 * j + 1; else { i--; e += 2 * (j - i) + 1 } } },
  tri(o, p, c) { p.sort((a, b) => a[1] - b[1]); const [a, b, d] = p, at = (u, v, y) => v[1] === u[1] ? u[0] : u[0] + (v[0] - u[0]) * (y - u[1]) / (v[1] - u[1]); for (let y = a[1]; y <= d[1]; y++) { const m = Math.round(at(a, d, y)), n = Math.round(y < b[1] ? at(a, b, y) : at(b, d, y)); GFX.rect(o, Math.min(m, n), y, Math.abs(n - m) + 1, 1, c) } },
  text(M, o, s) { for (const ch of s) { if (ch === '\n') { o.y += 8 * o.sy; o.x = 0; continue } if (ch === '\r') continue; if (o.wrap && o.x + 6 * o.sx > o.w) { o.x = 0; o.y += 8 * o.sy } const g = DOTS[ch.charCodeAt(0) - 32] || [127, 65, 65, 65, 127]; for (let i = 0; i < 6; i++)for (let j = 0; j < 8; j++) { const on = i < 5 && g[i] >> j & 1; if (on || o.bg !== o.fg) GFX.rect(o, o.x + i * o.sx, o.y + j * o.sy, o.sx, o.sy, on ? o.fg : o.bg) } o.x += 6 * o.sx } M.us += s.length * 60 }
};
const I = 'i16', C = 'u16', all = (f, n) => V0((M, o, ...a) => { M.us += 20; f(o, ...a) }, ...Array(n).fill(I));
LIB.Adafruit_SSD1306 = {
  need: 2, say: n => `Tell ${n} its size: Adafruit_SSD1306 ${n}(128, 64, &Wire, -1);`, args: ['i16', 'i16', 'any', 'any', 'any', 'any'], make: (M, w = 128, h = 64) => made(M, { kind: 'oled', w: Math.min(128, w), h: Math.min(64, h), buf: new Uint8Array(w * h), shown: new Uint8Array(w * h), x: 0, y: 0, sx: 1, sy: 1, fg: 1, bg: 1, inv: 0, wrap: 1, ready: false, path: null }), m: {
    begin: atLeast(0, n2('bool', (M, o) => { o.ready = true; M.us += 1e5; return 1 }, ...few(4))), clearDisplay: V0((M, o) => { o.buf.fill(0); M.us += 40 }), display: V0((M, o) => { o.shown.set(o.buf); o.path = null; M.us += 9000 }), invertDisplay: V0((M, o, b) => { o.inv = b ? 1 : 0; o.path = null }, 'bool'), dim: V0(() => 0, 'bool'), cp437: atLeast(0, V0(() => 0, 'bool')), setRotation: V0(() => 0, 'u8'),
    width: n2(I, (M, o) => o.w), height: n2(I, (M, o) => o.h), getCursorX: n2(I, (M, o) => o.x), getCursorY: n2(I, (M, o) => o.y), setCursor: V0((M, o, x, y) => { o.x = x; o.y = y }, I, I), setTextSize: atLeast(1, V0((M, o, x, y) => { o.sx = Math.max(1, x); o.sy = Math.max(1, y ?? x) }, 'u8', 'u8')), setTextColor: atLeast(1, V0((M, o, a, b) => { o.fg = a; o.bg = b ?? a }, C, C)), setTextWrap: V0((M, o, b) => { o.wrap = b }, 'bool'),
    print: { print: (M, o, s) => GFX.text(M, o, s) }, println: { print: (M, o, s) => GFX.text(M, o, s + '\n') }, write: V0((M, o, c) => GFX.text(M, o, String.fromCharCode(c)), 'u8'), drawChar: V0((M, o, x, y, ch, fg, bg, s) => GFX.text(M, { ...o, x, y, fg, bg, sx: s, sy: s, wrap: 0 }, String.fromCharCode(ch)), I, I, 'u8', C, C, 'u8'),
    drawPixel: all((o, x, y, c) => GFX.px(o, x, y, c), 3), drawLine: all((o, a, b, c, d, k) => GFX.line(o, a, b, c, d, k), 5), drawFastHLine: all((o, x, y, w, c) => GFX.rect(o, x, y, w, 1, c), 4), drawFastVLine: all((o, x, y, h, c) => GFX.rect(o, x, y, 1, h, c), 4), fillScreen: all((o, c) => GFX.rect(o, 0, 0, o.w, o.h, c), 1), fillRect: all((o, x, y, w, h, c) => GFX.rect(o, x, y, w, h, c), 5),
    drawRect: all((o, x, y, w, h, c) => { GFX.rect(o, x, y, w, 1, c); GFX.rect(o, x, y + h - 1, w, 1, c); GFX.rect(o, x, y + 1, 1, h - 2, c); GFX.rect(o, x + w - 1, y + 1, 1, h - 2, c) }, 5), drawCircle: all((o, x, y, r, c) => GFX.ring(o, x, y, r, c, false), 4), fillCircle: all((o, x, y, r, c) => GFX.ring(o, x, y, r, c, true), 4),
    fillRoundRect: all((o, x, y, w, h, r, c) => { r = Math.min(r, w >> 1, h >> 1); GFX.rect(o, x, y + r, w, h - 2 * r, c); GFX.ring(o, x + r, y + r, r, c, true, w - 2 * r - 1, h - 2 * r - 1) }, 6), drawRoundRect: all((o, x, y, w, h, r, c) => { r = Math.min(r, w >> 1, h >> 1); GFX.rect(o, x + r, y, w - 2 * r, 1, c); GFX.rect(o, x + r, y + h - 1, w - 2 * r, 1, c); GFX.rect(o, x, y + r, 1, h - 2 * r, c); GFX.rect(o, x + w - 1, y + r, 1, h - 2 * r, c); GFX.ring(o, x + r, y + r, r, c, false, w - 2 * r - 1, h - 2 * r - 1) }, 6),
    drawTriangle: all((o, a, b, c, d, e, f, k) => { GFX.line(o, a, b, c, d, k); GFX.line(o, c, d, e, f, k); GFX.line(o, e, f, a, b, k) }, 7), fillTriangle: all((o, a, b, c, d, e, f, k) => GFX.tri(o, [[a, b], [c, d], [e, f]], k), 7), drawBitmap: V0((M, o, x, y, bits, w, h, c) => { const b = arr(bits), n = (w + 7) >> 3; for (let j = 0; j < h; j++)for (let i = 0; i < w; i++) if (b[j * n + (i >> 3)] >> (7 - (i & 7)) & 1) GFX.px(o, x + i, y + j, c) }, I, I, 'any', I, I, C),
    startscrollleft: V0(() => 0, 'u8', 'u8'), startscrollright: V0(() => 0, 'u8', 'u8'), stopscroll: V0(() => 0)
  }
};

/* ---------- TM1637, MAX7219, NeoPixel ---------- */
const DIG = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111, 119, 124, 57, 94, 121, 113];
const number = (o, v, dots, zero, len = 4, pos = 0, base = 10) => { const neg = v < 0; let s = Math.abs(v).toString(base); s = zero ? s.padStart(len, '0') : s; if (neg) s = '-' + s; s = s.slice(-len).padStart(len); for (let i = 0; i < len; i++) { const c = s[i], k = pos + i; if (k < 4) o.seg[k] = (c === ' ' ? 0 : c === '-' ? 64 : DIG[parseInt(c, base)]) | (dots << i & 128) } };
LIB.TM1637Display = {
  need: 2, say: n => `Tell ${n} its CLK and DIO pins: TM1637Display ${n}(2, 3);`, args: ['u8', 'u8', 'any'], make: (M, clk, dio) => { M.hw.own(clk); M.hw.own(dio); return made(M, { kind: 'tm', clk, dio, seg: [0, 0, 0, 0], lit: false }) }, m: {
    setBrightness: atLeast(1, V0((M, o, b, on = 1) => { o.lit = !!on }, 'u8', 'bool')), clear: V0((M, o) => { o.seg = [0, 0, 0, 0] }), encodeDigit: n2('u8', (M, o, d) => DIG[d & 15], 'u8'), showNumberDec: atLeast(1, V0((M, o, v, z, l, p) => { M.us += 900; number(o, v, 0, z, l, p) }, 'i16', 'bool', 'u8', 'u8')), showNumberDecEx: atLeast(1, V0((M, o, v, d = 0, z, l, p) => { M.us += 900; number(o, v, d << 0 & 255 ? (d & 128 ? 128 : 0) | (d & 64) | (d & 32) | (d & 16) : 0, z, l, p) }, 'i16', 'u8', 'bool', 'u8', 'u8')),
    showNumberHexEx: atLeast(1, V0((M, o, v, d = 0, z, l, p) => { M.us += 900; number(o, v, d, z, l, p, 16) }, 'u16', 'u8', 'bool', 'u8', 'u8')), setSegments: atLeast(1, V0((M, o, s, l = 4, p = 0) => { M.us += 900; const a = arr(s); for (let i = 0; i < l && p + i < 4; i++)o.seg[p + i] = a[i] & 255 }, 'any', 'u8', 'u8'))
  }
};
LIB.LedControl = {
  need: 3, say: n => `Tell ${n} its DIN, CLK and CS pins: LedControl ${n} = LedControl(12, 11, 10, 1);`, args: ['i16', 'i16', 'i16', 'i16'], make: (M, din, clk, cs) => { for (const p of [din, clk, cs]) M.hw.own(p); return made(M, { kind: 'matrix', din, clk, cs, rows: [0, 0, 0, 0, 0, 0, 0, 0], awake: false }) }, m: {
    shutdown: V0((M, o, a, b) => { o.awake = !b }, I, 'bool'), setIntensity: V0(() => 0, I, I), clearDisplay: V0((M, o) => { o.rows.fill(0) }, I), getDeviceCount: n2(I, () => 1), setScanLimit: V0(() => 0, I, I), setRow: V0((M, o, a, r, v) => { M.us += 60; if (r >= 0 && r < 8) o.rows[r] = v }, I, I, 'u8'),
    setLed: V0((M, o, a, r, c, v) => { M.us += 60; if (r >= 0 && r < 8 && c >= 0 && c < 8) o.rows[r] = v ? o.rows[r] | 128 >> c : o.rows[r] & ~(128 >> c) }, I, I, I, 'bool'), setColumn: V0((M, o, a, c, v) => { M.us += 400; for (let r = 0; r < 8; r++)o.rows[r] = v >> (7 - r) & 1 ? o.rows[r] | 128 >> c : o.rows[r] & ~(128 >> c) }, I, I, 'u8')
  }
};
const hsv = (h, s, v) => { h = ((h % 65536) + 65536) % 65536 / 65536 * 6; const f = n => { const k = (n + h) % 6; return Math.round(v * (1 - s / 255 * Math.max(0, Math.min(k, 4 - k, 1)))) }; return (f(5) << 16 | f(3) << 8 | f(1)) >>> 0 }, rgb = a => a.length > 1 ? [a[0] & 255, a[1] & 255, a[2] & 255] : [a[0] >>> 16 & 255, a[0] >>> 8 & 255, a[0] & 255];
LIB.Adafruit_NeoPixel = {
  need: 2, say: n => `Tell ${n} how many LEDs it has and its pin: Adafruit_NeoPixel ${n}(8, 6, NEO_GRB + NEO_KHZ800);`, args: ['u16', 'i16', 'any'], make: (M, n, pin) => { M.hw.own(pin); return made(M, { kind: 'neo', n, pin, px: Array.from({ length: Math.min(n, 600) }, () => [0, 0, 0]), b: 256, shown: null }) }, m: {
    begin: V0(() => 0), show: V0((M, o) => { M.us += o.n * 30 + 50; if (M.hw.p[o.pin]) M.hw.outs.add(o.pin); o.shown = o.px.map(c => c.map(v => v * o.b >> 8)) }), clear: V0((M, o) => { o.px.forEach(c => c.fill(0)) }), setBrightness: V0((M, o, b) => { o.b = b + 1 }, 'u8'), getBrightness: n2('u8', (M, o) => o.b - 1), numPixels: n2('u16', (M, o) => o.n), updateLength: V0(() => 0, 'u16'),
    setPixelColor: { t: 'void', any: 1, f: (M, o, i, ...c) => { if (o.px[i]) o.px[i] = rgb(c) } }, fill: { t: 'void', any: 1, f: (M, o, c = 0, a = 0, n = 0) => { for (let i = a; i < (n ? a + n : o.n); i++) if (o.px[i]) o.px[i] = rgb([c]) } }, getPixelColor: n2('u32', (M, o, i) => { const c = o.px[i] || [0, 0, 0]; return c[0] << 16 | c[1] << 8 | c[2] }, 'u16'),
    Color: atLeast(3, n2('u32', (M, o, r, g, b) => r << 16 | g << 8 | b, 'u8', 'u8', 'u8', 'u8')), ColorHSV: atLeast(1, n2('u32', (M, o, h, s = 255, v = 255) => hsv(h, s, v), 'i32', 'u8', 'u8')), gamma32: n2('u32', (M, o, c) => rgb([c]).reduce((s, v) => s * 256 + Math.round(255 * Math.pow(v / 255, 2.6)), 0), 'u32'), gamma8: n2('u8', (M, o, v) => Math.round(255 * Math.pow(v / 255, 2.6)), 'u8')
  }
};

/* ---------- The grid of lights on an Uno R4 WiFi. A frame is three 32-bit numbers, and the first light is the highest bit ---------- */
const GRIDW = 12, GRIDN = 96, frameOf = b => { const a = arr(b).flat(3); return Array.from({ length: GRIDN }, (_, i) => a[i >> 5] >>> (31 - i % 32) & 1) };
/* What it shows now. An animation goes on by itself, so its frame depends on the time */
const gridNow = M => {
  const o = M.devs.find(o => o.kind === 'grid'); if (!o || !o.ready) return null; const p = o.run; if (p) { while (p.gap && M.us - p.t > p.gap) { p.t += p.gap; stepGrid(o) } }
  return range(GRIDN / GRIDW).map(j => o.px.slice(j * GRIDW, (j + 1) * GRIDW));
};
const stepGrid = o => { const f = o.frames[o.at]; if (!f) return; o.px = frameOf(f); const p = o.run; if (p) p.gap = (f[3] || 0) * 1000; o.at = (o.at + 1) % o.frames.length; if (!o.at) { o.done = 1; if (p && !p.loop) p.gap = 0 } };
LIB.ArduinoLEDMatrix = {
  make: M => made(M, { kind: 'grid', px: Array(GRIDN).fill(0), frames: [], at: 0 }), m: {
    begin: n2('bool', (M, o) => { o.ready = true; return 1 }), loadFrame: V0((M, o, b) => { M.us += 20; o.run = null; o.px = frameOf(b) }, 'any'), renderBitmap: V0((M, o, b) => { M.us += 40; o.run = null; const a = arr(b).flat(3); o.px = o.px.map((_, i) => a[i] ? 1 : 0) }, 'any', 'u8', 'u8'), loadPixels: V0((M, o, b) => { M.us += 40; o.run = null; const a = arr(b).flat(3); o.px = o.px.map((_, i) => a[i] ? 1 : 0) }, 'any', 'u16'),
    clear: V0((M, o) => { o.run = null; o.px.fill(0) }), on: V0((M, o, i) => { if (i < GRIDN) o.px[i] = 1 }, 'u16'), off: V0((M, o, i) => { if (i < GRIDN) o.px[i] = 0 }, 'u16'), loadSequence: V0((M, o, b) => { o.frames = arr(b); o.at = 0 }, 'any'), renderFrame: V0((M, o, n) => { o.run = null; o.at = o.frames.length ? n % o.frames.length : 0; stepGrid(o) }, 'u8'), next: V0((M, o) => stepGrid(o)), autoscroll: V0((M, o, ms) => { o.run = { t: M.us, gap: ms * 1000, loop: 1 } }, 'u32'),
    play: atLeast(0, V0((M, o, loop = 0) => { o.done = 0; o.run = { t: M.us, gap: 0, loop }; stepGrid(o) }, 'bool')), sequenceDone: n2('bool', (M, o) => { gridNow(M); const d = o.done; o.done = 0; return d ? 1 : 0 })
  }
};

/* ---------- Stepper ---------- */
LIB.Stepper = {
  need: 5, say: n => `Tell ${n} its steps per turn and four pins: Stepper ${n}(2048, 8, 10, 9, 11);`, args: ['i16', 'i16', 'i16', 'i16', 'i16'], make: (M, n, a, b, c, d) => { const pins = [a, b, c, d]; return made(M, { kind: 'stepper', n, pins, k: 0, gap: 0 }) }, m: {
    setSpeed: V0((M, o, r) => { o.gap = 6e7 / o.n / Math.max(1, r) }, 'i32'), version: n2(I, () => 5),
    step: { t: 'void', a: ['i16'], gen: function* (M, o, n) { if (!o.set) { for (const p of o.pins) M.hw.pinMode(p, 1); o.set = 1 } if (!o.gap) throw new SketchError(M.line, 'Set the speed first, with setSpeed(10).'); const d = Math.sign(n); for (let i = Math.abs(n); i > 0; i--) { const t = M.us; o.k = (o.k + d + 4) % 4; const b = [[1, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]][o.k]; o.pins.forEach((p, j) => M.hw.write(p, b[j])); yield* M.wait(Math.max(1, o.gap - (M.us - t))) } } }
  }
};

/* ---------- Clock module ---------- */
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), wall = M => { const t = M.t0 ?? (M.t0 = (d => d.getTime() - d.getTimezoneOffset() * 6e4)(new Date())); return t + M.us / 1000 }, part2 = f => n2('u8', (M, o) => o.d[f]());
LIB.DateTime = {
  value: 1, need: 0, args: few(6), make: (M, ...a) => { if (typeof a[0] === 'string') { const m = a[0].match(/(\w+)\s+(\d+)\s+(\d+)/), t = String(a[1] || '').split(':'); return { d: new Date(m ? Date.UTC(+m[3], MONTHS.indexOf(m[1]), +m[2], +t[0] || 0, +t[1] || 0, +t[2] || 0) : 946684800000) } } return { d: new Date(a.length === 1 ? a[0] * 1000 : Date.UTC(a[0] < 100 ? 2000 + a[0] : a[0] ?? 2000, (a[1] ?? 1) - 1, a[2] ?? 1, a[3] ?? 0, a[4] ?? 0, a[5] ?? 0)) } }, m: {
    year: n2('u16', (M, o) => o.d.getUTCFullYear()), month: n2('u8', (M, o) => o.d.getUTCMonth() + 1), day: part2('getUTCDate'), hour: part2('getUTCHours'), minute: part2('getUTCMinutes'), second: part2('getUTCSeconds'), dayOfTheWeek: part2('getUTCDay'), twelveHour: n2('u8', (M, o) => o.d.getUTCHours() % 12 || 12), isPM: n2('u8', (M, o) => o.d.getUTCHours() > 11 ? 1 : 0), unixtime: n2('u32', (M, o) => Math.floor(o.d / 1000))
  }
};
LIB.RTC_DS3231 = LIB.RTC_DS1307 = {
  need: 0, make: M => made(M, { kind: 'rtc', off: 0 }), m: {
    begin: atLeast(0, n2('bool', M => M.hw.i2c('rtc') ? 1 : 0, 'any')), lostPower: n2('bool', () => 0), isrunning: n2('bool', M => M.hw.i2c('rtc') ? 1 : 0), adjust: V0((M, o, t) => { o.off = t.d.getTime() - wall(M) }, 'any'), getTemperature: n2('f', () => 26.25), now: { t: { obj: 'DateTime' }, a: [], f: (M, o) => { M.us += 900; return { d: new Date(M.hw.i2c('rtc') ? wall(M) + o.off : 946684800000) } } }
  }
};

/* ---------- For the modules in modules2.js ---------- */
Object.assign(LIBS, {
  'OneWire.h': 'OneWire', 'DallasTemperature.h': 'DallasTemperature', 'Adafruit_MPU6050.h': 'Adafruit_MPU6050', 'MPU6050.h': 'MPU6050', 'I2Cdev.h': 0, 'Adafruit_BMP280.h': 'Adafruit_BMP280', 'HX711.h': 'HX711', 'MFRC522.h': 'MFRC522', 'IRremote.h': 'IRrecv IrReceiver_', 'IRremote.hpp': 'IRrecv IrReceiver_',
  'SoftwareSerial.h': 'SoftwareSerial', 'TinyGPS++.h': 'TinyGPSPlus', 'TinyGPSPlus.h': 'TinyGPSPlus', 'SPI.h': 'SPI_', 'SD.h': 'File SD_', 'Encoder.h': 'Encoder', 'AccelStepper.h': 'AccelStepper', 'LiquidCrystal.h': 'LiquidCrystal'
});
Object.assign(CONST, {
  FILE_READ: 0, FILE_WRITE: 1, DEVICE_DISCONNECTED_C: -127, ENABLE_LED_FEEDBACK: 1, DISABLE_LED_FEEDBACK: 0, 'AccelStepper::DRIVER': 1, 'AccelStepper::FULL4WIRE': 4, 'AccelStepper::HALF4WIRE': 8, MPU6050_RANGE_2_G: 0, MPU6050_RANGE_4_G: 1, MPU6050_RANGE_8_G: 2, MPU6050_RANGE_16_G: 3, MPU6050_RANGE_250_DEG: 0, MPU6050_RANGE_500_DEG: 1, MPU6050_RANGE_1000_DEG: 2, MPU6050_RANGE_2000_DEG: 3, MPU6050_BAND_260_HZ: 0, MPU6050_BAND_184_HZ: 1, MPU6050_BAND_94_HZ: 2, MPU6050_BAND_44_HZ: 3, MPU6050_BAND_21_HZ: 4, MPU6050_BAND_10_HZ: 5, MPU6050_BAND_5_HZ: 6,
  'Adafruit_BMP280::MODE_NORMAL': 3, 'Adafruit_BMP280::SAMPLING_X1': 1, 'Adafruit_BMP280::SAMPLING_X2': 2, 'Adafruit_BMP280::SAMPLING_X4': 3, 'Adafruit_BMP280::SAMPLING_X8': 4, 'Adafruit_BMP280::SAMPLING_X16': 5, 'Adafruit_BMP280::FILTER_X2': 1, 'Adafruit_BMP280::FILTER_X4': 2, 'Adafruit_BMP280::FILTER_X8': 3, 'Adafruit_BMP280::FILTER_X16': 4, 'Adafruit_BMP280::STANDBY_MS_1': 0, 'Adafruit_BMP280::STANDBY_MS_63': 1, 'Adafruit_BMP280::STANDBY_MS_125': 2, 'Adafruit_BMP280::STANDBY_MS_250': 3, 'Adafruit_BMP280::STANDBY_MS_500': 4
});
Object.assign(TYPES, { 'MFRC522::PICC_Type': 'u8', 'MFRC522::StatusCode': 'u8' });
const fld = (name, t, n) => ({ name, t, dims: n ? [{ k: 'num', v: n, t: 'i16', line: 0 }] : [], line: 0 }), xyz = () => ['x', 'y', 'z'].map(n => fld(n, 'f')), obj = (name, o) => fld(name, { obj: o }), noop = (...a) => V0(() => 0, ...a), optional = d => atLeast(0, d), deref = p => p?.o ? p.o[p.k] : p, put = (p, v) => { if (p?.o) p.o[p.k] = v };
Object.assign(LIBSTRUCTS, {
  vec_t: { lib: 'Adafruit_MPU6050', f: xyz() }, sensors_event_t: { lib: 'Adafruit_MPU6050', f: [fld('acceleration', { st: 'vec_t' }), fld('gyro', { st: 'vec_t' }), fld('temperature', 'f')] },
  'MFRC522::Uid': { lib: 'MFRC522', f: [fld('size', 'u8'), fld('uidByte', 'u8', 10), fld('sak', 'u8')] }, 'MFRC522::MIFARE_Key': { lib: 'MFRC522', f: [fld('keyByte', 'u8', 6)] },
  decode_results: { lib: 'IRrecv', f: [fld('value', 'u32'), fld('bits', 'i16'), fld('decode_type', 'i16'), fld('address', 'u16'), fld('command', 'u16')] }, IRData: { lib: 'IRrecv', f: [fld('protocol', 'u8'), fld('address', 'u16'), fld('command', 'u16'), fld('decodedRawData', 'u32'), fld('flags', 'u8'), fld('numberOfBits', 'u16')] }
});
LIB.SPI_ = { m: { begin: noop(), end: noop(), setClockDivider: noop('any'), beginTransaction: noop('any'), endTransaction: noop() } };

/* ---------- One wire ---------- */
LIB.OneWire = { need: 1, say: n => `Tell ${n} its pin: OneWire ${n}(2);`, args: ['i16'], make: (M, pin) => { M.hw.own(pin); return { pin } }, m: {} };
const probe = (M, o) => M.hw.wired('ds18', { DATA: o.wire?.pin }), celsius = (M, o) => { const p = probe(M, o); return p ? Math.round(p.c.temp * 16 + (Math.random() - .5)) / 16 : -127 };
LIB.DallasTemperature = {
  need: 1, say: n => `Give ${n} its data wire: DallasTemperature ${n}(&oneWire);`, args: ['any'], make: (M, w) => ({ wire: deref(w), t: -127 }), m: {
    begin: noop(), requestTemperatures: V0((M, o) => { M.us += 94000; o.t = celsius(M, o) }), getTempCByIndex: n2('f', (M, o, i) => i ? -127 : o.t, 'u8'), getTempFByIndex: n2('f', (M, o, i) => (i ? -127 : o.t) * 1.8 + 32, 'u8'), getDeviceCount: n2('u8', (M, o) => probe(M, o) ? 1 : 0), setResolution: noop('u8'), setWaitForConversion: noop('bool'), isConversionComplete: n2('bool', () => 1), toFahrenheit: n2('f', (M, o, c) => c * 1.8 + 32, 'f')
  }
};

/* ---------- Motion and air pressure ---------- */
const jitter = k => (Math.random() - .5) * k, motion = M => { const p = M.hw.wired('mpu', M.hw.bus); if (!p) return null; const r = p.c.x * Math.PI / 180, q = p.c.y * Math.PI / 180, s = p.c.shake ? 14 : .04, g = 9.81; return { a: [-g * Math.sin(q) + jitter(s), g * Math.sin(r) * Math.cos(q) + jitter(s), g * Math.cos(r) * Math.cos(q) + jitter(s)], g: [0, 0, 0].map(() => jitter(p.c.shake ? 5 : .02)), t: 31 + jitter(.1) } };
LIB.Adafruit_MPU6050 = {
  need: 0, make: () => ({}), m: {
    begin: atLeast(0, n2('bool', M => M.hw.i2c('mpu') ? 1 : 0, 'any', 'any', 'any')), getEvent: n2('bool', (M, o, a, g, t) => { M.us += 600; const v = motion(M); if (!v) return 0; const set = (p, k, q) => { const e = deref(p); if (e) [e[k].x, e[k].y, e[k].z] = q }; set(a, 'acceleration', v.a); set(g, 'gyro', v.g); const e = deref(t); if (e) e.temperature = v.t; return 1 }, 'any', 'any', 'any'),
    ...Object.fromEntries(['setAccelerometerRange', 'setGyroRange', 'setFilterBandwidth', 'setCycleRate', 'enableSleep', 'enableCycle'].map(n => [n, noop('any')])), getAccelerometerRange: n2('i16', () => 2), getGyroRange: n2('i16', () => 1), getFilterBandwidth: n2('i16', () => 4)
  }
};
const raw16 = v => Math.max(-32768, Math.min(32767, Math.round(v))), rawMotion = M => { M.us += 600; const v = motion(M) || { a: [0, 0, 0], g: [0, 0, 0], t: 0 }; return [...v.a.map(x => raw16(x / 9.81 * 16384)), ...v.g.map(x => raw16(x * 57.3 * 131))] };
LIB.MPU6050 = { need: 0, make: () => ({}), m: { initialize: noop(), testConnection: n2('bool', M => M.hw.i2c('mpu') ? 1 : 0), getMotion6: V0((M, o, ...p) => rawMotion(M).forEach((v, i) => put(p[i], v)), ...few(6)), getAcceleration: V0((M, o, ...p) => rawMotion(M).slice(0, 3).forEach((v, i) => put(p[i], v)), ...few(3)), getRotation: V0((M, o, ...p) => rawMotion(M).slice(3).forEach((v, i) => put(p[i], v)), ...few(3)), ...Object.fromEntries(['getAccelerationX', 'getAccelerationY', 'getAccelerationZ', 'getRotationX', 'getRotationY', 'getRotationZ'].map((n, i) => [n, n2('i16', M => rawMotion(M)[i])])) } };
const air = M => M.hw.wired('bmp', M.hw.bus);
LIB.Adafruit_BMP280 = {
  need: 0, args: few(4), make: () => ({}), m: {
    begin: atLeast(0, n2('bool', (M, o, a = 0x77) => M.hw.i2c('bmp') && a === 0x76 ? 1 : 0, 'i16', 'any')), readTemperature: n2('f', M => { M.us += 500; const p = air(M); return p ? p.c.temp + jitter(.04) : NaN }), readPressure: n2('f', M => { M.us += 500; const p = air(M); return p ? p.c.hpa * 100 + jitter(5) : NaN }), readAltitude: optional(n2('f', (M, o, s = 1013.25) => { M.us += 500; const p = air(M); return p ? 44330 * (1 - Math.pow((p.c.hpa + jitter(.03)) / s, .1903)) : NaN }, 'f')), setSampling: atLeast(0, noop(...few(5)))
  }
};

/* ---------- Weight ---------- */
const load = (M, o) => { M.us += 100; const p = M.hw.wired('hx711', { DT: o.dt, SCK: o.sck }); return p ? 84000 + p.c.g * 420 + jitter(160) : 0 }, meanOf = (M, o, n = 1) => { let s = 0; for (let i = 0; i < n; i++) { if (i) M.us += 12500; s += load(M, o) } return s / n };
LIB.HX711 = {
  need: 0, make: () => ({ dt: -1, sck: -1, k: 1, off: 0 }), m: {
    begin: atLeast(2, V0((M, o, d, s) => { M.hw.own(d); M.hw.own(s); o.dt = d; o.sck = s }, 'u8', 'u8', 'u8')), is_ready: n2('bool', (M, o) => M.hw.wired('hx711', { DT: o.dt, SCK: o.sck }) ? 1 : 0), wait_ready: atLeast(0, noop('u32')), wait_ready_timeout: optional(n2('bool', (M, o) => M.hw.wired('hx711', { DT: o.dt, SCK: o.sck }) ? 1 : 0, 'u32', 'u32')), read: n2('i32', (M, o) => load(M, o)), read_average: optional(n2('i32', meanOf, 'u8')), get_value: optional(n2('f', (M, o, n) => meanOf(M, o, n) - o.off, 'u8')), get_units: optional(n2('f', (M, o, n) => (meanOf(M, o, n) - o.off) / o.k, 'u8')),
    tare: optional(V0((M, o, n = 10) => { o.off = meanOf(M, o, n) }, 'u8')), set_scale: optional(V0((M, o, k = 1) => { o.k = k || 1 }, 'f')), get_scale: n2('f', (M, o) => o.k), set_offset: optional(V0((M, o, v = 0) => { o.off = v }, 'i32')), get_offset: n2('i32', (M, o) => o.off), power_down: noop(), power_up: noop(), set_gain: optional(noop('u8'))
  }
};

/* ---------- RFID ---------- */
const KINDS = { 0x08: 'MIFARE 1KB', 0x00: 'MIFARE Ultralight or Ultralight C' }, nearCard = (M, o) => { const p = M.hw.wired('rfid', { SDA: o.ss, ...M.hw.fastBus, RST: o.rst }); return p ? p.c.card : 0 };
LIB.MFRC522 = {
  need: 2, say: n => `Tell ${n} its SDA and RST pins: MFRC522 ${n}(10, 9);`, args: ['u8', 'u8'], make: (M, ss, rst) => { for (const p of [ss, rst]) M.hw.own(p); return { ss, rst, on: false, asleep: 0, uid: { size: 0, uidByte: Array(10).fill(0), sak: 0 } } }, fields: { uid: fld('uid', { st: 'MFRC522::Uid' }) }, m: {
    PCD_Init: atLeast(0, V0((M, o) => { o.on = true }, 'any', 'any')), PCD_DumpVersionToSerial: V0((M, o) => M.serial(M.hw.wired('rfid', { SDA: o.ss, ...M.hw.fastBus }) ? 'Firmware Version: 0x92 = v2.0\n' : 'Firmware Version: 0x0 = (unknown)\nWARNING: Communication failure, is the MFRC522 properly connected?\n')), PCD_StopCrypto1: noop(), PCD_SetAntennaGain: noop('u8'), PCD_PerformSelfTest: n2('bool', () => 1),
    PICC_IsNewCardPresent: n2('bool', (M, o) => { M.us += 2500; const c = o.on ? nearCard(M, o) : 0; if (!c) { o.asleep = 0; return 0 } return c === o.asleep ? 0 : 1 }), PICC_ReadCardSerial: n2('bool', (M, o) => { const c = nearCard(M, o); if (!c) return 0; CARDID[c].forEach((b, i) => { o.uid.uidByte[i] = b }); o.uid.size = 4; o.uid.sak = 8; return 1 }), PICC_HaltA: n2('u8', (M, o) => { o.asleep = nearCard(M, o); return 0 }),
    PICC_GetType: n2('u8', (M, o, s) => s, 'u8'), PICC_GetTypeName: n2('str', (M, o, s) => KINDS[s] || 'Unknown type', 'u8'), PICC_DumpToSerial: V0((M, o) => { M.serial('Card UID: ' + o.uid.uidByte.slice(0, 4).map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ') + '\nPICC type: MIFARE 1KB\n'); o.asleep = nearCard(M, o) }, 'any')
  }
};

/* ---------- Infrared ---------- */
/* A new press gives its code. Holding a button gives a repeat code every 0.11 s, like the real NEC signal,
   but the first repeat waits a little longer, so that a click counts once */
const irRead = (M, o) => { M.us += 20; if (o.full || !o.on) return null; const p = M.hw.wired('ir', { OUT: o.pin }), h = p && HOLD.get(p.id); if (!h) return null; if (o.n !== h.n) { if (o.n === undefined && !h.down) { o.n = h.n; return null } o.n = h.n; o.t = M.us + 200000; o.full = true; return { cmd: REMOTE[h.k][1], again: 0 } } if (h.down && M.us - o.t > 110000) { o.t = M.us; o.full = true; return { cmd: REMOTE[h.k][1], again: 1 } } return null };
LIB.IRrecv = {
  need: 1, say: n => `Tell ${n} its pin: IRrecv ${n}(2);`, args: ['i16', 'any'], make: (M, pin) => { M.hw.own(pin); return { pin, on: false, full: false, decodedIRData: { protocol: 0, address: 0, command: 0, decodedRawData: 0, flags: 0, numberOfBits: 0 } } }, fields: { decodedIRData: fld('decodedIRData', { st: 'IRData' }) }, m: {
    enableIRIn: V0((M, o) => { o.on = true }), begin: atLeast(1, V0((M, o, p) => { o.pin = p; o.on = true; M.hw.own(p) }, 'i16', 'any', 'any')), start: V0((M, o) => { o.on = true }), stop: V0((M, o) => { o.on = false }), blink13: noop('bool'), resume: V0((M, o) => { o.full = false }), isIdle: n2('bool', () => 1), printIRResultShort: V0((M, o) => { const d = o.decodedIRData; M.serial(`Protocol=NEC Address=0x${d.address.toString(16).toUpperCase()} Command=0x${d.command.toString(16).toUpperCase()} Raw-Data=0x${d.decodedRawData.toString(16).toUpperCase()} 32 bits LSB first\n`) }, 'any'),
    decode: optional(n2('bool', (M, o, r) => { const s = irRead(M, o); if (!s) return 0; Object.assign(o.decodedIRData, { protocol: 8, address: 0, command: s.cmd, decodedRawData: s.again ? 0 : irWord(s.cmd), flags: s.again, numberOfBits: s.again ? 0 : 32 }); const e = deref(r); if (e) Object.assign(e, { value: s.again ? 0xFFFFFFFF : irCode(s.cmd), bits: s.again ? 0 : 32, decode_type: 3, address: 0, command: s.cmd }); return 1 }, 'any'))
  }
};
LIB.IrReceiver_ = { ...LIB.IRrecv, args: undefined, make: () => ({ pin: -1, on: false, full: false, decodedIRData: { protocol: 0, address: 0, command: 0, decodedRawData: 0, flags: 0, numberOfBits: 0 } }) };

/* ---------- A second serial port ---------- */
const sendOut = (M, o, s) => { M.us += s.length * 1e7 / o.baud; M.hw.send(o.tx, s, o.baud) };
LIB.SoftwareSerial = {
  need: 2, say: n => `Tell ${n} its RX and TX pins: SoftwareSerial ${n}(2, 3);`, args: ['i16', 'i16', 'any'], make: (M, rx, tx) => { M.hw.own(rx); M.hw.own(tx); const o = { rx: [], rxPin: rx, tx, baud: 9600 }; (M.softs = M.softs || []).push(o); return o }, m: {
    begin: V0((M, o, b) => { o.baud = b || 9600 }, 'u32'), listen: n2('bool', () => 1), isListening: n2('bool', () => 1), overflow: n2('bool', () => 0), end: noop(), flush: noop(), setTimeout: noop('u32'), print: { print: sendOut }, println: { print: (M, o, s) => sendOut(M, o, s + '\r\n') }, write: { t: 'void', any: 1, f: (M, o, x) => sendOut(M, o, typeof x === 'number' ? String.fromCharCode(x & 255) : arrStr(x)) },
    ...incoming((M, o, all) => { M.hw.feed(o, all); return o.rx })
  }
};

/* Serial1 and its friends: serial ports with pins of their own */
for (let i = 0; i < 5; i++) LIB[`Serial${i}_`] = { make: M => { const [, rx, tx] = M.mc.ports.find(q => q[0] === 'Serial' + i), o = { rx: [], rxPin: rx, tx, baud: 9600 }; M.hw.own(rx); M.hw.own(tx); (M.softs = M.softs || []).push(o); return o }, m: { ...LIB.SoftwareSerial.m, begin: optional(V0((M, o, b, more) => { o.baud = b || 9600 }, 'u32', 'any')) } };

/* ---------- GPS: reads the real text the module sends ---------- */
const readOnce = o => { o.fresh = 0; return o.v ?? 0 }, gpsValue = (names, more = {}) => ({ need: 0, make: () => ({ v: null, fresh: 0 }), m: { isValid: n2('bool', (M, o) => o.v === null ? 0 : 1), isUpdated: n2('bool', (M, o) => o.fresh), age: n2('u32', (M, o) => o.at ? (M.us - o.at) / 1000 : 0xFFFFFFFF), ...Object.fromEntries(Object.entries(names).map(([n, [t, f]]) => [n, n2(t, (M, o) => f(readOnce(o), o))])), ...more } });
LIB.TinyGPSLocation = gpsValue({ lat: ['f', v => v ? v[0] : 0], lng: ['f', v => v ? v[1] : 0] }); LIB.TinyGPSInteger = gpsValue({ value: ['u32', v => v] }); LIB.TinyGPSHDOP = gpsValue({ value: ['i32', v => v * 100], hdop: ['f', v => v] }); LIB.TinyGPSAltitude = gpsValue({ meters: ['f', v => v], feet: ['f', v => v * 3.28084], kilometers: ['f', v => v / 1000] }); LIB.TinyGPSSpeed = gpsValue({ kmph: ['f', v => v * 1.852], mph: ['f', v => v * 1.15078], mps: ['f', v => v * .514444], knots: ['f', v => v] }); LIB.TinyGPSCourse = gpsValue({ deg: ['f', v => v] });
LIB.TinyGPSTime = gpsValue({ value: ['u32', v => v], hour: ['u8', v => v / 1e4 | 0], minute: ['u8', v => (v / 100 | 0) % 100], second: ['u8', v => v % 100 | 0], centisecond: ['u8', () => 0] }); LIB.TinyGPSDate = gpsValue({ value: ['u32', v => v], day: ['u8', v => v / 1e4 | 0], month: ['u8', v => (v / 100 | 0) % 100], year: ['u16', v => 2000 + v % 100] });
const GPSF = { location: 'TinyGPSLocation', satellites: 'TinyGPSInteger', hdop: 'TinyGPSHDOP', altitude: 'TinyGPSAltitude', speed: 'TinyGPSSpeed', course: 'TinyGPSCourse', time: 'TinyGPSTime', date: 'TinyGPSDate' };
LIB.TinyGPSPlus = {
  need: 0, make: M => ({ line: '', chars: 0, good: 0, bad: 0, ...Object.fromEntries(Object.entries(GPSF).map(([n, t]) => [n, LIB[t].make(M)])) }), fields: Object.fromEntries(Object.entries(GPSF).map(([n, t]) => [n, obj(n, t)])), m: {
    encode: n2('bool', (M, o, c) => {
      o.chars++; if (c === 36) o.line = ''; if (c !== 10 && c !== 13) { o.line += String.fromCharCode(c); return 0 } const m = o.line.match(/^\$(.*)\*([0-9A-F]{2})$/); o.line = ''; if (!m) return 0; if ([...m[1]].reduce((x, ch) => x ^ ch.charCodeAt(0), 0) !== parseInt(m[2], 16)) { o.bad++; return 0 } o.good++;
      const f = m[1].split(','), set = (k, v) => { Object.assign(o[k], { v, fresh: 1, at: M.us }) }, deg = (v, s) => { const g = Math.floor(v / 100); return (g + (v % 100) / 60) * (s === 'S' || s === 'W' ? -1 : 1) }; if (f[1]) set('time', parseFloat(f[1])); if (f[0].endsWith('GGA') && f[6] !== '0') { set('location', [deg(+f[2], f[3]), deg(+f[4], f[5])]); set('satellites', +f[7]); set('hdop', +f[8]); set('altitude', +f[9]) } if (f[0].endsWith('RMC') && f[2] === 'A') { set('location', [deg(+f[3], f[4]), deg(+f[5], f[6])]); set('speed', +f[7]); set('course', +f[8]); set('date', +f[9]) } return 1
    }, 'i16'), charsProcessed: n2('u32', (M, o) => o.chars), sentencesWithFix: n2('u32', (M, o) => o.good), failedChecksum: n2('u32', (M, o) => o.bad), passedChecksum: n2('u32', (M, o) => o.good)
  }
};

/* ---------- SD card ---------- */
const tidyName = n => String(n).replace(/^\/+/, '').toUpperCase(), mounted = M => M.sdPin >= 0 ? M.hw.wired('sd', { CS: M.sdPin, ...M.hw.fastBus }) : null, busy = M => { M.sdAt = M.us; M.us += 900 }, addTo = (M, o, s) => { if (!o.ok || !o.w) return; o.f[o.n] = (o.f[o.n] || '') + s; o.pos = o.f[o.n].length; busy(M) }, rest0 = o => o.ok ? o.f[o.n].slice(o.pos) : '';
LIB.SD_ = {
  m: {
    begin: optional(n2('bool', (M, o, cs = 10) => { M.hw.own(cs); M.sdPin = cs; M.us += 20000; return !M.hw.circ || mounted(M) ? 1 : 0 }, 'i16', 'any')), exists: n2('bool', (M, o, n) => { const p = mounted(M); return p && tidyName(n) in cardOf(p.id) ? 1 : 0 }, 'str'), remove: n2('bool', (M, o, n) => { const p = mounted(M), f = p && cardOf(p.id), k = tidyName(n); if (!f || !(k in f)) return 0; delete f[k]; return 1 }, 'str'), mkdir: n2('bool', () => 1, 'str'),
    open: { t: { obj: 'File' }, a: ['str', 'any'], min: 1, f: (M, o, n, mode = 0) => { const p = mounted(M), k = tidyName(n); if (!p) return LIB.File.make(); const f = cardOf(p.id); if (!mode && !(k in f)) return LIB.File.make(); if (mode && !(k in f)) f[k] = ''; busy(M); return { ok: true, f, n: k, w: !!mode, pos: mode ? f[k].length : 0 } } }
  }
};
LIB.File = {
  need: 0, make: () => ({ ok: false, n: '', pos: 0 }), truth: o => o && o.ok ? 1 : 0, m: {
    print: { print: addTo }, println: { print: (M, o, s) => addTo(M, o, s + '\r\n') }, write: { t: 'void', any: 1, f: (M, o, x) => addTo(M, o, typeof x === 'number' ? String.fromCharCode(x & 255) : arrStr(x)) }, close: V0((M, o) => { o.ok = false }), flush: noop(), size: n2('u32', (M, o) => o.ok ? o.f[o.n].length : 0), position: n2('u32', (M, o) => o.pos), seek: n2('bool', (M, o, p) => { o.pos = p; return 1 }, 'u32'), name: n2('str', (M, o) => o.n), isDirectory: n2('bool', () => 0),
    available: n2('i16', (M, o) => rest0(o).length), read: n2('i16', (M, o) => { M.us += 12; const s = rest0(o); if (!s) return -1; o.pos++; return s.charCodeAt(0) }), peek: n2('i16', (M, o) => rest0(o).charCodeAt(0) || -1), readString: n2('str', (M, o) => { const s = rest0(o); o.pos += s.length; return s }), readStringUntil: n2('str', (M, o, c) => { const s = rest0(o), i = s.indexOf(String.fromCharCode(c)), r = i < 0 ? s : s.slice(0, i); o.pos += r.length + (i < 0 ? 0 : 1); return r }, 'char')
  }
};

/* ---------- Encoder, stepper with speed-up, and the 16-pin LCD ---------- */
/* The real library counts down when CLK changes first, so Encoder knob(CLK, DT) goes down when the knob turns to the right */
const turnsOf = (M, o) => { const at = (a, b) => M.hw.mem(M.hw.wired('enc', { CLK: a, DT: b })?.id)?.q; return -(at(o.a, o.b) ?? 0) || at(o.b, o.a) || 0 };
LIB.Encoder = { need: 2, say: n => `Tell ${n} its CLK and DT pins: Encoder ${n}(2, 3);`, args: ['u8', 'u8'], make: (M, a, b) => { M.hw.own(a); M.hw.own(b); return { a, b, off: 0 } }, m: { read: n2('i32', (M, o) => { M.us += 4; return turnsOf(M, o) + o.off }), write: V0((M, o, v) => { o.off = v - turnsOf(M, o) }, 'i32') } };
const COIL4 = [[1, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]], COIL8 = [[1, 0, 0, 0], [1, 0, 1, 0], [0, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 0], [0, 1, 0, 1], [0, 0, 0, 1], [1, 0, 0, 1]];
const oneStep = (M, o, d) => { o.pos += d; if (!o.set) { for (const p of o.pins) M.hw.pinMode(p, 1); o.set = 1 } if (o.mode === 1) { M.hw.write(o.pins[1], d > 0 ? 1 : 0); M.hw.write(o.pins[0], 1); M.hw.write(o.pins[0], 0) } else { const T = o.mode === 8 ? COIL8 : COIL4, n = T.length, b = T[(o.pos % n + n) % n]; o.pins.forEach((p, i) => M.hw.write(p, b[i])) } o.at = M.us };
const glideTo = (M, o) => { M.us += 6; const left = o.to - o.pos; if (!o.v) { if (!left) return 0; o.dir = Math.sign(left); o.v = Math.min(o.max, .676 * Math.sqrt(2 * o.acc)); o.at = M.us - 1e6 / o.v } if (M.us - o.at < 1e6 / o.v) return 1; oneStep(M, o, o.dir); const d = o.to - o.pos, stop = o.v * o.v / (2 * o.acc); if (!d && stop <= 1.5) { o.v = 0; return 0 } const v2 = o.v * o.v + (Math.sign(d) === o.dir && stop < Math.abs(d) ? 2 : -2) * o.acc; o.v = v2 <= 0 ? 0 : Math.min(o.max, Math.sqrt(v2)); return 1 };
const cruise = (M, o) => { M.us += 4; if (!o.spd || M.us - (o.at || 0) < 1e6 / Math.abs(o.spd)) return 0; oneStep(M, o, Math.sign(o.spd)); return 1 }, arrive = function* (M, o) { while (glideTo(M, o)) yield* M.wait(Math.max(20, Math.min(2000, 1e6 / (o.v || 1e6) - (M.us - o.at)))) };
LIB.AccelStepper = {
  need: 3, say: n => `Tell ${n} its kind and pins: AccelStepper ${n}(1, stepPin, dirPin);`, args: ['i16', 'i16', 'i16', 'i16', 'i16', 'any'], make: (M, mode, ...p) => { const pins = p.slice(0, mode === 1 ? 2 : 4); for (const n of pins) M.hw.own(n); return { mode, pins, pos: 0, to: 0, v: 0, max: 1, acc: 1, spd: 0, dir: 1, at: 0 } }, m: {
    setMaxSpeed: V0((M, o, v) => { o.max = Math.max(.01, Math.abs(v)); o.v = Math.min(o.v, o.max) }, 'f'), maxSpeed: n2('f', (M, o) => o.max), setAcceleration: V0((M, o, a) => { o.acc = Math.max(.01, Math.abs(a)) }, 'f'), setSpeed: V0((M, o, v) => { o.spd = Math.max(-o.max, Math.min(o.max, v)) }, 'f'), speed: n2('f', (M, o) => o.v ? o.v * o.dir : o.spd), moveTo: V0((M, o, p) => { o.to = p }, 'i32'), move: V0((M, o, d) => { o.to = o.pos + d }, 'i32'), run: n2('bool', glideTo), runSpeed: n2('bool', cruise), distanceToGo: n2('i32', (M, o) => o.to - o.pos), targetPosition: n2('i32', (M, o) => o.to), currentPosition: n2('i32', (M, o) => o.pos), setCurrentPosition: V0((M, o, p) => { o.pos = o.to = p; o.v = 0 }, 'i32'), isRunning: n2('bool', (M, o) => o.v || o.to !== o.pos ? 1 : 0),
    stop: V0((M, o) => { if (o.v) o.to = o.pos + o.dir * Math.ceil(o.v * o.v / (2 * o.acc)) }), runToPosition: { t: 'void', a: [], gen: arrive }, runToNewPosition: { t: 'void', a: ['i32'], gen: function* (M, o, p) { o.to = p; yield* arrive(M, o) } }, runSpeedToPosition: { t: 'bool', a: [], gen: function* (M, o) { if (o.to === o.pos) return 0; o.spd = Math.abs(o.spd) * Math.sign(o.to - o.pos); cruise(M, o); return 1 } }, setEnablePin: noop('i16'), enableOutputs: noop(), disableOutputs: noop(), setMinPulseWidth: noop('u16'), setPinsInverted: atLeast(0, noop('bool', 'bool', 'bool'))
  }
};
LIB.LiquidCrystal = { ...LIB.LiquidCrystal_I2C, need: 6, say: n => `Tell ${n} its pins: LiquidCrystal ${n}(12, 11, 5, 4, 3, 2);`, args: Array(11).fill('i16'), make: (M, ...p) => { const rw = p.length === 7 || p.length === 11, [rs, en, ...d] = rw ? [p[0], ...p.slice(2)] : p; for (const n of p) M.hw.own(n); return made(M, { kind: 'lcd16', rs, en, d: d.slice(-4), c: 0, r: 0, rows: 2, cols: 16, v: 0, ready: false, bl: true, buf: [Array(16).fill(' '), Array(16).fill(' ')] }) } };
