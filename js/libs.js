/* WireItUp — Arduino libraries for the modules. They act on the module directly instead of sending its real signals,
   so only the pins and the wiring have to be right. Methods get (M, object, ...arguments), as in arduino.js. */
'use strict';
Object.assign(LIBS, { 'Keypad.h': 'Keypad', 'Adafruit_GFX.h': 0, 'Adafruit_SSD1306.h': 'Adafruit_SSD1306', 'SPI.h': 0, 'TM1637Display.h': 'TM1637Display', 'LedControl.h': 'LedControl', 'Adafruit_NeoPixel.h': 'Adafruit_NeoPixel', 'Stepper.h': 'Stepper', 'RTClib.h': 'RTC_DS3231 RTC_DS1307 DateTime' });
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
  need: 2, say: n => `Tell ${n} how many LEDs it has and its pin: Adafruit_NeoPixel ${n}(8, 6, NEO_GRB + NEO_KHZ800);`, args: ['u16', 'i16', 'any'], make: (M, n, pin) => { M.hw.own(pin); return made(M, { kind: 'neo', n, pin, px: Array.from({ length: Math.min(n, 600) }, () => [0, 0, 0]), b: 255, shown: null }) }, m: {
    begin: V0(() => 0), show: V0((M, o) => { M.us += o.n * 30 + 50; if (M.hw.p[o.pin]) M.hw.outs.add(o.pin); o.shown = o.px.map(c => c.map(v => v * o.b >> 8)) }), clear: V0((M, o) => { o.px.forEach(c => c.fill(0)) }), setBrightness: V0((M, o, b) => { o.b = b + 1 }, 'u8'), getBrightness: n2('u8', (M, o) => o.b - 1), numPixels: n2('u16', (M, o) => o.n), updateLength: V0(() => 0, 'u16'),
    setPixelColor: { t: 'void', any: 1, f: (M, o, i, ...c) => { if (o.px[i]) o.px[i] = rgb(c) } }, fill: { t: 'void', any: 1, f: (M, o, c = 0, a = 0, n = 0) => { for (let i = a; i < (n ? a + n : o.n); i++) if (o.px[i]) o.px[i] = rgb([c]) } }, getPixelColor: n2('u32', (M, o, i) => { const c = o.px[i] || [0, 0, 0]; return c[0] << 16 | c[1] << 8 | c[2] }, 'u16'),
    Color: atLeast(3, n2('u32', (M, o, r, g, b) => r << 16 | g << 8 | b, 'u8', 'u8', 'u8', 'u8')), ColorHSV: atLeast(1, n2('u32', (M, o, h, s = 255, v = 255) => hsv(h, s, v), 'i32', 'u8', 'u8')), gamma32: n2('u32', (M, o, c) => rgb([c]).reduce((s, v) => s * 256 + Math.round(255 * Math.pow(v / 255, 2.6)), 0), 'u32'), gamma8: n2('u8', (M, o, v) => Math.round(255 * Math.pow(v / 255, 2.6)), 'u8')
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
