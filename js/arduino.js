/* WireItUp — runs Arduino sketches in the browser.
   The sketch is read, checked and turned into small JavaScript functions. Numbers follow the rules of the board: int is 16-bit
   on an Uno, long is 32-bit, integer division drops the remainder, and values wrap around when they get too big. On the 32-bit boards
   int is 32-bit too, and char has no negative values.
   It covers the parts of C++ that beginner sketches use. It isn't a full C++ compiler. */
'use strict';
class SketchError extends Error { constructor(line, msg) { super(msg); this.line = line } }

const TYPES = { void: 'void', bool: 'bool', boolean: 'bool', char: 'char', byte: 'u8', uint8_t: 'u8', int8_t: 'i8', short: 'i16', int: 'i16', int16_t: 'i16', word: 'u16', uint16_t: 'u16', size_t: 'u16', long: 'i32', int32_t: 'i32', uint32_t: 'u32', float: 'f', double: 'f', String: 'str' };
const WRAP = { bool: x => x ? 1 : 0, char: x => (x << 24) >> 24, i8: x => (x << 24) >> 24, u8: x => x & 255, i16: x => (x << 16) >> 16, u16: x => x & 65535, i32: x => x | 0, u32: x => x >>> 0, f: x => Math.fround(x) };
const RANK = { bool: 0, char: 0, i8: 0, u8: 0, i16: 1, u16: 2, i32: 3, u32: 4, f: 5 }, BYRANK = ['i16', 'i16', 'u16', 'i32', 'u32', 'f'], SIZE = { bool: 1, char: 1, i8: 1, u8: 1, i16: 2, u16: 2, i32: 4, u32: 4, f: 4, str: 6 };
const isNum = t => typeof t === 'string' && t in RANK, isStr = t => t === 'str' || (t && t.arr === 'char') || (t && t.ptr === 'char');
let WIDE = false; // is the sketch being read for a 32-bit board?
const common = (a, b) => BYRANK[Math.max(RANK[a], RANK[b], WIDE ? 3 : 1)], wrap = t => WRAP[WIDE && t === 'char' ? 'u8' : t], typeWord = v => WIDE ? { int: 'i32', size_t: 'u32' }[v] || TYPES[v] : TYPES[v];
const typeName = t => typeof t !== 'string' ? t.arr ? typeName(t.arr) + ' array' : t.ptr ? typeName(t.ptr) + ' pointer' : t.st || t.obj || 'value' : (WIDE && { i16: 'short', i32: 'int', u32: 'unsigned int' }[t]) || ({ i16: 'int', u16: 'unsigned int', i32: 'long', u32: 'unsigned long', f: 'float', str: 'String', u8: 'byte', i8: 'int8_t', bool: 'bool' })[t] || t;
const arrStr = a => { if (typeof a === 'string') return a; if (a && a.o) a = a.o.slice(a.k); let s = ''; for (const c of a || []) { if (!c) break; s += String.fromCharCode(c & 255) } return s };

/* ---------- Built-in names ---------- */
const CONST = { HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, A6: 20, A7: 21, SDA: 18, SCL: 19, DEC: 10, HEX: 16, OCT: 8, BIN: 2, CHANGE: 1, FALLING: 2, RISING: 3, DHT11: 11, DHT22: 22, MSBFIRST: 1, LSBFIRST: 0, DEFAULT: 1, NULL: 0, nullptr: 0, INT_MAX: 32767, INT_MIN: -32768 };
const FCONST = { PI: Math.PI, TWO_PI: TAU, HALF_PI: Math.PI / 2, DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI, NAN: NaN };
const KEYWORDS = new Set('if else for while do switch case default break continue return true false const static volatile unsigned signed struct enum sizeof new delete class template typename public private namespace using goto try catch typedef virtual operator inline extern PROGMEM'.split(' '));
const LIBS = { 'Servo.h': 'Servo', 'LiquidCrystal_I2C.h': 'LiquidCrystal_I2C', 'DHT.h': 'DHT', 'Wire.h': 0, 'Arduino.h': 0, 'math.h': 0, 'stdlib.h': 0, 'string.h': 0, 'stdio.h': 0, 'avr/pgmspace.h': 0, 'Adafruit_Sensor.h': 0 };
const n2 = (t, f, ...a) => ({ t, f, a });       // t: result type, f: function(M, ...args), a: argument types
const BUILTIN = {
  pinMode: n2('void', (M, p, m) => M.hw.pinMode(p, m), 'i16', 'u8'), digitalWrite: n2('void', (M, p, v) => M.hw.write(p, v ? 1 : 0), 'i16', 'u8'), digitalRead: n2('i16', (M, p) => M.hw.read(p), 'i16'),
  analogRead: n2('i16', (M, p) => M.hw.aread(M.hw.analog(p)), 'i16'), analogWrite: n2('void', (M, p, v) => M.hw.pwm(p, v), 'i16', 'i16'), analogReference: n2('void', () => 0, 'u8'), analogReadResolution: n2('void', (M, b) => M.hw.finer('analogReadResolution', b), 'u8'), analogWriteResolution: n2('void', (M, b) => M.hw.finer('analogWriteResolution', b), 'u8'),
  millis: n2('u32', M => M.us / 1000), micros: n2('u32', M => Math.floor(M.us / 4) * 4), noTone: n2('void', (M, p) => M.hw.tone(p, 0), 'i16'),
  tone: { ...n2('void', (M, p, f, ms) => M.hw.tone(p, f, ms), 'i16', 'u16', 'u32'), min: 2 },
  sqrt: n2('f', (M, x) => Math.sqrt(x), 'f'), pow: n2('f', (M, a, b) => Math.pow(a, b), 'f', 'f'), sin: n2('f', (M, x) => Math.sin(x), 'f'), cos: n2('f', (M, x) => Math.cos(x), 'f'), tan: n2('f', (M, x) => Math.tan(x), 'f'), atan: n2('f', (M, x) => Math.atan(x), 'f'), atan2: n2('f', (M, a, b) => Math.atan2(a, b), 'f', 'f'), asin: n2('f', (M, x) => Math.asin(x), 'f'), acos: n2('f', (M, x) => Math.acos(x), 'f'), exp: n2('f', (M, x) => Math.exp(x), 'f'), log: n2('f', (M, x) => Math.log(x), 'f'), log10: n2('f', (M, x) => Math.log10(x), 'f'), floor: n2('f', (M, x) => Math.floor(x), 'f'), ceil: n2('f', (M, x) => Math.ceil(x), 'f'), fabs: n2('f', (M, x) => Math.abs(x), 'f'), fmod: n2('f', (M, a, b) => a % b, 'f', 'f'), round: n2('i32', (M, x) => Math.sign(x) * Math.round(Math.abs(x)), 'f'), radians: n2('f', (M, x) => x * Math.PI / 180, 'f'), degrees: n2('f', (M, x) => x * 180 / Math.PI, 'f'),
  map: n2('i32', (M, x, a, b, c, d) => { if (a === b) throw new SketchError(M.line, 'map() can’t divide by zero: its first range has no width.'); return Math.trunc((x - a) * (d - c) / (b - a)) + c }, 'i32', 'i32', 'i32', 'i32', 'i32'),
  random: { ...n2('i32', (M, a, b) => b === undefined ? (a > 0 ? Math.floor(Math.random() * a) : 0) : b > a ? a + Math.floor(Math.random() * (b - a)) : a, 'i32', 'i32'), min: 1 }, randomSeed: n2('void', () => 0, 'u32'),
  bitRead: n2('u8', (M, x, n) => (x >>> n) & 1, 'u32', 'u8'), bit: n2('u32', (M, n) => 1 << n, 'u8'), highByte: n2('u8', (M, x) => x >> 8, 'u16'), lowByte: n2('u8', (M, x) => x, 'u16'), word: n2('u16', (M, a, b) => a << 8 | b, 'u8', 'u8'),
  isDigit: n2('bool', (M, c) => c > 47 && c < 58, 'i16'), isAlpha: n2('bool', (M, c) => /[a-z]/i.test(String.fromCharCode(c)), 'i16'), isAlphaNumeric: n2('bool', (M, c) => /[a-z0-9]/i.test(String.fromCharCode(c)), 'i16'), isSpace: n2('bool', (M, c) => c === 32 || (c > 8 && c < 14), 'i16'), isUpperCase: n2('bool', (M, c) => c > 64 && c < 91, 'i16'), isLowerCase: n2('bool', (M, c) => c > 96 && c < 123, 'i16'), toupper: n2('i16', (M, c) => c > 96 && c < 123 ? c - 32 : c, 'i16'), tolower: n2('i16', (M, c) => c > 64 && c < 91 ? c + 32 : c, 'i16'), isnan: n2('bool', (M, x) => isNaN(x), 'f'),
  strlen: n2('u16', (M, s) => s.length, 'str'), strcmp: n2('i16', (M, a, b) => a < b ? -1 : a > b ? 1 : 0, 'str', 'str'), atoi: n2('i16', (M, s) => parseInt(s) || 0, 'str'), atol: n2('i32', (M, s) => parseInt(s) || 0, 'str'), atof: n2('f', (M, s) => parseFloat(s) || 0, 'str'),
  digitalPinToInterrupt: n2('i16', (M, p) => M.hw.intOf(p), 'i16'), detachInterrupt: n2('void', (M, k) => { delete M.irq[M.hw.pinOfInt(k)] }, 'i16'), interrupts: n2('void', M => { M.noirq = false }), noInterrupts: n2('void', M => { M.noirq = true }), sei: n2('void', M => { M.noirq = false }), cli: n2('void', M => { M.noirq = true }),
  shiftIn: n2('u8', (M, d, c, order) => { let v = 0; for (let i = 0; i < 8; i++) { M.hw.write(c, 1); v |= M.hw.read(d) << (order ? 7 - i : i); M.hw.write(c, 0) } return v }, 'i16', 'i16', 'u8'),
  shiftOut: n2('void', (M, d, c, order, v) => { for (let i = 0; i < 8; i++) { M.hw.write(d, (v >> (order ? 7 - i : i)) & 1); M.hw.write(c, 1); M.hw.write(c, 0) } }, 'i16', 'i16', 'u8', 'u8')
};
/* Library functions that take their time, so the sketch pauses inside them */
const WAITS = new Set(['step', 'waitForKey', 'runToPosition', 'runToNewPosition', 'runSpeedToPosition']), LIBSTRUCTS = {}, GLOBALS = { Serial: '', Serial0: '', Serial1: '', Serial2: '', Serial3: '', Serial4: '', Wire: '', SPI: 'SPI.h', SD: 'SD.h', IrReceiver: 'IRremote.h' }, libFile = v => Object.keys(LIBS).find(f => String(LIBS[f]).split(' ').includes(v)) || v + '.h';
/* Library objects: methods get (M, object, ...arguments) */
const pr = (M, o, s) => { for (const ch of s) { if (o.r < o.rows && o.c >= 0 && o.c < 16 && o.r < 2) o.buf[o.r][o.c] = ch; o.c++ } M.us += s.length * 250; o.v++ };
/* Reading what came in, for Serial and SoftwareSerial. rx(M, o, all) gives the list of waiting bytes */
const incoming = rx => ({
  available: n2('i16', (M, o) => rx(M, o).length), read: n2('i16', (M, o) => { const q = rx(M, o); return q.length ? q.shift() : -1 }), peek: n2('i16', (M, o) => { const q = rx(M, o); return q.length ? q[0] : -1 }),
  readString: n2('str', (M, o) => { const q = rx(M, o, true), s = String.fromCharCode(...q); q.length = 0; return s }), readStringUntil: n2('str', (M, o, c) => { const q = rx(M, o, true); let s = ''; while (q.length) { const x = q.shift(); if (x === c) break; s += String.fromCharCode(x) } return s }, 'char'),
  parseInt: n2('i32', (M, o) => { const q = rx(M, o, true), m = String.fromCharCode(...q).match(/-?\d+/); if (!m) { q.length = 0; return 0 } q.splice(0, m.index + m[0].length); return +m[0] }), parseFloat: n2('f', (M, o) => { const q = rx(M, o, true), m = String.fromCharCode(...q).match(/-?\d*\.?\d+/); if (!m) { q.length = 0; return 0 } q.splice(0, m.index + m[0].length); return +m[0] })
});
const LIB = {
  Servo: {
    make: () => ({ pin: -1, us: 1500 }), m: {
      attach: { ...n2('u8', (M, o, p) => { o.pin = p; M.servos.add(o); M.hw.own(p); return 1 }, 'i16', 'i16', 'i16'), min: 1 }, detach: n2('void', (M, o) => { o.pin = -1 }), attached: n2('bool', (M, o) => o.pin >= 0),
      write: n2('void', (M, o, a) => { o.us = a < 200 ? 544 + Math.max(0, Math.min(180, a)) / 180 * 1856 : a }, 'i16'), writeMicroseconds: n2('void', (M, o, u) => { o.us = Math.max(544, Math.min(2400, u)) }, 'i16'), read: n2('i16', (M, o) => Math.round((o.us - 544) / 1856 * 180))
    }
  },
  LiquidCrystal_I2C: {
    make: (M, a = 39, c = 16, r = 2) => { const o = { addr: a, cols: c, rows: r, c: 0, r: 0, bl: false, v: 0, ready: false, buf: [Array(16).fill(' '), Array(16).fill(' ')] }; M.lcds.push(o); return o }, args: ['u8', 'u8', 'u8'], m: {
      init: n2('void', (M, o) => { o.ready = true; M.us += 50000 }), begin: { ...n2('void', (M, o) => { o.ready = true }, 'u8', 'u8'), min: 0 }, backlight: n2('void', (M, o) => { o.bl = true; o.v++ }), noBacklight: n2('void', (M, o) => { o.bl = false; o.v++ }), display: n2('void', () => 0), noDisplay: n2('void', () => 0), cursor: n2('void', () => 0), noCursor: n2('void', () => 0), blink: n2('void', () => 0), noBlink: n2('void', () => 0),
      clear: n2('void', (M, o) => { o.buf.forEach(b => b.fill(' ')); o.c = o.r = 0; o.v++; M.us += 2000 }), home: n2('void', (M, o) => { o.c = o.r = 0; M.us += 2000 }), setCursor: n2('void', (M, o, c, r) => { o.c = c; o.r = r }, 'u8', 'u8'),
      print: { print: pr }, println: { print: pr }, write: n2('void', (M, o, c) => pr(M, o, c < 8 ? '▪' : String.fromCharCode(c)), 'u8'), createChar: { t: 'void', f: () => 0, any: 1 }
    }
  },
  DHT: {
    make: (M, p, t) => ({ pin: p, type: t }), args: ['u8', 'u8'], m: {
      begin: n2('void', (M, o) => M.hw.own(o.pin)), readTemperature: { ...n2('f', (M, o, f) => { M.us += 25000; const r = M.hw.dht(o.pin, o.type); return r ? f ? r[0] * 1.8 + 32 : r[0] : NaN }, 'bool'), min: 0 }, readHumidity: n2('f', (M, o) => { const r = M.hw.dht(o.pin, o.type); return r ? r[1] : NaN }),
      computeHeatIndex: { ...n2('f', (M, o, t, h, f) => { const T = f ? t : t * 1.8 + 32, H = -42.379 + 2.04901523 * T + 10.14333127 * h - .22475541 * T * h - .00683783 * T * T - .05481717 * h * h + .00122874 * T * T * h + .00085282 * T * h * h - .00000199 * T * T * h * h, r = T < 80 ? .5 * (T + 61 + (T - 68) * 1.2 + h * .094) : H; return f ? r : (r - 32) / 1.8 }, 'f', 'f', 'bool'), min: 2 }
    }
  },
  Serial_: {
    m: {
      begin: { ...n2('void', (M, o, b) => { M.baud = M.port.baud = b }, 'u32', 'u8'), min: 1 }, end: n2('void', () => 0), flush: n2('void', M => { M.us = Math.max(M.us, M.txEnd) }), setTimeout: n2('void', () => 0, 'u32'),
      print: { print: (M, o, s) => M.serial(s) }, println: { print: (M, o, s) => M.serial(s + '\r\n') }, write: { t: 'void', any: 1, f: (M, o, x) => M.serial(typeof x === 'number' ? String.fromCharCode(x & 255) : arrStr(x)) },
      ...incoming((M, o, all) => { M.hw.feed(M.port, all); return M.rx })
    }
  },
  Wire_: { m: { begin: n2('void', () => 0) } }
};
/* String methods: (M, text, ...arguments). `set` ones change the variable. */
const STR = {
  length: n2('u16', (M, s) => s.length), charAt: n2('char', (M, s, i) => s.charCodeAt(i) || 0, 'u16'), indexOf: { t: 'i16', any: 1, f: (M, s, x, f) => s.indexOf(typeof x === 'number' ? String.fromCharCode(x) : arrStr(x), f) }, lastIndexOf: { t: 'i16', any: 1, f: (M, s, x) => s.lastIndexOf(typeof x === 'number' ? String.fromCharCode(x) : arrStr(x)) },
  substring: { ...n2('str', (M, s, a, b) => s.substring(a, b), 'u16', 'u16'), min: 1 }, toInt: n2('i32', (M, s) => parseInt(s) || 0), toFloat: n2('f', (M, s) => parseFloat(s) || 0), startsWith: n2('bool', (M, s, x) => s.startsWith(x), 'str'), endsWith: n2('bool', (M, s, x) => s.endsWith(x), 'str'), equals: n2('bool', (M, s, x) => s === x, 'str'), equalsIgnoreCase: n2('bool', (M, s, x) => s.toLowerCase() === x.toLowerCase(), 'str'), compareTo: n2('i16', (M, s, x) => s < x ? -1 : s > x ? 1 : 0, 'str'), c_str: n2('str', (M, s) => s), isEmpty: n2('bool', (M, s) => !s.length), reserve: n2('bool', () => 1, 'u16'),
  trim: { set: 1, f: (M, s) => s.trim() }, toUpperCase: { set: 1, f: (M, s) => s.toUpperCase() }, toLowerCase: { set: 1, f: (M, s) => s.toLowerCase() }, replace: { set: 1, any: 1, f: (M, s, a, b) => s.split(typeof a === 'number' ? String.fromCharCode(a) : arrStr(a)).join(typeof b === 'number' ? String.fromCharCode(b) : arrStr(b)) }, remove: { set: 1, any: 1, f: (M, s, i, n) => s.slice(0, i) + (n === undefined ? '' : s.slice(i + n)) }, concat: { set: 1, cat: 1 }, setCharAt: { set: 1, any: 1, f: (M, s, i, c) => i < s.length ? s.slice(0, i) + String.fromCharCode(c) + s.slice(i + 1) : s }
};
const show = (v, t, fmt) => {
  if (isStr(t)) return arrStr(v); if (t === 'char') return fmt === undefined ? String.fromCharCode(v & 255) : v.toString(fmt).toUpperCase(); if (t === 'f') { if (isNaN(v)) return 'nan'; if (!isFinite(v)) return 'inf'; return v.toFixed(fmt === undefined ? 2 : Math.max(0, Math.min(10, fmt))) }
  if (fmt && fmt !== 10) return (v < 0 ? v >>> 0 : v).toString(fmt).toUpperCase(); return String(v);
};
const sprintf = (f, args) => { let i = 0; return f.replace(/%([-0]*)(\d*)(?:\.\d+)?(?:l|h)*([duixXcsfgo%])/g, (_, fl, w, c) => { if (c === '%') return '%'; const v = args[i++]; let s = c === 's' ? arrStr(v ?? '') : c === 'c' ? String.fromCharCode(v) : c === 'x' ? (v >>> 0).toString(16) : c === 'X' ? (v >>> 0).toString(16).toUpperCase() : c === 'f' || c === 'g' ? '?' : String(Math.trunc(v ?? 0)); w = +w || 0; return fl.includes('-') ? s.padEnd(w) : fl.includes('0') ? (s[0] === '-' ? '-' + s.slice(1).padStart(w - 1, '0') : s.padStart(w, '0')) : s.padStart(w) }) };

/* ---------- 1. Split the text into tokens ---------- */
function tokenize(src, base = 1) {
  const out = [], macros = {}, libs = new Set(); let i = 0, line = base; const n = src.length, bad = m => { throw new SketchError(line, m) };
  const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|0[xX][\da-fA-F]+[uUlL]*|0[bB][01]+[uUlL]*|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?[uUlLfF]*|[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'|<<=|>>=|\+\+|--|->|&&|\|\||[-+*/%&|^=!<>]=|<<|>>|::|[-+*/%&|^~!<>=?:;,.(){}[\]]/y;
  const esc = s => s.replace(/\\(x[\da-fA-F]{1,2}|[0-7]{1,3}|.)/g, (_, c) => c[0] === 'x' && c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : ({ n: '\n', t: '\t', r: '\r' })[c] || c);
  let fresh = true, skip = 0;
  while (i < n) {
    if (src[i] === '#' && fresh) {
      let e = src.indexOf('\n', i); while (e > 0 && src[e - 1] === '\\') e = src.indexOf('\n', e + 1); if (e < 0) e = n; const d = src.slice(i, e).replace(/\/\/.*$/, '').trim(); let m;
      if ((m = d.match(/^#\s*include\s*[<"]([^>"]+)[>"]/))) { if (!(m[1] in LIBS)) bad(`The library ${m[1]} isn’t built in. ${mcuOf(uno()).real ? 'Choose Real compiler above the code to use it.' : 'Real compiler can use it, on an Uno, Nano, Pro Mini or Mega.'}`); for (const l of (LIBS[m[1]] || '').split(' ')) if (l) libs.add(l) }
      else if ((m = d.match(/^#\s*define\s+(\w+)(\(([^)]*)\))?\s*([\s\S]*)$/))) macros[m[1]] = { params: m[2] ? m[3].split(',').map(s => s.trim()) : null, body: tokenize(m[4], line).toks.slice(0, -1) };
      else if (/^#\s*(ifdef|ifndef|if|else|elif|endif|undef|pragma)/.test(d)) { if (/^#\s*if\s+0/.test(d)) skip = out.length + 1; if (/^#\s*endif/.test(d) && skip) { out.length = skip - 1; skip = 0 } } else bad('I don’t understand this line: ' + d);
      line += (src.slice(i, e).match(/\n/g) || []).length; i = e; continue;
    }
    re.lastIndex = i; const m = re.exec(src);
    if (!m) { if (src[i] === '"') bad('This text is missing its closing quote (").'); if (src[i] === "'") bad('Single quotes hold one character. Use double quotes for text.'); if (src[i] === '/' && src[i + 1] === '*') bad('This comment is never closed with */.'); bad(`Unexpected character: ${src[i]}`) }
    const s = m[0], c = s[0]; i += s.length;
    if (/^\s|^\/\/|^\/\*/.test(s)) { const nl = (s.match(/\n/g) || []).length; if (nl) { line += nl; fresh = true } continue }
    fresh = false;
    if (/^\d|^\.\d/.test(s)) {
      const hex = /^0[xXbB]/.test(s), f = !hex && /[.eEfF]/.test(s), u = /u/i.test(s.replace(/^0x[\da-f]*/i, m => hex ? m.replace(/[ul]+$/i, '') : m)), l = /l/i.test(s); let v = hex ? Number(s.replace(/[uUlL]+$/, '')) : parseFloat(s); if (!hex && !f && /^0\d/.test(s)) v = parseInt(s, 8);
      out.push({ k: 'num', v, t: f ? 'f' : u ? v > 65535 || l ? 'u32' : 'u16' : l ? v > 2147483647 ? 'u32' : 'i32' : v > 2147483647 ? 'u32' : v > 65535 || (v > 32767 && !hex) ? 'i32' : v > 32767 ? 'u16' : 'i16', line });
    } else if (c === '"') { const v = esc(s.slice(1, -1)), p = out[out.length - 1]; if (p && p.k === 'str') p.v += v; else out.push({ k: 'str', v, line }) }
    else if (c === "'") out.push({ k: 'chr', v: esc(s.slice(1, -1)).charCodeAt(0), line });
    else if (/[A-Za-z_]/.test(c)) out.push(/^B[01]{1,8}$/.test(s) ? { k: 'num', v: parseInt(s.slice(1), 2), t: 'i16', line } : { k: 'id', v: s, line }); else out.push({ k: 'op', v: s, line });
  }
  out.push({ k: 'end', v: 'the end of the sketch', line });
  return { toks: out, macros, libs };
}
function expand(toks, macros, hide = new Set()) {
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], m = t.k === 'id' && !hide.has(t.v) && Object.prototype.hasOwnProperty.call(macros, t.v) ? macros[t.v] : null;
    if (!m) { out.push(t); continue }
    let body = m.body.map(b => ({ ...b, line: t.line }));
    if (m.params) {
      if (!toks[i + 1] || toks[i + 1].v !== '(') { out.push(t); continue } let d = 0, args = [[]], j = i + 1;
      for (; j < toks.length; j++) { const x = toks[j]; if (x.k === 'op' && /[([{]/.test(x.v) && d++ === 0) continue; if (x.k === 'op' && /[)\]}]/.test(x.v) && --d === 0) break; if (x.v === ',' && x.k === 'op' && d === 1) args.push([]); else args[args.length - 1].push(x) }
      i = j; body = body.flatMap(b => { const k = b.k === 'id' ? m.params.indexOf(b.v) : -1; return k < 0 ? [b] : args[k] || [] });
    }
    out.push(...expand(body, macros, new Set([...hide, t.v])));
  }
  return out;
}

/* ---------- 2. Read the tokens into a tree ---------- */
class Parser {
  constructor(src) { const { toks, macros, libs } = tokenize(src); this.libs = libs; this.T = expand(toks, macros); this.i = 0; this.structs = Object.fromEntries(Object.entries(LIBSTRUCTS).filter(([, s]) => libs.has(s.lib)).map(([n, s]) => [n, s.f])); this.enums = {} }
  get t() { return this.T[this.i] }
  is(v, o = 0) { const t = this.T[this.i + o]; return t && (t.k === 'op' || t.k === 'id') && t.v === v }
  eat(v) { if (this.is(v)) { this.i++; return true } return false }
  fail(msg, line) { throw new SketchError(line || this.t.line, msg) }
  need(v, where = '') {
    if (this.eat(v)) return; const p = this.T[this.i - 1] || this.t, q = this.t;
    if (v === ';') this.fail(`Missing ; after “${p.v}”${where}.`, p.line); if (v === '}') this.fail('A { was never closed with }.', q.line); this.fail(`Expected ${v} but found “${q.v}”${where}.`, q.line);
  }
  name() { const t = this.t; if (t.k !== 'id') this.fail(`Expected a name but found “${t.v}”.`); if (KEYWORDS.has(t.v)) this.fail(`“${t.v}” is a C++ word, so it can’t be used as a name.`); this.i++; return t.v }
  typeAhead(o = 0) { const t = this.T[this.i + o]; if (!t || t.k !== 'id') return false; if (/^(const|static|volatile|unsigned|signed|struct)$/.test(t.v)) return true; if (Object.prototype.hasOwnProperty.call(TYPES, t.v)) return !(this.is('(', o + 1)); return (Object.prototype.hasOwnProperty.call(this.structs, t.v) || Object.prototype.hasOwnProperty.call(this.enums, t.v) || (t.v in LIB && !t.v.endsWith('_'))) && !this.is('(', o + 1) }
  type() {
    const r = { t: null, const: false, static: false }; let sign = '', long = 0;
    for (; ;) {
      const v = this.t.k === 'id' ? this.t.v : '';
      if (v === 'const' || v === 'constexpr') { r.const = true; this.i++ } else if (v === 'static') { r.static = true; this.i++ } else if (v === 'volatile' || v === 'inline' || v === 'struct' || v === 'PROGMEM') this.i++;
      else if (v === 'unsigned' || v === 'signed') { sign = v; this.i++ } else if (v === 'long') { long++; this.i++ } else if (!r.t && !(long && v !== 'int' && v !== 'double') && Object.prototype.hasOwnProperty.call(TYPES, v)) { r.t = typeWord(v); this.i++ }
      else if (!r.t && !sign && !long && Object.prototype.hasOwnProperty.call(this.structs, v)) { r.t = { st: v }; this.i++ } else if (!r.t && !sign && !long && Object.prototype.hasOwnProperty.call(this.enums, v)) { r.t = WIDE ? 'i32' : 'i16'; this.i++ }
      else if (!r.t && !sign && !long && v in LIB && !v.endsWith('_')) { if (!this.libs.has(v)) this.fail(`Add #include <${libFile(v)}> at the top to use ${v}.`); r.t = { obj: v }; this.i++ } else break;
    }
    if (long) r.t = r.t === 'f' ? 'f' : 'i32'; if (!r.t && sign) r.t = WIDE ? 'i32' : 'i16'; if (!r.t) this.fail(`“${this.t.v}” isn’t a type I know.`);
    if (sign === 'unsigned') r.t = { i16: 'u16', i32: 'u32', char: 'u8', i8: 'u8' }[r.t] || r.t; return r;
  }
  /* name, *name, &name, name[3][4] */
  declarator(base) {
    let t = base.t, ref = false, ptr = 0; while (this.is('*') || this.is('&') || this.is('const')) { if (this.eat('*')) ptr++; else if (this.eat('&')) ref = true; else this.i++ }
    const line = this.t.line, name = this.name(), dims = [];
    while (this.eat('[')) { dims.push(this.is(']') ? null : this.expr()); this.need(']') }
    if (ptr) t = t === 'char' && (base.const || dims.length || this.is('=')) ? 'str' : { ptr: t }; return { name, t, dims, ref, line };
  }
  program() {
    const fns = {}, globals = [];
    while (this.t.k !== 'end') {
      if (this.eat(';')) continue;
      if (this.is('struct') && this.is('{', 2)) { this.struct(); continue } if (this.is('typedef')) { this.i++; if (this.is('struct') || this.is('enum')) { if (this.is('enum')) this.enum(true); else this.struct(true) } else { const b = this.type(); TYPES[this.name()] = b.t; this.need(';') } continue }
      if (this.is('enum')) { this.enum(); continue } if (this.is('class') || this.is('template') || this.is('namespace') || this.is('using')) this.fail(`“${this.t.v}” isn’t supported in the simulator yet.`);
      if (!this.typeAhead()) { const t = this.t; if (t.v === '}') this.fail('There is an extra } here.'); if (t.k === 'id' && this.is('(', 1)) this.fail(`“${t.v}(…)” is outside every function. Put it inside setup() or loop(), or add a type like void before a new function.`); this.fail(`I don’t understand “${t.v}” here. Is a type like int missing, or a { or }?`) }
      const start = this.i, base = this.type(), d = this.declarator(base);
      if (this.is('(') && !(base.t.obj && !d.dims.length)) {
        this.i++; const ps = []; if (this.is('void') && this.is(')', 1)) this.i++;
        while (!this.is(')')) { const b = this.type(), p = this.declarator(b); if (p.dims.length) p.t = { ptr: p.t }; if (p.t === 'str' && !b.const && !this.is('=')) p.t = 'str'; if (this.eat('=')) p.def = this.assign(); ps.push(p); if (!this.eat(',')) break } this.need(')');
        if (this.eat(';')) continue; if (!this.is('{')) this.fail(`Expected { to start the function ${d.name}().`); if (fns[d.name]) this.fail(`There are two functions called ${d.name}().`, d.line); fns[d.name] = { name: d.name, t: d.t, ps, line: d.line, body: this.block() };
      } else { this.i = start; globals.push(...this.decl()) }
    }
    return { fns, globals, structs: this.structs, enums: this.enums };
  }
  struct(td) { this.i++; let name = this.t.k === 'id' ? this.name() : '', at = null; this.need('{'); const f = []; if (name) this.structs[name] = f; while (!this.eat('}')) { const b = this.type(); if (this.is('(', 1)) this.fail('Functions inside a struct aren’t supported yet.'); do { const d = this.declarator(b); if (this.eat('=')) d.init = this.init(); f.push(d) } while (this.eat(',')); this.need(';') } if (td) { this.structs[this.name()] = f } this.need(';', ' (after a struct)') }
  enum(td) { this.i++; this.eat('class'); let name = this.t.k === 'id' ? this.name() : ''; this.need('{'); const list = []; while (!this.eat('}')) { const n = this.name(); list.push([n, this.eat('=') ? this.assign() : null]); if (!this.eat(',') && !this.is('}')) this.need('}') } if (td && this.t.k === 'id') name = this.name(); this.enums[name || '_' + this.i] = list; this.need(';') }
  init() { if (this.is('{')) { const line = this.t.line; this.i++; const a = []; while (!this.eat('}')) { a.push(this.init()); if (!this.eat(',') && !this.is('}')) this.need('}') } return { k: 'list', a, line } } return this.assign() }
  decl() {
    const base = this.type(), out = [];
    do {
      const d = this.declarator(base); d.const = base.const; d.static = base.static; if (base.t.obj && this.eat('(')) { d.args = this.args() } else if (this.eat('=')) { d.init = this.init(); if (base.t.obj && d.init.k === 'call' && d.init.f.k === 'id' && d.init.f.v === base.t.obj) { d.args = d.init.args; d.init = null } } else if (this.is('{')) d.init = this.init(); else if (this.is('(')) { this.i++; d.init = this.expr(); this.need(')') } out.push({ k: 'decl', ...d });
    } while (this.eat(',')); this.need(';'); return out;
  }
  args() { const a = []; while (!this.eat(')')) { a.push(this.assign()); if (!this.eat(',') && !this.is(')')) this.need(')') } return a }
  block() { const line = this.t.line; this.need('{'); const a = []; while (!this.is('}')) { if (this.t.k === 'end') this.fail('A { on this line is never closed with }.', line); a.push(this.stmt()) } this.i++; return { k: 'block', a, line } }
  stmt() {
    const t = this.t, line = t.line, paren = () => { this.need('('); const e = this.expr(); this.need(')'); return e };
    if (this.is('{')) return this.block(); if (this.eat(';')) return { k: 'block', a: [], line };
    if (t.k === 'id') switch (t.v) {
      case 'if': { this.i++; const c = paren(); if (this.is(';')) this.fail('Remove the ; after if (…). It makes the if do nothing.'); const a = this.stmt(), b = this.eat('else') ? this.stmt() : null; return { k: 'if', c, a, b, line } }
      case 'while': this.i++; return { k: 'while', c: paren(), a: this.stmt(), line };
      case 'do': { this.i++; const a = this.stmt(); if (!this.eat('while')) this.fail('Expected while (…) after do { … }.'); const c = paren(); this.need(';'); return { k: 'do', c, a, line } }
      case 'for': { this.i++; this.need('('); let i = null, c = null, s = null; if (!this.eat(';')) { if (this.typeAhead()) i = { k: 'block', a: this.decl(), open: 1 }; else { i = { k: 'expr', e: this.expr(), line }; this.need(';') } } if (!this.is(';')) c = this.expr(); this.need(';'); if (!this.is(')')) s = this.expr(); this.need(')'); return { k: 'for', i, c, s, a: this.stmt(), line } }
      case 'switch': { this.i++; const e = paren(); this.need('{'); const cs = []; while (!this.eat('}')) { if (this.eat('case')) { const v = this.cond(); this.need(':'); cs.push({ v, a: [] }) } else if (this.eat('default')) { this.need(':'); cs.push({ v: null, a: [] }) } else { if (!cs.length) this.fail('Expected case inside switch.'); cs[cs.length - 1].a.push(this.stmt()) } } return { k: 'switch', e, cs, line } }
      case 'break': case 'continue': this.i++; this.need(';'); return { k: t.v, line };
      case 'return': { this.i++; const e = this.is(';') ? null : this.expr(); this.need(';'); return { k: 'return', e, line } }
      case 'else': this.fail('This else has no matching if. Check the { and } above it.'); case 'goto': case 'try': case 'delete': this.fail(`“${t.v}” isn’t supported in the simulator.`);
    }
    if (this.is('void') && this.is('(', 2)) this.fail(`A } is missing above. ${this.T[this.i + 1].v}() can’t start inside another function.`);
    if (this.typeAhead()) { const a = this.decl(); return a.length === 1 ? a[0] : { k: 'block', a, open: 1, line } }
    const e = this.expr(); this.need(';'); return { k: 'expr', e, line };
  }
  expr() { let e = this.assign(); while (this.is(',')) { const line = this.t.line; this.i++; e = { k: 'comma', a: e, b: this.assign(), line } } return e }
  assign() { const a = this.cond(), t = this.t; if (t.k === 'op' && /^([-+*/%&|^]|<<|>>)?=$/.test(t.v)) { this.i++; return { k: 'assign', op: t.v.slice(0, -1), a, b: this.assign(), line: t.line } } return a }
  cond() { const c = this.bin(0), line = this.t.line; if (this.eat('?')) { const a = this.assign(); this.need(':'); return { k: 'cond', c, a, b: this.assign(), line } } return c }
  bin(l) { const L = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']]; if (l === L.length) return this.unary(); let a = this.bin(l + 1); while (this.t.k === 'op' && L[l].includes(this.t.v)) { const t = this.t; this.i++; a = { k: 'bin', op: t.v, a, b: this.bin(l + 1), line: t.line } } return a }
  unary() {
    const t = this.t;
    if (t.k === 'op' && ['!', '-', '+', '~', '++', '--', '&', '*'].includes(t.v)) { this.i++; return { k: t.v === '++' || t.v === '--' ? 'pre' : 'un', op: t.v, a: this.unary(), line: t.line } }
    if (t.v === '(' && t.k === 'op' && this.typeAhead(1)) { const s = this.i; this.i++; const b = this.type(); let ptr = false; while (this.eat('*')) ptr = true; if (this.eat(')')) return { k: 'cast', t: ptr && b.t === 'char' ? 'str' : b.t, a: this.unary(), line: t.line }; this.i = s }
    if (this.is('sizeof')) { this.i++; this.need('('); let r; if (this.typeAhead()) r = { k: 'sizeof', t: this.type().t, line: t.line }; else r = { k: 'sizeof', a: this.expr(), line: t.line }; this.need(')'); return r }
    return this.post();
  }
  post() {
    let e = this.prim();
    for (; ;) { const t = this.t; if (this.eat('(')) e = { k: 'call', f: e, args: this.args(), line: t.line }; else if (this.eat('[')) { e = { k: 'idx', a: e, i: this.expr(), line: t.line }; this.need(']') } else if (this.eat('.') || this.eat('->')) e = { k: 'dot', a: e, n: this.t.k === 'id' ? this.T[this.i++].v : this.fail('Expected a name after the dot.'), arrow: t.v === '->', line: t.line }; else if (this.eat('++') || this.eat('--')) e = { k: 'post', op: t.v, a: e, line: t.line }; else return e }
  }
  prim() {
    const t = this.t; if (t.k === 'num') { this.i++; return { k: 'num', v: t.v, t: t.t, line: t.line } } if (t.k === 'str') { this.i++; return { k: 'str', v: t.v, line: t.line } } if (t.k === 'chr') { this.i++; return { k: 'num', v: t.v, t: 'char', line: t.line } }
    if (this.eat('(')) { const e = this.expr(); this.need(')'); return e }
    if (t.k === 'id') { if (Object.prototype.hasOwnProperty.call(TYPES, t.v) && this.is('(', 1)) { this.i += 2; const a = this.args(); return { k: 'cast', t: typeWord(t.v), a: a[0] || { k: 'str', v: '', line: t.line }, fmt: a[1], line: t.line } } if (KEYWORDS.has(t.v) && t.v !== 'true' && t.v !== 'false') this.fail(`I didn’t expect “${t.v}” here. Check the line above for a missing ; or ).`); this.i++; return { k: 'id', v: t.v, line: t.line } }
    this.fail(t.k === 'end' ? 'The sketch ends too early. A } or ) is missing.' : `I didn’t expect “${t.v}” here.`);
  }
}

/* ---------- 3. Turn the tree into functions. Nodes are {t, e(F)} or, if they can pause, {t, g*(F)}. F holds a function's variables. ---------- */
const mk = (t, args, fn, pure) => {
  if (pure && args.every(a => 'c' in a)) { const c = fn(...args.map(a => a.c)); return { t, c, e: () => c } }
  if (args.every(a => a.e)) { const [a, b, c] = args.map(x => x.e); switch (args.length) { case 0: return { t, e: () => fn() }; case 1: return { t, e: F => fn(a(F)) }; case 2: return { t, e: F => fn(a(F), b(F)) }; case 3: return { t, e: F => fn(a(F), b(F), c(F)) } } const es = args.map(x => x.e); return { t, e: F => fn(...es.map(e => e(F))) } }
  const q = args.every(plain) ? args.map(plain) : null; return { t, q: q && (F => fn(...q.map(e => e(F)))), g: function* (F) { const v = []; for (const a of args) v.push(a.e ? a.e(F) : yield* a.g(F)); return fn(...v) } };
};
/* While debugging, calls to the learner's own functions can pause, so they only have .g. Where a value is needed at once, .q works it out without pausing */
const plain = n => n.e || n.q;
const con = (t, c) => ({ t, c, e: () => c });
class Sketch {
  constructor(src, hw, dbg) { // dbg: { stops: Set of line numbers, step: start paused }
    this.dbg = dbg || null; this.mode = dbg?.step ? 'in' : 'go'; this.from = this.prev = this.hush = 0; this.paused = false; this.at = null; this.hw = hw; this.G = []; this.inits = []; this.us = 0; this.until = 0; this.pend = []; this.irq = {}; this.rx = []; this.txEnd = 0; this.baud = 9600; this.out = ''; this.lcds = []; this.devs = []; this.servos = new Set(); this.depth = 0; this.line = 1; this.shared = {}; const mc = this.mc = hw.m; WIDE = this.wide = !!mc.wide; this.port = { rx: this.rx, rxPin: mc.usb ? -1 : 0, baud: 9600 }; this.K = { ...CONST }; for (let i = 0; i < 8; i++) delete this.K['A' + i]; Object.assign(this.K, constsOf(mc));
    const p = new Parser(src), ast = p.program(); this.libs = p.libs; const lib1 = h => src.split('\n').findIndex(l => l.includes(h)) + 1; if (p.libs.has('SoftwareSerial') && !mc.soft) this.err(lib1('SoftwareSerial.h'), `SoftwareSerial doesn’t exist for the ${hw.name}. Use ${mc.ports[0][0]}, on pins ${mc.ports[0][1]} (RX) and ${mc.ports[0][2]} (TX).`); if (p.libs.has('ArduinoLEDMatrix') && !mc.grid) this.err(lib1('Arduino_LED_Matrix.h'), `Only the ${BOARDS.unor4w.name} has the grid of lights that this library is for.`); if (p.libs.has('EEPROM_') && !mc.eeprom) this.err(lib1('EEPROM.h'), `The ${hw.name} has no EEPROM.`); this.structs = ast.structs; this.fns = {}; this.scope = [new Map()]; this.fn = null;
    if (!ast.fns.setup) throw new SketchError(1, 'Every sketch needs a setup() function: void setup() { … }'); if (!ast.fns.loop) throw new SketchError(1, 'Every sketch needs a loop() function: void loop() { … }');
    for (const l of Object.values(ast.enums)) { let v = -1; for (const [n, e] of l) { v = e ? this.constant(e) : v + 1; this.scope[0].set(n, { cv: con(WIDE ? 'i32' : 'i16', v) }) } }
    /* which functions can pause (loops, delays, or calls to such functions)? */
    const calls = {}, slow = new Set(['delay', 'delayMicroseconds', 'pulseIn']), scan = (x, o) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(y => scan(y, o)); if (x.k === 'while' || x.k === 'for' || x.k === 'do') o.slow = true; if (x.k === 'call' && x.f.k === 'dot' && WAITS.has(x.f.n)) o.slow = true; if (x.k === 'call' && x.f.k === 'id') { if (slow.has(x.f.v)) o.slow = true; o.c.add(x.f.v) } for (const k in x) if (typeof x[k] === 'object') scan(x[k], o) };
    for (const f of Object.values(ast.fns)) { calls[f.name] = { slow: false, c: new Set() }; scan(f.body, calls[f.name]) } for (let ch = true; ch;) { ch = false; for (const o of Object.values(calls)) if (!o.slow && [...o.c].some(n => calls[n] && calls[n].slow)) o.slow = ch = true }
    for (const f of Object.values(ast.fns)) this.fns[f.name] = { ...f, slow: calls[f.name].slow || f.name === 'loop' || f.name === 'setup' || !!dbg, waits: calls[f.name].slow, body: null, n: 0 };
    for (const d of ast.globals) this.inits.push(this.decl(d, true));
    for (const f of Object.values(ast.fns)) this.function(f);
    this.main = this.start();
  }
  err(line, m) { throw new SketchError(line, m) }
  constant(e) { const n = this.ex(e); if (!('c' in n)) this.err(e.line, 'This has to be a fixed number.'); return n.c }
  look(n) { for (let i = this.scope.length - 1; i >= 0; i--) { const v = this.scope[i].get(n); if (v) return v } return null }
  zero(t, line) { if (typeof t === 'string') return () => t === 'str' ? '' : 0; if (t.arr) { const z = this.zero(t.arr, line), n = t.n; return () => Array.from({ length: n }, z) } if (t.st) { const f = this.structs[t.st].map(d => { const y = this.dimmed(d); return [d.name, d.init ? this.initial(y, d.init, line) : { e: this.zero(y, line) }] }); return () => { const o = {}; for (const [k, v] of f) o[k] = v.e([]); return o } } if (t.obj) return () => LIB[t.obj].make(this); return () => ({ o: [0], k: 0 }) }
  dimmed(d, init) { let t = d.t; for (let i = d.dims.length - 1; i >= 0; i--) { let n; if (d.dims[i]) { n = this.constant(d.dims[i]); if (!(n > 0) || n > (WIDE ? 40000 : 4000)) this.err(d.line, `An array can’t have ${n} items on this board.`) } else if (i === 0 && init) n = init.k === 'list' ? init.a.length : init.k === 'str' ? init.v.length + 1 : this.err(d.line, `Give ${d.name}[] a size or a { list }.`); else this.err(d.line, `Give ${d.name}[] a size.`); t = { arr: t, n } } return t }
  /* starting values, including { lists } */
  initial(t, x, line) {
    if (t.arr) {
      if (x.k === 'str' && (t.arr === 'char' || t.arr === 'u8')) { if (x.v.length + 1 > t.n) this.err(line, `“${x.v}” needs ${x.v.length + 1} characters, but the array has ${t.n}.`); const v = [...x.v].map(c => c.charCodeAt(0)); return { t, e: () => Array.from({ length: t.n }, (_, i) => v[i] || 0) } }
      if (x.k !== 'list') this.err(line, 'An array needs a { list } of starting values.'); if (x.a.length > t.n) this.err(line, `This list has ${x.a.length} items, but the array only has room for ${t.n}.`); const z = this.zero(t.arr, line), it = x.a.map(y => this.initial(t.arr, y, line)); return mk(t, it, (...v) => { while (v.length < t.n) v.push(z()); return v });
    }
    if (t.st && x.k === 'list') { const f = this.structs[t.st], z = this.zero(t, line), it = x.a.map((y, i) => f[i] ? this.initial(this.dimmed(f[i]), y, line) : this.err(line, `${t.st} has only ${f.length} values.`)); return mk(t, it, (...v) => { const o = z(); v.forEach((y, i) => { o[f[i].name] = y }); return o }) }
    if (x.k === 'list') { if (x.a.length > 1) this.err(line, 'Only arrays can hold a list. Add [] after the name.'); return x.a.length ? this.initial(t, x.a[0], line) : { t, e: this.zero(t, line) } }
    return this.conv(this.ex(x), t, line);
  }
  decl(d, global) {
    if (d.t === 'void') this.err(d.line, 'A variable can’t be void.'); const top = this.scope[this.scope.length - 1]; if (top.has(d.name)) this.err(d.line, `“${d.name}” is already declared here.`); if (global && this.fns[d.name]) this.err(d.line, `“${d.name}” is both a variable and a function.`);
    let t = this.dimmed(d, d.init), val;
    if (d.t.obj && !d.init) { const L = LIB[d.t.obj], a = (d.args || []).map((x, i) => this.conv(this.ex(x), L.args ? L.args[i] || 'any' : 'i16', d.line)); if (L.args && !d.dims.length && a.length < (L.need ?? L.args.length)) this.err(d.line, L.say ? L.say(d.name) : d.t.obj === 'DHT' ? `Tell ${d.name} its pin and type: DHT ${d.name}(2, DHT11);` : `Tell ${d.name} its address and size: LiquidCrystal_I2C ${d.name}(0x27, 16, 2);`); val = d.dims.length ? { t, e: this.zero(t) } : mk(t, a, (...v) => L.make(this, ...v)) }
    else val = d.init ? this.initial(t, d.init, d.line) : { t, e: this.zero(t, d.line) };
    if (d.const && 'c' in val && typeof t === 'string') { top.set(d.name, { cv: con(t, val.c), t, const: true }); return { e: () => 0 } }
    if (d.ref) { const lv = this.lv(d.init); const i = this.fn.n++; top.set(d.name, { i, t: lv.t, ref: 1 }); return { e: F => { F[i] = { o: lv.o(F), k: lv.k(F) } } } }
    if (global) { const i = this.G.length; this.G.push(0); top.set(d.name, { i, t, g: 1, const: d.const }); return mk('void', [val], v => { this.G[i] = v }) }
    if (d.static) { const i = this.G.length, f = this.G.length + 1; this.G.push(0, 0); top.set(d.name, { i, t, g: 1, const: d.const }); return { e: F => { if (!this.G[f]) { this.G[f] = 1; this.G[i] = plain(val)(F) } } } }
    const i = this.fn.n++; top.set(d.name, { i, t, const: d.const }); if (val.e) { const e = val.e; return { e: F => { F[i] = e(F) } } } const g = val.g; return { g: function* (F) { F[i] = yield* g(F) } };
  }
  function(f) { const o = this.fns[f.name]; this.fn = o; this.scope.push(new Map()); o.ps = f.ps.map(p => { const t = p.t.arr ? { ptr: p.t.arr } : p.t; this.scope[1].set(p.name, { i: o.n++, t, ref: p.ref && !t.ptr }); return { ...p, t } }); const b = this.block(f.body); o.body = b; this.scope.pop(); this.fn = null; if (o.t !== 'void' && !this.returns(f.body)) this.err(f.line, `${f.name}() should return ${/^[aeiou]/.test(typeName(o.t)) ? 'an' : 'a'} ${typeName(o.t)}, but it has no return.`) }
  returns(x) { if (!x || typeof x !== 'object') return false; if (x.k === 'return') return true; return Object.values(x).some(y => this.returns(y)) }

  /* ---------- statements: run(F) returns 0 normal, 1 break, 2 continue, 3 return ---------- */
  wrap(n) { return n.e ? { run: F => { n.e(F); return 0 } } : { gen: function* (F) { yield* n.g(F); return 0 } } }
  block(b) {
    if (!b.open) this.scope.push(new Map()); const l = b.a.map(s => this.st(s)); if (!b.open) this.scope.pop(); const n = l.length;
    if (l.every(s => s.run)) { const r = l.map(s => s.run); if (n === 1) return l[0]; return { run: F => { for (let i = 0; i < n; i++) { const s = r[i](F); if (s) return s } return 0 } } }
    return { gen: function* (F) { for (let i = 0; i < n; i++) { const s = l[i].run ? l[i].run(F) : yield* l[i].gen(F); if (s) return s } return 0 } };
  }
  st(s) {
    const M = this, line = s.line;
    const cond = x => { const n = this.ex(x); if (x.k === 'assign' && !x.op) this.err(line, 'This uses = which sets a value. To compare, use ==.'); return this.truth(n, line) };
    const step = (r, c = .5) => this.dbg ? this.watched(r, c, line) : r.run ? { run: F => { M.us += c; M.line = line; return r.run(F) } } : { gen: function* (F) { M.us += c; M.line = line; return yield* r.gen(F) } };
    const body = x => { this.loops = (this.loops || 0) + 1; this.scope.push(new Map()); const r = this.st(x); this.scope.pop(); this.loops--; return r };
    const val = n => n.e ? null : n.g;
    switch (s.k) {
      case 'block': return this.block(s); case 'decl': return step(this.wrap(this.decl(s)));
      case 'expr': { const e = s.e; if (e.k === 'id' && this.fns[e.v]) this.err(line, `To run ${e.v}, add parentheses: ${e.v}();`); if (e.k === 'bin' && e.op === '==') this.err(line, 'This uses == which compares. To set a value, use a single =.'); return step(this.wrap(this.ex(e))) }
      case 'if': { const c = cond(s.c), a = this.block({ k: 'block', a: [s.a] }), b = s.b ? this.block({ k: 'block', a: [s.b] }) : { run: () => 0 }; if (c.e && a.run && b.run) { const e = c.e, x = a.run, y = b.run; return step({ run: F => e(F) ? x(F) : y(F) }) } return step({ gen: function* (F) { const r = (c.e ? c.e(F) : yield* c.g(F)) ? a : b; return r.run ? r.run(F) : yield* r.gen(F) } }) }
      case 'while': case 'do': case 'for': {
        this.scope.push(new Map()); const i = s.i ? this.st(s.i) : null, c = s.c ? cond(s.c) : con('bool', 1), b = body(s.a), u = s.s ? this.ex(s.s) : null, first = s.k === 'do', seen = this.dbg ? this.names() : null; this.scope.pop();
        return { gen: function* (F) { if (i) i.run ? i.run(F) : yield* i.gen(F); let go = first; for (; ;) { if (seen && !M.hush) { if (M.halts(line)) yield* M.hold(line, F, seen); M.prev = line } M.us += .4; M.line = line; if (!go && !(c.e ? c.e(F) : yield* c.g(F))) break; go = false; const r = b.run ? b.run(F) : yield* b.gen(F); if (r === 1) break; if (r === 3) return 3; if (u) u.e ? u.e(F) : yield* u.g(F); if (M.us >= M.until || M.pend.length) yield* M.pause() } return 0 } };
      }
      case 'switch': {
        const e = this.ex(s.e); this.loops = (this.loops || 0) + 1; this.scope.push(new Map()); const cs = s.cs.map(c => ({ v: c.v ? this.constant(c.v) : null, b: this.block({ k: 'block', a: c.a, open: 1 }) })); this.scope.pop(); this.loops--;
        return step({ gen: function* (F) { const v = e.e ? e.e(F) : yield* e.g(F); let k = cs.findIndex(c => c.v !== null && c.v === v); if (k < 0) k = cs.findIndex(c => c.v === null); if (k >= 0) for (; k < cs.length; k++) { const b = cs[k].b, r = b.run ? b.run(F) : yield* b.gen(F); if (r === 1) return 0; if (r) return r } return 0 } });
      }
      case 'break': case 'continue': if (!this.loops) this.err(line, `${s.k} only works inside a loop${s.k === 'break' ? ' or switch' : ''}.`); { const r = { run: () => s.k === 'break' ? 1 : 2 }; return this.dbg ? step(r) : r }
      case 'return': { const f = this.fn; if (!s.e) { if (f.t !== 'void') this.err(line, `${f.name}() must return a ${typeName(f.t)}.`); return this.dbg ? step({ run: () => 3 }) : { run: () => 3 } } if (f.t === 'void') this.err(line, `${f.name}() is void, so it can’t return a value.`); const v = this.conv(this.ex(s.e), f.t, line); if (v.e) { const e = v.e; return step({ run: F => { F.r = e(F); return 3 } }) } return step({ gen: function* (F) { F.r = yield* v.g(F); return 3 } }) }
    }
  }

  /* ---------- types ---------- */
  truth(n, line) { if (n.t === 'void') this.err(line, 'This doesn’t give back a value to test.'); if (n.t.obj && LIB[n.t.obj].truth) return mk('bool', [n], LIB[n.t.obj].truth); if (n.t === 'obj' || n.t.obj) return con('bool', 1); return isNum(n.t) ? n : mk('bool', [n], v => v ? 1 : 0) }
  conv(n, t, line) {
    const s = n.t; if (s === t || t === 'any' || (s?.obj && s.obj === t?.obj)) return n; if (s === 'void') this.err(line, 'This function doesn’t give back a value.'); if (s && s.fn) this.err(line, `To use the result of ${s.fn}, add parentheses: ${s.fn}()`);
    if (isNum(s) && isNum(t)) return mk(t, [n], wrap(t), true); if (t === 'str') { if (isStr(s)) return mk('str', [n], arrStr, true); if (s === 'char') return mk('str', [n], c => String.fromCharCode(c), true); if (isNum(s)) return mk('str', [n], v => show(v, s), true) }
    if (t && t.ptr) { if (s.arr && (s.arr === t.ptr || t.ptr === 'void' || isNum(t.ptr) || JSON.stringify(s.arr) === JSON.stringify(t.ptr))) return mk(t, [n], a => ({ o: a, k: 0 })); if (s.ptr) return n; if ('c' in n && n.c === 0) return n; if (t.ptr === 'char' && s === 'str') return mk(t, [n], v => ({ o: [...v].map(c => c.charCodeAt(0)).concat(0), k: 0 })) }
    if (s && t && s.st && s.st === t.st) return mk(t, [n], v => structuredClone(v)); this.err(line, `I can’t turn a ${typeName(s)} into a ${typeName(t)}.`);
  }
  /* the arithmetic for an operator on two types */
  op(op, a, b, line) {
    const M = this, eq = { '==': (x, y) => x === y ? 1 : 0, '!=': (x, y) => x !== y ? 1 : 0, '<': (x, y) => x < y ? 1 : 0, '>': (x, y) => x > y ? 1 : 0, '<=': (x, y) => x <= y ? 1 : 0, '>=': (x, y) => x >= y ? 1 : 0 };
    if (isStr(a) || isStr(b)) { if (op === '+') { if (!(a === 'str' || b === 'str')) this.err(line, 'Join text with String: String("a") + "b".'); return { t: 'str', f: (x, y) => show(x, a) + show(y, b) } } if (eq[op] && isStr(a) && isStr(b)) return { t: 'bool', f: (x, y) => eq[op](arrStr(x), arrStr(y)) }; if (eq[op] && (a === 'char' || b === 'char')) this.err(line, 'This compares one character with text. Use single quotes for a character, like \'A\'.'); this.err(line, `You can’t use ${op} on text.`) }
    if (a && a.ptr && isNum(b) && (op === '+' || op === '-')) return { t: a, f: (p, i) => ({ o: p.o, k: p.k + (op === '+' ? i : -i) }) }; if (a && a.ptr && eq[op]) return { t: 'bool', f: (x, y) => eq[op](x && x.o ? x.k + 1 : 0, y && y.o ? y.k + 1 : 0) }; if (!isNum(a) || !isNum(b)) this.err(line, `You can’t use ${op} between a ${typeName(a)} and a ${typeName(b)}.`);
    const t = common(a, b), w = wrap(t), A = wrap(t), z = () => { throw new SketchError(M.line, 'This divides by zero.') };
    if (eq[op]) { const f = eq[op]; return RANK[a] === RANK[b] || t === 'f' || t === 'i32' || t === 'i16' ? { t: 'bool', f } : { t: 'bool', f: (x, y) => f(A(x), A(y)) } }
    const F = t === 'f', big = t === 'i32' || t === 'u32'; if (F && ['%', '&', '|', '^', '<<', '>>'].includes(op)) this.err(line, `${op} only works on whole numbers.`);
    switch (op) { case '+': return { t, f: (x, y) => w(x + y) }; case '-': return { t, f: (x, y) => w(x - y) }; case '*': return { t, f: big ? (x, y) => w(Math.imul(x, y)) : (x, y) => w(x * y) }; case '/': return { t, f: F ? (x, y) => w(x / y) : (x, y) => { const d = A(y); if (!d) z(); return w(Math.trunc(A(x) / d)) } }; case '%': return { t, f: (x, y) => { const d = A(y); if (!d) z(); return w(A(x) % d) } }; case '&': return { t, f: (x, y) => w(x & y) }; case '|': return { t, f: (x, y) => w(x | y) }; case '^': return { t, f: (x, y) => w(x ^ y) }; case '<<': { const u = common(a, 'i16'), W = wrap(u); return { t: u, f: (x, y) => y > 31 ? 0 : W(x << y) } } case '>>': { const u = common(a, 'i16'), W = wrap(u); return { t: u, f: u === 'u32' || u === 'u16' ? (x, y) => y > 31 ? 0 : W(x >>> y) : (x, y) => W(x >> y) } } }
  }

  /* ---------- things you can assign to: {t, o(F), k(F)} means o[k] ---------- */
  lv(x, forRead) {
    const M = this, line = x.line;
    if (x.k === 'id') { const v = this.look(x.v); if (!v) this.unknown(x.v, line); if (v.cv || (v.const && !forRead)) this.err(line, `“${x.v}” is const, so its value can’t change.`); const i = v.i; if (v.ref) return { t: v.t, o: F => F[i].o, k: F => F[i].k }; const G = this.G; return v.g ? { t: v.t, o: () => G, k: () => i } : { t: v.t, o: F => F, k: () => i } }
    if (x.k === 'idx') {
      const i = this.ex(x.i); if (!plain(i)) this.err(line, 'Put this result in a variable first, then use the variable as the index.'); if (!isNum(i.t) || i.t === 'f') this.err(line, 'An index has to be a whole number.'); const a = this.ex(x.a); if (!plain(a)) this.err(line, 'Put this result in a variable first.'); const ae = plain(a), ie = plain(i), nm = x.a.v || 'this array';
      if (a.t.ptr) return { t: a.t.ptr, o: F => ae(F).o, k: F => { const p = ae(F), k = p.k + ie(F); if (k < 0 || k >= p.o.length) throw new SketchError(M.line, `Index ${ie(F)} is outside ${nm}, which has ${p.o.length} items.`); return k } }; if (!a.t.arr) this.err(line, a.t === 'str' ? 'Use setCharAt() to change one character of a String.' : `“${nm}” isn’t an array.`);
      const n = a.t.n; return { t: a.t.arr, o: ae, k: F => { const k = ie(F); if (k < 0 || k >= n) throw new SketchError(M.line, `Index ${k} is outside ${nm}. It has ${n} items, numbered 0 to ${n - 1}.`); return k } };
    }
    if (x.k === 'dot') { const a = this.ex(x.a), of = a.t.obj && LIB[a.t.obj].fields?.[x.n]; if (of) return { t: this.dimmed(of), o: a.e, k: () => x.n }; const t = a.t.ptr && a.t.ptr.st ? a.t.ptr : a.t; if (!t.st) this.err(line, `This has no value called ${x.n}.`); const f = this.structs[t.st].find(f => f.name === x.n); if (!f) this.err(line, `${t.st} has no value called ${x.n}.`); const e = a.e, n = x.n; return { t: this.dimmed(f), o: a.t.ptr ? F => { const p = e(F); return p.o[p.k] } : e, k: () => n } }
    if (x.k === 'un' && x.op === '*') { const a = this.ex(x.a); if (!a.t.ptr) this.err(line, 'Only a pointer can have * in front.'); const e = a.e; return { t: a.t.ptr, o: F => e(F).o, k: F => e(F).k } } this.err(line, 'The left side of = has to be a variable.');
  }
  unknown(n, line) {
    const all = [...this.scope.flatMap(s => [...s.keys()]), ...Object.keys(this.fns), ...Object.keys(BUILTIN), ...Object.keys(this.K), 'Serial', 'delay', 'delayMicroseconds', 'pulseIn', 'min', 'max', 'abs', 'constrain'], dist = (a, b) => { const d = range(b.length + 1); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q } } return d[b.length] };
    const hit = all.find(a => a.toLowerCase() === n.toLowerCase()) || all.map(a => [dist(a, n), a]).filter(([d, a]) => d <= Math.max(1, Math.floor(a.length / 4))).sort((a, b) => a[0] - b[0]).map(x => x[1])[0]; this.err(line, `“${n}” isn’t defined.` + (hit ? ` Did you mean ${hit}?` : ' Check the spelling, or declare it first.'));
  }

  /* ---------- expressions ---------- */
  ex(x) {
    const M = this, line = x.line;
    switch (x.k) {
      case 'num': return con(x.t, wrap(x.t)(x.v)); case 'str': return { ...con('str', x.v), lit: 1 }; case 'list': this.err(line, 'A { list } can only be used when declaring an array.');
      case 'id': {
        const v = this.look(x.v); if (v) { if (v.cv) return v.cv; const i = v.i, G = this.G; if (v.ref) return { t: v.t, e: F => { const r = F[i]; return r.o[r.k] } }; return v.g ? { t: v.t, e: () => G[i] } : { t: v.t, e: F => F[i] } }
        if (x.v === 'true') return con('bool', 1); if (x.v === 'false') return con('bool', 0); if (Object.prototype.hasOwnProperty.call(this.K, x.v)) return con(Math.abs(this.K[x.v]) > 32767 ? 'i32' : 'i16', this.K[x.v]); if (/^A\d+$/.test(x.v)) this.err(line, `The ${this.hw.name} has no pin ${x.v}. Its analog pins are ${analogWords(this.mc)}.`); if (x.v === 'SerialUSB' && this.mc.usb) x = { ...x, v: 'Serial' }; if (/^Serial\d$/.test(x.v) && !this.mc.ports?.some(q => q[0] === x.v)) this.err(line, `The ${this.hw.name} has no ${x.v}. ${this.mc.ports ? 'It has Serial, ' + this.mc.ports.map(q => q[0]).join(', ') + '.' : 'Its only serial port is Serial. The Mega has three more.'}`); if (Object.prototype.hasOwnProperty.call(FCONST, x.v)) return con('f', FCONST[x.v]); if (x.v === '__DATE__' || x.v === '__TIME__') { const d = new Date(), p = n => String(n).padStart(2, '0'); return con('str', x.v === '__DATE__' ? `${d.toLocaleString('en', { month: 'short' })} ${String(d.getDate()).padStart(2)} ${d.getFullYear()}` : `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`) } if (Object.prototype.hasOwnProperty.call(GLOBALS, x.v)) { const o = x.v + '_'; if (GLOBALS[x.v] && !this.libs.has(o)) this.err(line, `Add #include <${GLOBALS[x.v]}> at the top to use ${x.v}.`); return { t: { obj: o }, e: () => this.shared[o] ??= LIB[o].make?.(this) ?? 1 } } if (this.fns[x.v] || BUILTIN[x.v]) return { t: { fn: x.v }, e: () => 0 }; this.unknown(x.v, line);
      }
      case 'comma': { const a = this.ex(x.a), b = this.ex(x.b); return mk(b.t, [a, b], (p, q) => q) }
      case 'cast': { const a = this.ex(x.a); if (x.t === 'str' && x.fmt) return mk('str', [a, this.ex(x.fmt)], (v, f) => show(v, a.t, f)); if (x.t === 'str' || isNum(a.t)) return this.conv(a, x.t, line); if (isNum(x.t) && isStr(a.t)) this.err(line, 'To turn text into a number, use .toInt() or .toFloat().'); return this.conv(a, x.t, line) }
      case 'sizeof': { const sz = t => typeof t === 'string' ? SIZE[t] || 2 : t.arr ? t.n * sz(t.arr) : t.st ? this.structs[t.st].reduce((s, f) => s + sz(this.dimmed(f)), 0) : WIDE ? 4 : 2; if (x.a && x.a.k === 'str') return con('u16', x.a.v.length + 1); return con('u16', sz(x.t || this.ex(x.a).t)) }
      case 'cond': { const c = this.truth(this.ex(x.c), line); let a = this.ex(x.a), b = this.ex(x.b); const t = isNum(a.t) && isNum(b.t) ? a.t === b.t ? a.t : common(a.t, b.t) : isStr(a.t) || isStr(b.t) ? 'str' : a.t; if (t !== 'void') { a = this.conv(a, t, line); b = this.conv(b, t, line) } if (c.e && a.e && b.e) { const p = c.e, q = a.e, r = b.e; return { t, e: F => p(F) ? q(F) : r(F) } } return { t, g: function* (F) { const n = (c.e ? c.e(F) : yield* c.g(F)) ? a : b; return n.e ? n.e(F) : yield* n.g(F) } } }
      case 'bin': {
        if (x.op === '&&' || x.op === '||') { const a = this.truth(this.ex(x.a), line), b = this.truth(this.ex(x.b), line), and = x.op === '&&'; if (a.e && b.e) { const p = a.e, q = b.e; return and ? { t: 'bool', e: F => p(F) && q(F) ? 1 : 0 } : { t: 'bool', e: F => p(F) || q(F) ? 1 : 0 } } return { t: 'bool', g: function* (F) { const v = a.e ? a.e(F) : yield* a.g(F); if (and ? !v : v) return and ? 0 : 1; return (b.e ? b.e(F) : yield* b.g(F)) ? 1 : 0 } } }
        let a = this.ex(x.a), b = this.ex(x.b); if (a.t.arr) a = this.conv(a, a.t.arr === 'char' ? 'str' : { ptr: a.t.arr }, line); if (b.t.arr) b = this.conv(b, b.t.arr === 'char' ? 'str' : { ptr: b.t.arr }, line); for (const n of [a, b]) if (n.t === 'void' || n.t.fn) this.conv(n, 'i16', line); if (a.lit && b.lit && x.op === '+') this.err(line, 'Join text with String: String("a") + "b".'); const o = this.op(x.op, a.t, b.t, line); return mk(o.t, [a, b], o.f, isNum(a.t) && isNum(b.t) && !(/[/%]/.test(x.op) && b.c === 0));
      }
      case 'un': {
        if (x.op === '&' && x.a.k === 'id' && x.a.v in GLOBALS) return this.ex(x.a); if (x.op === '&') { const l = this.lv(x.a, 1), o = l.o, k = l.k; return { t: { ptr: l.t }, e: F => ({ o: o(F), k: k(F) }) } } if (x.op === '*') { const l = this.lv(x), o = l.o, k = l.k; return { t: l.t, e: F => o(F)[k(F)] } }
        const a = this.ex(x.a); if (x.op === '!') { const n = this.truth(a, line); return mk('bool', [n], v => v ? 0 : 1, true) } if (!isNum(a.t)) this.err(line, `You can’t use ${x.op} on a ${typeName(a.t)}.`); const t = a.t === 'f' ? 'f' : common(a.t, 'i16'), w = wrap(t); return mk(t, [a], x.op === '-' ? v => w(-v) : x.op === '~' ? v => w(~v) : v => w(v), true);
      }
      case 'pre': case 'post': { const l = this.lv(x.a), o = l.o, k = l.k, d = x.op === '++' ? 1 : -1, pre = x.k === 'pre'; if (l.t.ptr) return { t: l.t, e: F => { const O = o(F), K = k(F), v = O[K]; O[K] = { o: v.o, k: v.k + d }; return pre ? O[K] : v } }; if (!isNum(l.t)) this.err(line, `You can’t use ${x.op} on a ${typeName(l.t)}.`); const w = wrap(l.t); return { t: l.t, e: F => { const O = o(F), K = k(F), v = O[K], n = O[K] = w(v + d); return pre ? n : v } } }
      case 'assign': {
        const l = this.lv(x.a), o = l.o, k = l.k; if (l.t.arr) this.err(line, l.t.arr === 'char' ? 'Use strcpy() to copy text into a char array.' : 'You can’t assign a whole array at once. Set its items one by one.'); let r = this.ex(x.b);
        if (!x.op) { r = this.conv(r, l.t, line); if (r.e) { const e = r.e; return { t: l.t, e: F => { const v = e(F); return o(F)[k(F)] = v } } } return { t: l.t, g: function* (F) { const v = yield* r.g(F); return o(F)[k(F)] = v } } }
        const p = this.op(x.op, l.t, r.t, line), f = p.f, w = isNum(l.t) ? wrap(l.t) : v => v, set = (F, v) => { const O = o(F), K = k(F); return O[K] = w(f(O[K], v)) }; if (r.e) { const e = r.e; return { t: l.t, e: F => set(F, e(F)) } } return { t: l.t, g: function* (F) { return set(F, yield* r.g(F)) } };
      }
      case 'idx': { const a = this.ex(x.a); if (a.t === 'str') return mk('char', [a, this.ex(x.i)], (s, i) => s.charCodeAt(i) || 0); const l = this.lv(x, 1), o = l.o, k = l.k; return { t: l.t, e: F => o(F)[k(F)] } }
      case 'dot': { const l = this.lv(x, 1), o = l.o, k = l.k; return { t: l.t, e: F => o(F)[k(F)] } }
      case 'call': return this.call(x);
    }
    this.err(line, 'I don’t understand this.');
  }
  /* pulseIn() on a real signal: wait for a pulse to begin, then for its end */
  *pulseOf(p, h, T) {
    const M = this, t0 = M.us; let t = 0; const until = function* (v) { let n = 0; while (M.hw.read(p) !== v) { if (M.us - t0 > T) return false; if (n++ > 4000) M.us += 40; if (M.us >= M.until || M.pend.length) yield* M.pause() } return true };
    if (!(yield* until(1 - h)) || !(yield* until(h))) return 0; t = M.us; return (yield* until(1 - h)) ? M.us - t : 0;
  }
  lib(def, name, args, line, self) { // a built-in with fixed argument types
    const M = this, need = def.min ?? def.a.length; if (args.length < need || args.length > def.a.length) this.err(line, `${name}() needs ${need === def.a.length ? need : need + ' to ' + def.a.length} value${def.a.length === 1 ? '' : 's'}, but it got ${args.length}.`); const f = def.f, big = t => WIDE ? { i16: 'i32', u16: 'u32' }[t] || t : t, T = big(def.t), a = args.map((n, i) => this.conv(n, big(def.a[i]), line)), w = isNum(T) ? wrap(T) : v => v; return self ? mk(T, [self, ...a], (o, ...v) => w(f(M, o, ...v))) : mk(T, a, (...v) => w(f(M, ...v)));
  }
  call(x) {
    const M = this, line = x.line, f = x.f;
    if (f.k === 'dot') {
      const o = this.ex(f.a), n = f.n; if (o.t && o.t.obj) {
        const L = LIB[o.t.obj].m, d = Object.prototype.hasOwnProperty.call(L, n) ? L[n] : null, nm = o.t.obj.replace(/_$/, ''); if (!d) this.err(line, `${nm} has no ${n}().` + (Object.keys(L).find(k => k.toLowerCase() === n.toLowerCase()) ? ` Did you mean ${Object.keys(L).find(k => k.toLowerCase() === n.toLowerCase())}()?` : ''));
        const a = x.args.map((y, i) => this.ex(d.ref === i && !(y.k === 'un' && y.op === '&') ? { k: 'un', op: '&', a: y, line } : y)); if (d.print) { if (!a.length) return mk('void', [o], ob => d.print(M, ob, '')); if (a[0].t === 'void') this.conv(a[0], 'str', line); if (a[0].t.obj || a[0].t.st || (a[0].t.arr && a[0].t.arr !== 'char')) this.err(line, `You can’t print a whole ${typeName(a[0].t)}. Print its items one by one.`); const t = a[0].t; return mk('void', [o, ...a.slice(0, 2)], (ob, v, fm) => d.print(M, ob, show(v, t, fm))) }
        if (d.any) return mk(d.t, [o, ...a], (ob, ...v) => d.f(M, ob, ...v));
        if (d.hook) { const g = a[0]?.t?.fn && this.fns[a[0].t.fn]; if (!g || a.length !== 1) this.err(line, `${n}() needs the name of one of your functions, without ().`); if (g.ps.length !== d.takes || g.t !== 'void') this.err(line, `${g.name}() must be void and take ${d.takes ? 'one number, like void ' + g.name + '(int howMany)' : 'no values'}.`); return mk('void', [o], () => d.hook(M, g)) }
        if (d.gen) { if (a.length !== d.a.length) this.err(line, `${n}() needs ${d.a.length} value${d.a.length === 1 ? '' : 's'}, but it got ${a.length}.`); const as = a.map((y, i) => this.conv(y, d.a[i], line)); return { t: d.t, g: function* (F) { const ob = o.e ? o.e(F) : yield* o.g(F), v = []; for (const y of as) v.push(y.e ? y.e(F) : yield* y.g(F)); return yield* d.gen(M, ob, ...v) } } }
        return this.lib(d, n, a, line, o);
      }
      if (isStr(o.t)) {
        const d = Object.prototype.hasOwnProperty.call(STR, n) ? STR[n] : null; if (!d) this.err(line, `String has no ${n}().`); const a = x.args.map(y => this.ex(y)), s = this.conv(o, 'str', line);
        if (d.set) { const l = this.lv(f.a), O = l.o, K = l.k; return mk('void', a, (...v) => v) && { t: 'void', e: F => { const v = a.map(y => plain(y)(F)), ob = O(F), k = K(F); ob[k] = d.cat ? ob[k] + show(v[0], a[0].t) : d.f(M, ob[k], ...v) } } } if (d.any) return mk(d.t, [s, ...a], (t, ...v) => d.f(M, t, ...v)); return this.lib(d, n, a, line, s);
      } this.err(line, `This has no function called ${n}().`);
    }
    if (f.k !== 'id') this.err(line, 'This can’t be called like a function.'); const n = f.v, A = x.args;
    if (this.fns[n]) {
      const fn = this.fns[n], ps = fn.ps, need = ps.filter(p => !p.def).length; if (A.length > ps.length || A.length < need) this.err(line, `${n}() needs ${need === ps.length ? need : need + ' to ' + ps.length} value${ps.length === 1 ? '' : 's'}, but it got ${A.length}.`);
      const a = ps.map((p, i) => { const y = A[i] || p.def; if (p.ref) { const l = this.lv(y, 1), o = l.o, k = l.k; return { t: l.t, e: F => ({ o: o(F), k: k(F) }) } } const t = p.t.arr ? { ptr: p.t.arr } : p.t; return this.conv(this.ex(y), t, line) }), frame = v => { const N = new Array(fn.n); for (let i = 0; i < v.length; i++)N[i] = v[i]; if (++M.depth > 180) { M.depth = 0; throw new SketchError(line, `${n}() keeps calling itself and the board ran out of memory.`) } M.us += 1; M.prev = 0; return N };
      if (!fn.slow && a.every(y => y.e)) { const es = a.map(y => y.e); return { t: fn.t, e: F => { const N = frame(es.map(e => e(F))); fn.body.run(N); M.depth--; return N.r } } }
      return { t: fn.t, g: function* (F) { const v = []; for (const y of a) v.push(y.e ? y.e(F) : yield* y.g(F)); const N = frame(v), b = fn.body; b.run ? b.run(N) : yield* b.gen(N); M.depth--; return N.r }, q: this.dbg && !fn.waits && a.every(plain) ? F => { const N = frame(a.map(y => plain(y)(F))), b = fn.body; b.run ? b.run(N) : M.quiet(b.gen(N)); M.depth--; return N.r } : null };
    }
    const v = this.look(n); if (v) this.err(line, `“${n}” is a variable, not a function.`); if (LIB[n]?.value) return mk({ obj: n }, A.map(y => this.ex(y)), (...w) => LIB[n].make(M, ...w)); const a = A.map(y => this.ex(y)), want = (k, ex) => { if (a.length !== k) this.err(line, `${n}() needs ${k} value${k === 1 ? '' : 's'}${ex ? ', like ' + ex : ''}.`) };
    switch (n) {
      case 'delay': case 'delayMicroseconds': { want(1, n + '(500)'); const d = this.conv(a[0], 'u32', line), k = n === 'delay' ? 1000 : 1; return { t: 'void', g: function* (F) { yield* M.wait((d.e ? d.e(F) : yield* d.g(F)) * k) } } }
      case 'pulseIn': case 'pulseInLong': { if (a.length < 2) want(2, 'pulseIn(echoPin, HIGH)'); const p = this.conv(a[0], 'i16', line), h = this.conv(a[1], 'u8', line), to = a[2] ? this.conv(a[2], 'u32', line) : con('u32', 1e6); return { t: 'u32', g: function* (F) { const T = plain(to)(F), P = plain(p)(F), H = plain(h)(F), us = M.hw.pulse(P, H); if (us && us + M.hw.lead < T) { yield* M.wait(M.hw.lead + us); return Math.round(us) } if (M.hw.moving()) return yield* M.pulseOf(P, H ? 1 : 0, T); yield* M.wait(T); return 0 } } }
      case 'attachInterrupt': { want(3, 'attachInterrupt(digitalPinToInterrupt(2), pressed, FALLING)'); const g = a[1].t.fn && this.fns[a[1].t.fn]; if (!g) this.err(line, 'The second value has to be the name of one of your functions, without ().'); if (g.ps.length || g.t !== 'void') this.err(line, `${g.name}() must be void and take no values to be used here.`); return mk('void', [this.conv(a[0], 'i16', line), this.conv(a[2], 'i16', line)], (p, m) => { const k = p; p = M.hw.pinOfInt(k); if (p === undefined) throw new SketchError(line, `${k >= 0 && Array.isArray(M.mc.ints) && M.mc.ints.includes(k) ? `Write digitalPinToInterrupt(${k}) here, because interrupt ${k} isn’t the same as pin ${k}. ` : ''}Only pins ${pinWords(M.mc, M.mc.ints)} can be used for interrupts on the ${M.hw.name}.`); M.hw.own(p); M.irq[p] = { f: g, m, was: M.hw.read(p) } }) }
      case 'min': case 'max': { want(2); const t = common(a[0].t, a[1].t), g = n === 'min' ? Math.min : Math.max; return mk(t, a.map(y => this.conv(y, t, line)), g, true) } case 'abs': want(1); return mk(a[0].t === 'f' ? 'f' : common(a[0].t, 'i16'), a, Math.abs, true); case 'sq': { want(1); const o = this.op('*', a[0].t, a[0].t, line); return mk(o.t, a, y => o.f(y, y)) }
      case 'constrain': { want(3, 'constrain(x, 0, 255)'); const t = common(common(a[0].t, a[1].t), a[2].t); return mk(t, a.map(y => this.conv(y, t, line)), (y, l, h) => y < l ? l : y > h ? h : y, true) } case 'F': case 'PSTR': want(1); return a[0];
      case 'bitSet': case 'bitClear': case 'bitWrite': { const l = this.lv(A[0]), o = l.o, k = l.k, w = wrap(l.t), b = plain(a[1]), c = n === 'bitWrite' ? plain(a[2]) : () => n === 'bitSet' ? 1 : 0; return { t: 'void', e: F => { const O = o(F), K = k(F), m = 1 << b(F); O[K] = w(c(F) ? O[K] | m : O[K] & ~m) } } }
      case 'sprintf': case 'snprintf': case 'strcpy': case 'strcat': case 'itoa': case 'ltoa': case 'dtostrf': case 'strncpy': {
        const buf = n === 'dtostrf' ? a[3] : n === 'itoa' || n === 'ltoa' ? a[1] : a[0]; if (!buf || !(buf.t.arr === 'char' || buf.t.ptr === 'char')) this.err(line, `${n}() needs a char array to write into, like char text[20];`); const put = (b, s, app) => { const [o, k] = b.o ? [b.o, b.k] : [b, 0]; let i = k; if (app) while (o[i]) i++; if (i + s.length + 1 > o.length) throw new SketchError(line, `The text “${s}” doesn’t fit in this ${o.length}-character array.`); for (const c of s) o[i++] = c.charCodeAt(0); o[i] = 0 };
        return mk('void', a, (...v) => { if (n === 'sprintf') put(v[0], sprintf(arrStr(v[1]), v.slice(2))); else if (n === 'snprintf') put(v[0], sprintf(arrStr(v[2]), v.slice(3)).slice(0, v[1] - 1)); else if (n === 'dtostrf') put(v[3], v[0].toFixed(v[2]).padStart(v[1])); else if (n[0] === 'i' || n[0] === 'l') put(v[1], v[0].toString(v[2] || 10)); else put(v[0], n === 'strncpy' ? arrStr(v[1]).slice(0, v[2]) : arrStr(v[1]), n === 'strcat') });
      }
    }
    if (Object.prototype.hasOwnProperty.call(BUILTIN, n)) return this.lib(BUILTIN[n], n, a, line); this.unknown(n, line);
  }

  /* ---------- debugging ---------- */
  /* Every statement looks whether to stop before it runs */
  watched(r, c, line) { const M = this, seen = this.names(); return { gen: function* (F) { if (!M.hush) { if (M.halts(line)) yield* M.hold(line, F, seen); M.prev = line } M.us += c; M.line = line; return r.run ? r.run(F) : yield* r.gen(F) } } }
  /* The variables that can be used at this point: [name, where it lives, is it global] */
  names() { const had = new Set(), out = []; for (let i = this.scope.length - 1; i >= 0; i--) for (const [n, v] of this.scope[i]) if (!had.has(n)) { had.add(n); if (!v.cv && !v.t?.obj && v.i !== undefined) out.push([n, v, i === 0]) } return out }
  halts(line) { return line !== this.prev && (this.dbg.stops.has(line) || this.mode === 'in' || (this.mode === 'over' && this.depth <= this.from) || (this.mode === 'out' && this.depth < this.from)) }
  *hold(line, F, seen) { this.line = line; this.at = { line, F, seen }; this.mode = 'go'; this.paused = true; while (this.paused) yield; this.at = null }
  /* how: go, in (next line, also inside functions), over (next line here) or out (back to the caller) */
  resume(how) { this.mode = how === 'out' && !this.depth ? 'over' : how; this.from = this.depth; this.paused = false }
  /* Run one of the learner's functions at once, for a library that has to answer straight away */
  now(f, v = []) { const N = new Array(f.n); v.forEach((x, i) => { N[i] = x }); if (f.body.run) f.body.run(N); else this.quiet(f.body.gen(N)) }
  /* Run something to its end without stopping in it */
  quiet(g) { const u = this.until; this.until = Infinity; this.hush++; try { let r; do r = g.next(); while (!r.done); return r.value } finally { this.until = u; this.hush-- } }
  /* What the variables hold now: [{ name, value, global }] */
  values() { if (!this.at) return []; WIDE = this.wide; const { F, seen } = this.at; return seen.map(([name, v, global]) => { let x; if (v.ref) x = F[v.i] && F[v.i].o[F[v.i].k]; else x = v.g ? this.G[v.i] : F[v.i]; return { name, value: x === undefined ? null : showValue(x, v.t), type: typeName(v.t), global } }).filter(q => q.value !== null) }

  /* ---------- running ---------- */
  serial(s) { if (!this.mc.usb) this.hw.send(1, s, this.baud); const T = 1e7 / (this.baud || 9600); this.txEnd = Math.max(this.txEnd, this.us) + s.length * T; if (this.txEnd - this.us > 64 * T) this.us = this.txEnd - 64 * T; this.out += s.replace(/\r/g, ''); if (this.out.length > 20000) this.out = this.out.slice(-12000); this.us += 2 }
  *pause() { do { if (this.us >= this.until) yield; while (this.pend.length) { const q = this.pend.shift(), f = q.f || q, N = new Array(f.n); q.v?.forEach((x, i) => { N[i] = x }); f.body.run ? f.body.run(N) : yield* f.body.gen(N) } } while (this.us >= this.until) }
  *wait(us) { const end = this.us + us; while (this.us < end) { this.us = Math.min(end, Math.max(this.us, this.until)); if (this.us >= this.until || this.pend.length) yield* this.pause() } }
  *start() {
    for (const n of this.inits) n.e ? n.e([]) : yield* n.g([]); const M = this, go = function* (f) { M.prev = 0; const N = new Array(f.n); f.body.run ? f.body.run(N) : yield* f.body.gen(N) }; yield* go(this.fns.setup); this.ready = true;
    for (; ;) { yield* go(this.fns.loop); this.us += 1; if (this.us >= this.until || this.pend.length) yield* this.pause() }
  }
  /* Run until the given time in microseconds */
  run(to) {
    this.until = to; if (this.us >= to || this.paused) return;
    if (!this.noirq) for (const p in this.irq) { const q = this.irq[p]; if (q) { const v = this.hw.read(+p); if (v !== q.was && (q.m === 1 || (q.m === 3) === !!v) && this.pend.length < 4) this.pend.push(q.f); q.was = v } }
    try { this.main.next() } catch (e) { if (e instanceof SketchError) throw e; if (e instanceof RangeError) throw new SketchError(this.line, 'The sketch ran out of memory. A function may be calling itself forever.'); throw e }
  }
}

/* A value as the debugger writes it */
function showValue(x, t, deep = 0) {
  if (t === 'char') return x > 31 && x < 127 ? `'${String.fromCharCode(x)}' (${x})` : String(x); if (t === 'bool') return x ? 'true' : 'false'; if (t === 'f') return String(+(+x).toPrecision(6)); if (t === 'str') return JSON.stringify(x); if (isNum(t)) return String(x);
  if (t?.arr === 'char') return JSON.stringify(arrStr(x)); if (t?.arr) return deep > 1 ? '{…}' : `{${x.slice(0, 12).map(v => showValue(v, t.arr, deep + 1)).join(', ')}${x.length > 12 ? ', …' : ''}}`; if (t?.ptr === 'char') return x?.o ? JSON.stringify(arrStr(x)) : 'null'; if (t?.ptr) return x?.o ? 'points at ' + showValue(x.o[x.k], t.ptr, 2) : 'null'; if (t?.st) return deep > 1 ? '{…}' : `{${Object.entries(x).map(([k, v]) => `${k}: ${typeof v === 'number' ? +(+v).toPrecision(6) : typeof v === 'string' ? JSON.stringify(v) : '…'}`).join(', ')}}`; return '…';
}

/* ---------- What the names of pins mean on a board ---------- */
const constsOf = m => { const k = {}; m.io.forEach((n, i) => { if (/^(A\d+|DAC\d|S[DC][AL]1)$/.test(n) && k[n] === undefined) k[n] = i; if (m.wide && /^D\d+$/.test(n)) k[n] = i }); for (const a in m.same || {}) k['A' + (a - m.a0)] = +a; return Object.assign(k, { LED_BUILTIN: m.led, SDA: m.sda, SCL: m.scl, MOSI: m.spi[0], MISO: m.spi[1], SCK: m.spi[2], SS: m.spi[3], NUM_ANALOG_INPUTS: m.an }, m.dac?.length === 1 ? { [m.chip === 'SAMD21' ? 'DAC0' : 'DAC']: m.dac[0] } : {}, m.wide ? { INT_MAX: 2147483647, INT_MIN: -2147483648 } : {}) };
/* A list of pins in words: 2 and 3, or 0 to 3 and 5 to 13 */
const pinWords = (m, list) => { const n = [...list].map(p => m.io[p]).filter(Boolean), runs = []; for (const k of ['D', 'A']) { const v = [...new Set(n.filter(x => x[0] === k && /^\w\d+$/.test(x)).map(x => +x.slice(1)))].sort((a, b) => a - b), z = k === 'A' ? 'A' : ''; for (let i = 0; i < v.length;) { let j = i; while (v[j + 1] === v[j] + 1) j++; if (j - i > 1) runs.push(`${z}${v[i]} to ${z}${v[j]}`); else for (let q = i; q <= j; q++) runs.push(z + v[q]); i = j + 1 } } return runs.length > 1 ? runs.slice(0, -1).join(', ') + ' and ' + runs[runs.length - 1] : runs[0] || '' };
const analogWords = m => { const k = Object.keys(constsOf(m)).filter(n => /^A\d+$/.test(n)).map(n => +n.slice(1)); return `A0 to A${Math.max(...k)}` };

/* ---------- The pins of a board, joined to the live circuit ---------- */
class Board {
  constructor(id) { const p = part(id) || uno(); this.id = id; this.m = mcuOf(p); this.name = BOARDS[p?.t]?.short || 'Uno'; this.mates = []; this.p = range(this.m.n).map(() => ({ ...CAN })); this.outs = new Set(); this.used = new Set(); this.trig = new Map(); this.last = []; this.fine = { r: this.m.bits, w: 8 } }
  sync() { if (this.circ) { this.circ.advance(this.M.us); this.circ.settle() } }
  /* Some pins have two numbers */
  as(n) { return this.m.same?.[n] ?? n }
  ok(n) { n = this.as(n); if (!this.m.io[n]) throw new SketchError(this.M.line, `The ${this.name} has no pin ${n}. Use ${pinWords(this.m, range(this.m.n)).replace(' and A', ', or A')}.`); this.used.add(n); return this.p[n] }
  set(n, f) { const p = this.ok(n); n = this.as(n); if (this.circ) this.circ.advance(this.M.us); p.av = undefined; f(p); if (this.clocks) { let k = null; for (const c of this.clocks) if (c.pins.includes(n)) (k = k || []).push(c); if (k) { for (const c of k) c.look?.(); for (const c of k) c.tick() } } }
  /* Parts that count every change of a pin, like a stepper driver or a shift register. Called again whenever the wiring changes */
  link() { this.clocks = this.id || uno() ? S.parts.filter(p => DEF[p.t].clock).map(p => DEF[p.t].clock(p, this)) : null; if (!this.clocks?.length) this.clocks = null; this.peers = this.id || uno() ? S.parts.filter(p => DEF[p.t].serial).map(p => ({ p, d: DEF[p.t].serial, m: this.mem(p.id, chatty), to: this.pinOf(p.id + ':' + DEF[p.t].serial.tx), from: this.pinOf(p.id + ':' + DEF[p.t].serial.rx) })) : []; if (this.circ) this.M?.link?.() }
  /* Serial links to modules: bytes arrive one by one, and at the wrong speed they are garbled. all: don't wait for the rest of a message */
  feed(port, all) { if (port.late?.length) this.wireIn(port, all); if (!this.circ || !this.peers?.length || (!all && this.M.us - (port.at ?? -1e9) < 500)) return; port.at = this.M.us; this.sync(); for (const c of this.peers) if (c.to >= 0 && c.to === port.rxPin && this.circ.powered(c.p)) { for (const b of c.d.give(c.p, c.m, this.M.us, all)) if (all || port.rx.length < 64) port.rx.push(port.baud === 9600 ? b : 128 + (b * 7 & 127)); if (all && c.m.end > this.M.us) this.M.us = c.m.end } }
  /* Serial wires between two boards, or from a board to itself. Every byte arrives when it would on a real wire */
  ports() { return this.M.port ? [this.M.port, ...(this.M.softs || [])].filter(q => q.rxPin >= 0) : [] }
  wireOut(pin, s, baud) { for (const b of [this, ...this.mates]) for (const q of b.ports()) if (b.net(q.rxPin) === this.net(pin)) { let t = Math.max(q.free || 0, this.M.us); q.late = q.late || []; for (const c of s) { t += 1e7 / (baud || 9600); if (q.late.length < 400) q.late.push([t, +baud === +q.baud ? c.charCodeAt(0) & 255 : 128 + (c.charCodeAt(0) * 7 & 127)]) } q.free = t } }
  wireIn(q, all) { while (q.late.length && (all || q.late[0][0] <= this.M.us)) { const [t, b] = q.late.shift(); if (all || q.rx.length < 64) q.rx.push(b); if (all && t > this.M.us) this.M.us = t } }
  send(pin, s, baud) { if (this.circ) this.wireOut(pin, s, baud); if (this.circ) for (const c of this.peers || []) if (c.from === pin && this.circ.powered(c.p)) c.d.hear?.(c.p, c.m, +baud === 9600 ? s : s.replace(/[^\n]/g, '?')) }
  /* The powered part of this kind whose pins go to these pins of the board */
  wired(t, pins) { // remembered for 1 ms, because sketches ask in every loop
    if (!this.circ) return null; const key = t + Object.values(pins), had = this.found?.get(key); if (had && had.c === this.circ && this.M.us - had.at < 1000) return had.p; const p = this.find(t, pins); (this.found = this.found || new Map()).set(key, { c: this.circ, at: this.M.us, p }); return p
  }
  find(t, pins) { this.sync(); const c = this.circ; return kind(t).find(p => c.powered(p) && Object.entries(pins).every(([k, n]) => this.m.io[this.as(n)] && this.net(n) === c.sig(p.id + ':' + k))) || null }
  mem(id, make) { this.memory = this.memory || new Map(); if (make && !this.memory.has(id)) this.memory.set(id, make()); return this.memory.get(id) }
  pinOf(key) { const r = this.circ.sig(key); return this.m.io.findIndex((k, n) => k && this.net(n) === r) }
  joined(a, b) { if (this.m.io[a]) this.used.add(a); if (!this.circ) return false; this.sync(); return this.net(a) === this.net(b) }
  i2c(t) { return !this.circ || !!this.wired(t, this.bus) }
  spi(t, cs) { return !this.circ || !!this.wired(t, { [DEF[t].spi]: cs, ...this.fastBus }) }
  get bus() { return { SDA: this.m.sda, SCL: this.m.scl } }
  get fastBus() { const [MOSI, MISO, SCK] = this.m.spi; return { SCK, MOSI, MISO } }
  digital(n) { this.ok(n); if (this.m.aOnly?.includes(n)) throw new SketchError(this.M.line, `${pinWords(this.m, this.m.aOnly)} can only be used with analogRead() on the ${this.name}.`) }
  /* analogRead(0) means A0 */
  analog(n) { const m = this.m; if (n >= 0 && n < m.an) n += m.a0; if (!/^A\d/.test(m.io[n]) && !m.same?.[n]) throw new SketchError(this.M.line, `Pin ${n} of the ${this.name} can’t measure a voltage. Use ${analogWords(m)}.`); return n }
  finer(what, b) { const m = this.m; if (!m.maxBits && !(m.chip === 'ESP32-S3')) throw new SketchError(this.M.line, `The ${this.name} has no ${what}(). It always ${what[6] === 'R' ? 'reads 0 to 1023' : 'takes 0 to 255'}.`); this.fine[what[6] === 'R' ? 'r' : 'w'] = Math.max(1, Math.min(what[6] === 'R' ? m.maxBits : 12, b)) }
  /* Interrupts have numbers of their own on the 8-bit boards */
  intOf(p) { const i = this.m.ints; return Array.isArray(i) ? i.indexOf(p) : i.has(p) ? p : -1 }
  pinOfInt(k) { const i = this.m.ints; return Array.isArray(i) ? i[k] : i.has(k) ? k : undefined }
  own(n) { this.ok(n) }
  /* Is there anything in the circuit that changes by itself? */
  moving() { const c = this.circ; return !!c && (this.mates.length > 0 || c.timed || c.beats.length > 0 || this.p.some(p => p.per)) }
  pinMode(n, m) { this.digital(n); n = this.as(n); this.set(n, p => { if (m === 1 && p.mode === 2) p.hi = 1; /* a pin that was pulled up starts HIGH, as on the chip */ p.mode = m; if (m !== 1) { p.per = 0; p.hi = 0 } else this.outs.add(n) }) }
  write(n, v) { this.digital(n); n = this.as(n); this.M.us += 4; this.set(n, p => { if (p.mode !== 1) { p.mode = v ? 2 : 0; return } if (!v && (p.hi)) this.trig.set(n, this.M.us); p.per = 0; p.hi = v; this.outs.add(n) }) }
  pwm(n, v) { this.M.us += 8; n = this.as(n); const m = this.m, top = 2 ** this.fine.w - 1, dac = m.dac?.includes(n); if (!dac) this.digital(n); this.set(n, p => { p.mode = 1; this.outs.add(n); p.per = 0; if (dac) { p.av = Math.max(0, Math.min(1, v / top)) * m.v; p.hi = v * 2 > top ? 1 : 0 } else if (v <= 0) p.hi = 0; else if (v >= top) p.hi = 1; else if (!m.pwm.has(n)) p.hi = v * 2 > top ? 1 : 0; else { p.per = m.per(n); p.duty = v / top; p.ph = 0 } }) }
  tone(n, f, ms) { if (this.m.chip === 'AT91SAM3X8E') throw new SketchError(this.M.line, 'The Due has no tone(). Use analogWrite(), or turn the pin on and off yourself.'); n = this.as(n); this.set(n, p => { p.mode = 1; this.outs.add(n); if (!f) { p.per = 0; p.hi = 0; p.end = 0 } else { p.per = 1e6 / Math.max(31, f); p.duty = .5; p.ph = this.M.us; p.end = ms ? this.M.us + ms * 1000 : 0 } }) }
  tick() { for (const p of this.p) if (p.end && this.M.us >= p.end) { p.per = 0; p.hi = 0; p.end = 0 } }
  volts(n) { n = this.as(n); const c = this.circ, k = c ? c.nodes[this.id || uno()?.id]?.[n] ?? -1 : -1; return k < 0 || (!c.live.has(k) && this.p[n].mode !== 2 && !c.io.some(e => e.n === k && e.pin?.mode)) ? null : c.V[k] }
  read(n) { this.digital(n); n = this.as(n); this.M.us += 4; const p = this.ok(n), top = this.m.v; if (p.mode === 1) return p.per ? (this.circ && this.circ.high(p) ? 1 : 0) : p.hi; this.sync(); const v = this.volts(n); if (v === null) return p.mode === 2 ? 1 : Math.sin(this.M.us * TAU * 60 / 1e6 + n) + Math.random() - .5 > 0 ? 1 : 0; return this.last[n] = v > top * .6 ? 1 : v < top * .3 ? 0 : this.last[n] || 0 }
  aread(n) { this.M.us += this.m.wide ? 25 : 112; this.ok(n); this.sync(); const v = this.volts(n), full = 2 ** this.fine.r - 1; return v === null ? Math.round((320 + 120 * Math.sin(this.M.us / 9e4) + Math.random() * 60) * full / 1023) : Math.max(0, Math.min(full, Math.round(v / this.m.v * full + (Math.random() - .5) * .8))) }
  net(n) { return this.circ.sig((this.id || uno().id) + ':' + this.m.io[this.as(n)]) }
  pulse(n, hi) { this.sync(); this.lead = 450; if (!this.circ) return 0; const f = k => this.circ.sig(k), me = this.net(n); for (const p of S.parts) { const us = DEF[p.t].pulse?.(p, this, me, hi); if (us) return this.lead = us } for (const s of kind('sonar')) if (hi && f(s.id + ':ECHO') === me && this.circ.powered(s)) for (const [t, at] of this.trig) if (this.net(t) === f(s.id + ':TRIG') && this.M.us - at < 5000) { const cm = s.c.cm * (1 + (Math.random() - .5) * .004); return cm > 400 ? 38000 : cm * 58.3 } return 0 }
  /* A DHT22 sends its numbers in another way than a DHT11, so the wrong type in the sketch gives nonsense */
  dht(n, type = 11) { this.sync(); if (!this.circ) return null; const me = this.net(n), s = [...kind('dht'), ...kind('dht22')].find(s => this.circ.sig(s.id + ':DATA') === me && this.circ.powered(s)); if (!s) return null; const new22 = s.t === 'dht22'; return new22 === (type !== 11) ? [s.c.temp, s.c.hum] : new22 ? [Math.round(s.c.temp * 10) >> 8, Math.round(s.c.hum * 10) >> 8] : [s.c.temp * 25.6, s.c.hum * 25.6] }
}
/* Read a sketch without running it for long: finds mistakes, and which pins it uses as outputs */
function inspectSketch(src) {
  const b = new Board(); let M; try { M = new Sketch(src, b) } catch (e) { if (e instanceof SketchError) return { error: e, outs: new Set() }; throw e }
  b.M = M; try { const t = performance.now(); for (let k = 1; k <= 40 && performance.now() - t < 25; k++) { M.run(k * 5e4); b.tick() } } catch (e) { if (!(e instanceof SketchError)) throw e } return { outs: b.outs, used: b.used };
}
