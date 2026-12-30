/* WireItUp — the modules as they really talk, for sketches that the real Arduino compiler made (chip.js).
   SIGNALS[type](p, x) joins a module to the pins it is wired to. Times are in microseconds, and x has
     hear(pin, f)     calls f(level, now) at every change that the sketch makes on that pin of the module
     hold(pin, v)     the module puts 0 or 1 on the wire; null lets go
     pull(pin, on)    the module pulls a shared wire down, or lets it go up again
     after(us, f), poll(f), us(), on()    later, every 0.1 ms, the time, and whether it has power
     mem              what it remembers. mem.view is what it shows, in the form that the libraries in libs.js use
     quick(pin)       changes too fast to matter to the rest of the circuit
   SPIS[type](p, x) are modules that get whole bytes over SPI: pick(on) when CS changes, and byte(v) gives the answer.
   Modules on the I2C bus have a bus entry instead, explained in modules3.js. */
'use strict';
const SIGNALS = {}, SPIS = {}, wobble = k => (Math.random() - .5) * k;

/* ---------- One data wire ---------- */
SIGNALS.sonar = (p, x) => { const m = x.mem; x.hold('ECHO', 0); let up = 0; x.hear('TRIG', (v, us) => { if (v) { up = us; return } if (us - up < 8 || us < (m.busy || 0)) return; const cm = p.c.cm * (1 + wobble(.004)), w = cm > 400 ? 38000 : cm * 58.3; m.busy = us + 460 + w; x.after(450, () => { x.hold('ECHO', 1); x.after(w, () => x.hold('ECHO', 0)) }) }) };
/* The sketch pulls DATA down for a while and lets go. Then the sensor sends 40 bits: 50 µs down, and 26 or 70 µs up for a 0 or a 1 */
const dhtTalk = (least, bytes) => (p, x) => {
  let down = 0, busy = 0; x.hear('DATA', (v, us) => {
    if (!v) { down = us; return } if (us - down < least || us < busy) return; const b = bytes(p.c), T = [[0, 80], [1, 80]]; b.push(b.reduce((a, q) => a + q, 0) & 255); for (const q of b) for (let i = 7; i >= 0; i--) T.push([0, 50], [1, q >> i & 1 ? 70 : 26]); T.push([0, 50]);
    let t = 30; for (const [lv, w] of T) { x.after(t, () => x.pull('DATA', !lv)); t += w } x.after(t, () => x.pull('DATA', false)); busy = us + t
  })
};
SIGNALS.dht = dhtTalk(15000, c => { const h = c.hum, t = Math.abs(c.temp); return [h | 0, Math.round(h % 1 * 10), t | 0, Math.round(t % 1 * 10) | (c.temp < 0 ? 128 : 0)] });
SIGNALS.dht22 = dhtTalk(800, c => { const h = Math.round(c.hum * 10), t = Math.round(Math.abs(c.temp) * 10); return [h >> 8, h & 255, t >> 8 | (c.temp < 0 ? 128 : 0), t & 255] });

const crc8 = b => { let c = 0; for (let v of b) for (let i = 0; i < 8; i++) { const k = (c ^ v) & 1; c >>= 1; if (k) c ^= 0x8C; v >>= 1 } return c };
const wireBits = b => b.flatMap(v => range(8).map(i => v >> i & 1)), wireBytes = b => range(b.length >> 3).map(k => b.slice(k * 8, k * 8 + 8).reduce((a, v, i) => a | v << i, 0));
/* DS18B20: the sketch pulls the wire down to start every bit. A short pull writes a 1 or asks for a bit, a long one writes a 0, and a very long one starts over */
SIGNALS.ds18 = (p, x) => {
  const m = x.mem, id = [0x28, 0xFF, ...range(5).map(i => [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0) + i & 0xFFFFFF, 7) >> i & 255)]; id.push(crc8(id)); const ID = wireBits(id); m.set = m.set || [0x4B, 0x46, 0x7F]; m.raw = m.raw ?? 0x0550; let st = 'rest', got = [], out = [], down = 0, asked = false, k = 0;
  const board = () => { const b = [m.raw & 255, m.raw >> 8 & 255, ...m.set, 0xFF, 0x0C, 0x10]; return [...b, crc8(b)] }, find = () => { out = [ID[k], 1 - ID[k]] };
  const bit = v => {
    if (st === 'find') { if (v !== ID[k]) { st = 'rest'; return } if (++k > 63) { st = 'do'; got = []; return } find(); return } got.push(v);
    if (st === 'match') { if (got.length === 64) { st = got.every((q, i) => q === ID[i]) ? 'do' : 'rest'; got = [] } return } if (st === 'set') { if (got.length === 24) { m.set = wireBytes(got); st = 'rest' } return }
    if (got.length < 8 || st === 'rest') return; const [c] = wireBytes(got); got = [];
    if (st === 'rom') { st = 'do'; if (c === 0x55) st = 'match'; else if (c === 0x33) out = ID.slice(); else if (c === 0xF0) { st = 'find'; k = 0; find() } else if (c !== 0xCC) st = 'rest' }
    else if (c === 0x44) { m.done = x.us() + 94e3 * (1 << (m.set[2] >> 5 & 3)) - 2e3; m.raw = Math.round((p.c.temp + wobble(.06)) * 16) & 0xFFFF & -1 << 3 - (m.set[2] >> 5 & 3); st = 'busy' } else if (c === 0xBE) out = wireBits(board()); else if (c === 0x4E) st = 'set'; else if (c === 0xB4) out = Array(8).fill(1); else st = 'rest'
  };
  x.hear('DATA', (v, us) => {
    if (!v) { down = us; asked = out.length > 0 || st === 'busy'; if (asked && !(out.length ? out.shift() : us > m.done)) { x.pull('DATA', true); x.after(30, () => x.pull('DATA', false)) } return }
    const w = us - down; if (w > 400) { st = 'rom'; got = []; out = []; x.after(30, () => x.pull('DATA', true)); x.after(150, () => x.pull('DATA', false)) } else if (!asked) bit(w < 30 ? 1 : 0)
  })
};
/* Infrared: the NEC code, as the receiver gives it. Upside down: LOW while light comes in */
SIGNALS.ir = (p, x) => {
  const m = x.mem; x.hold('OUT', 1); let busy = 0; const send = T => { let t = 1, lv = 0; for (const w of T) { const v = lv; x.after(t, () => x.hold('OUT', v)); t += w; lv ^= 1 } x.after(t, () => x.hold('OUT', 1)); busy = x.us() + t };
  x.poll(us => { const h = HOLD.get(p.id); if (!h || us < busy + 5000 || !x.on()) return; if (m.n === undefined && !h.down) m.n = h.n; if (m.n !== h.n) { m.n = h.n; m.at = us; const c = REMOTE[h.k][1]; send([9000, 4500, ...wireBits([0, 255, c, 255 - c]).flatMap(b => [562, b ? 1688 : 562]), 562]) } else if (h.down && us - m.at > 110000) { m.at = us; send([9000, 2250, 562]) } })
};
/* RGB LEDs: every bit is a pulse, long for a 1. After 50 µs of quiet they show their new colors */
SIGNALS.neo = SIGNALS.ring = (p, x) => {
  const m = x.mem, n = p.t === 'ring' ? 12 : 8; m.view = m.view || { shown: null }; x.quick('DIN'); let up = 0, last = 0, bits = 0, v = 0, px = [], due = false;
  const show = () => { const left = last + 50 - x.us(); if (left > 0) { x.after(left, show); return } due = false; const was = m.view.shown || range(n).map(() => [0, 0, 0]); m.view.shown = was.map((c, i) => { const g = px[i]; return g === undefined ? c : [g >> 8 & 255, g >> 16 & 255, g & 255] }); px = []; bits = v = 0 };
  x.hear('DIN', (lv, us) => { last = us; if (lv) { up = us; return } v = v << 1 | (us - up > .6 ? 1 : 0); if (++bits === 24) { px.push(v & 0xFFFFFF); bits = v = 0 } if (!due) { due = true; x.after(50, show) } })
};

/* ---------- Clock and data ---------- */
/* TM1637: like I2C, but it takes the lowest bit first and has no address */
SIGNALS.tm = (p, x) => {
  const m = x.mem, o = m.view = m.view || { seg: [0, 0, 0, 0], lit: false }; let c = 1, h = 1, ack = 0, d = 1, n = -1, b = 0, first = false, at = 0, fixed = false;
  const line = () => { const v = h && !ack ? 1 : 0; if (v === d) return; d = v; if (!c) return; if (!v) { n = b = 0; first = true } else n = -1 }, take = v => { if (first) { first = false; if ((v & 0xC0) === 0x40) fixed = !!(v & 4); else if ((v & 0xC0) === 0xC0) at = v & 7; else if (v & 128) o.lit = !!(v & 8) } else { if (at < 4) o.seg[at] = v; if (!fixed) at++ } };
  x.hear('DIO', v => { h = v; line() });
  x.hear('CLK', v => { if (c === v) return; c = v; if (n < 0) return; if (v) { if (n < 8) b |= d << n; n++; return } if (n === 8) { take(b); ack = 1; x.pull('DIO', true); line() } else if (n === 9) { ack = 0; x.pull('DIO', false); line(); n = b = 0 } })
};
/* MAX7219: 16 bits, then CS goes HIGH. The first byte chooses a row or a setting */
SIGNALS.matrix = (p, x) => {
  const m = x.mem, o = m.view = m.view || { rows: Array(8).fill(0), awake: false }; let d = 0, b = 0; x.hear('DIN', v => { d = v }); x.hear('CLK', v => { if (v) b = (b << 1 | d) & 0xFFFF });
  x.hear('CS', v => { if (!v) return; const r = b >> 8 & 15, q = b & 255; if (r > 0 && r < 9) m.rows = Object.assign(m.rows || Array(8).fill(0), { [r - 1]: q }); if (r === 12) o.awake = !!(q & 1); if (r === 15) m.all = q & 1; o.rows = m.all ? Array(8).fill(255) : (m.rows || o.rows).slice() })
};
/* HX711: DT goes LOW when a measurement is ready. 24 pulses read it, and one to three more choose the next */
SIGNALS.hx711 = (p, x) => {
  let n = 0, v = 0, ready = false, next = x.us() + 1000; x.hold('DT', 1); x.poll(us => { if (!ready && us > next && x.on()) { ready = true; n = 0; x.hold('DT', 0) } });
  x.hear('SCK', (lv, us) => { if (!lv || !ready && n < 25) return; if (!n) v = Math.round(84000 + p.c.g * 420 + wobble(160)); n++; if (n < 25) x.hold('DT', v >> 24 - n & 1); else if (n === 25) { x.hold('DT', 1); ready = false; next = us + 12000 } })
};
/* TCS3200: pulses that get faster with more light */
SIGNALS.color = (p, x) => { const hw = x.chip.hw, key = p.id + ':OUT', me = x.mem.run = (x.mem.run || 0) + 1; let v = 0; const go = () => { if (x.mem.run !== me) return; const w = x.on() ? DEF.color.pulse(p, hw, hw.circ.sig(key), v) : 0; if (w) v ^= 1; x.hold('OUT', v); x.after(w || 2000, go) }; x.hold('OUT', 0); go() };
/* A module that sends text over a pin that isn't D0, for SoftwareSerial. A byte is a start bit, 8 bits and a stop bit, at 9600 baud */
const softLine = (M, c) => {
  const T = 1e6 / 9600, m = M.hw.mem(c.p.id, chatty); let busy = 0, reading = false;
  if (c.to >= 0 && !M.uarts.some(u => u.port.rxPin === c.to)) { M.hold(c.to, 1); M.polls.push(us => { if (!M.hw.circ?.powered(c.p)) return; m.bits = m.bits || []; m.bits.push(...c.d.give(c.p, m, us)); if (us < busy || !m.bits.length) return; const b = m.bits.shift(), t0 = Math.max(us, busy); [0, ...range(8).map(i => b >> i & 1), 1].forEach((v, i) => M.after(i * T + 1, () => M.hold(c.to, v))); busy = t0 + 10 * T }) }
  if (c.from >= 0 && !M.hardTx(c.from)) M.ears[c.from].push(v => { if (v || reading || !M.hw.circ?.powered(c.p)) return; reading = true; let b = 0; for (let i = 0; i < 8; i++) M.after(T * (i + 1.5), () => { b |= M.level[c.from] << i }); M.after(T * 9.5, () => { reading = false; if (M.level[c.from]) c.d.hear?.(c.p, m, String.fromCharCode(b)) }) })
};

/* ---------- Displays ---------- */
/* HD44780, the chip in every character display */
class Letters {
  constructor() { this.view = { ready: false, bl: true, v: 0, buf: [Array(16).fill(' '), Array(16).fill(' ')] }; this.ram = new Uint8Array(128).fill(32); this.own = new Uint8Array(64); this.at = 0; this.cg = false; this.dir = 1; this.roll = false; this.shift = 0; this.four = false; this.half = null }
  /* The four upper data lines when E goes LOW */
  nibble(rs, v) { if (!this.four) { this.byte(rs, v << 4); return } if (this.half === null) { this.half = v; return } const b = this.half << 4 | v; this.half = null; this.byte(rs, b) }
  byte(rs, b) {
    if (rs) { if (this.cg) { this.own[this.at & 63] = b; this.at = this.at + this.dir & 63 } else { this.ram[this.at] = b; this.step(this.dir); if (this.roll) this.shift += this.dir } }
    else if (b & 128) { this.at = b & 127; this.cg = false } else if (b & 64) { this.at = b & 63; this.cg = true } else if (b & 32) { const f = !(b & 16); if (f !== this.four) this.half = null; this.four = f } else if (b & 16) { const d = b & 4 ? 1 : -1; if (b & 8) this.shift -= d; else this.step(d) } else if (b & 8) this.view.ready = !!(b & 4); else if (b & 4) { this.dir = b & 2 ? 1 : -1; this.roll = !!(b & 1) } else { if (b & 1) { this.ram.fill(32); this.dir = 1 } if (b) { this.at = this.shift = 0; this.cg = false } }
    this.draw();
  }
  step(d) { this.at += d; if (this.at === 40) this.at = 64; else if (this.at === 104) this.at = 0; else if (this.at < 0) this.at = 103; else if (this.at === 63) this.at = 39 }
  draw() { this.view.v++; for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) { const b = this.ram[r * 64 + ((c + this.shift) % 40 + 40) % 40]; this.view.buf[r][c] = b < 16 ? range(5).map(x => range(8).reduce((a, y) => a | (this.own[(b & 7) * 8 + y] >> 4 - x & 1) << y, 0)) : String.fromCharCode(b) } }
}
SIGNALS.lcd16 = (p, x) => { const m = x.mem, s = m.scr = m.scr || new Letters(), v = { RS: 0, D4: 0, D5: 0, D6: 0, D7: 0 }; m.view = s.view; for (const k in v) x.hear(k, b => { v[k] = b }); x.hear('E', e => { if (!e) s.nibble(v.RS, v.D4 | v.D5 << 1 | v.D6 << 2 | v.D7 << 3) }) };
/* The I2C board on the back of an LCD: bit 0 is RS, 2 is E, 3 the light, and 4 to 7 the data lines */
DEF.lcd.bus = { a: () => 0x27, put(p, m, b) { const s = m.scr = m.scr || new Letters(); m.view = s.view; for (const v of b) { if (m.was & 4 && !(v & 4)) s.nibble(m.was & 1, m.was >> 4); m.was = v; s.view.bl = !!(v & 8) } }, get: (p, m) => m.was || 0 };
/* SSD1306: a byte is a column of eight dots. The byte after the address says whether commands or dots follow */
const OLEDARGS = { 0x20: 1, 0x21: 2, 0x22: 2, 0x81: 1, 0xA8: 1, 0xD3: 1, 0xD5: 1, 0xD9: 1, 0xDA: 1, 0xDB: 1, 0x8D: 1, 0x26: 6, 0x27: 6, 0x29: 5, 0x2A: 5, 0xA3: 2, 0xD6: 1, 0x23: 1 };
DEF.oled.bus = {
  a: () => 0x3C, get: () => 0, put(p, m, b) {
    if (!m.dots) Object.assign(m, { dots: new Uint8Array(1024), mode: 2, c0: 0, c1: 127, p0: 0, p1: 7, c: 0, pg: 0, cmd: [], view: { ready: false, w: 128, h: 64, shown: new Uint8Array(8192), inv: 0, path: null } }); let i = 0;
    while (i < b.length) { const k = b[i++], one = k & 128, stop = one ? i + 1 : b.length; for (; i < stop && i < b.length; i++) k & 64 ? this.dot(m, b[i]) : this.order(m, b[i]) } m.view.path = null; m.old = true
  },
  dot(m, v) { m.dots[m.pg * 128 + m.c] = v; if (m.mode === 1) { if (++m.pg > m.p1) { m.pg = m.p0; if (++m.c > m.c1) m.c = m.c0 } } else if (++m.c > (m.mode ? 127 : m.c1)) { m.c = m.mode ? 0 : m.c0; if (!m.mode && ++m.pg > m.p1) m.pg = m.p0 } },
  order(m, v) {
    const q = m.cmd; q.push(v); const [c, a, b] = q; if (q.length <= (OLEDARGS[c] || 0)) return; m.cmd = [];
    if (c === 0x20) m.mode = Math.min(2, a & 3); else if (c === 0x21) { m.c = m.c0 = a & 127; m.c1 = b & 127 } else if (c === 0x22) { m.pg = m.p0 = a & 7; m.p1 = b & 7 } else if (c < 16) m.c = m.c & 0x70 | c; else if (c < 32) m.c = m.c & 15 | (c & 7) << 4; else if (c >= 0xB0 && c < 0xB8) m.pg = c & 7; else if (c >= 0x40 && c < 0x80) m.start = c & 63; else if (c === 0xA0 || c === 0xA1) m.flipX = c === 0xA0; else if (c === 0xC0 || c === 0xC8) m.flipY = c === 0xC0; else if (c === 0xA4 || c === 0xA5) m.all = c & 1; else if (c === 0xA6 || c === 0xA7) m.view.inv = c & 1; else if (c === 0xAE || c === 0xAF) m.view.ready = !!(c & 1)
  }
};
/* What a display shows, from its own memory. The dots of an OLED are only worked out when someone looks */
const seenOn = (bd, p) => {
  const m = bd?.mem(p.id), o = m?.view; if (!o || o.ready === false) return null;
  if (m.dots && m.old) { m.old = false; for (let y = 0; y < 64; y++) { const Y = ((m.flipY ? 63 - y : y) + (m.start || 0)) & 63; for (let x = 0; x < 128; x++) o.shown[y * 128 + x] = m.all ? 1 : m.dots[(Y >> 3) * 128 + (m.flipX ? 127 - x : x)] >> (Y & 7) & 1 } } return o
};

/* ---------- Sensors with registers ---------- */
/* BMP280: gives raw numbers, and the constants to turn them into degrees and pascals. This works the sums backwards */
const BMPK = [27504, 26435, -1000, 36477, -10685, 3024, 2855, 140, -7, 15500, -14600, 6000], bmpFine = r => { const [a, b, c] = BMPK; return (r / 16384 - a / 1024) * b + (r / 131072 - a / 8192) ** 2 * c };
const bmpPa = (r, f) => { const P = [0, 0, 0, ...BMPK.slice(3)], v = f / 2 - 64000; let w = v * v * P[8] / 32768; w = (w + v * P[7] * 2) / 4 + P[6] * 65536; const u = (1 + (P[5] * v * v / 524288 + P[4] * v) / 524288 / 32768) * P[3]; let q = (1048576 - r - w / 4096) * 6250 / u; return q + (P[11] * q * q / 2147483648 + q * P[10] / 32768 + P[9]) / 16 };
const solveFor = (f, want, lo, hi) => { const up = f(hi) > f(lo); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f(m) > want === up) hi = m; else lo = m } return lo };
DEF.bmp.bus = {
  a: DEF.bmp.bus.a, put(p, m, b) { m.at = b[0]; m.keep = m.keep || {}; for (let i = 0; i + 1 < b.length; i += 2) m.keep[b[i]] = b[i + 1] },
  get(p, m) {
    const r = m.at = (m.at ?? 0) & 255; m.at++; if (r === 0xF7 || r === 0xFA) { const t = solveFor(bmpFine, (p.c.temp + wobble(.02)) * 5120, 0, 1048575), q = solveFor(v => bmpPa(v, bmpFine(t)), p.c.hpa * 100 + wobble(4), 0, 1048575); m.raw = [q >> 12, q >> 4 & 255, (q & 15) << 4, t >> 12, t >> 4 & 255, (t & 15) << 4] }
    return r === 0xD0 ? 0x58 : r >= 0x88 && r < 0xA0 ? BMPK[r - 0x88 >> 1] >> (r & 1) * 8 : r >= 0xF7 && r < 0xFD ? m.raw?.[r - 0xF7] ?? 128 : r === 0xF3 ? 0 : m.keep?.[r] ?? 0
  }
};
/* MPU-6050: the ranges that a sketch sets change what the numbers mean */
{
  const read = DEF.mpu.bus.get, a = DEF.mpu.bus.a; DEF.mpu.bus = {
    a, put(p, m, b) { m.at = b[0]; m.keep = m.keep || {}; b.slice(1).forEach((v, i) => { m.keep[b[0] + i] = b[0] + i === 0x6B ? v & 127 : v; if (b[0] + i === 0x6B && v & 128) m.keep = { 0x6B: 0x40 } }); if (b.length > 1) m.at = b[0] + b.length - 1 },
    get(p, m, us) { const r = (m.at ?? 0) & 255, k = m.keep || {}; if (r >= 0x3B && r < 0x49) { const s = r >= 0x43 ? k[0x1B] >> 3 & 3 : r < 0x41 ? k[0x1C] >> 3 & 3 : 0; if (!(r - 0x3B & 1)) { m.at = r; const hi = read(p, m, us); m.at = r + 1; let v = (hi << 8 | read(p, m, us)) << 16 >> 16; if (r >= 0x43) v = Math.round(wobble(p.c.shake ? 40000 : 40)); m.w = v >> s; m.at = r + 1; return m.w >> 8 & 255 } m.at = r + 1; return (m.w ?? 0) & 255 } if (r in k && r !== 0x75) { m.at = r + 1; return k[r] } return read(p, m, us) }
  };
}
/* DS3231: keeps the time that a sketch gives it */
{
  const un = v => (v >> 4) * 10 + (v & 15), base = () => Date.now() - new Date().getTimezoneOffset() * 6e4;
  DEF.rtc.bus = {
    a: () => 0x68, put(p, m, b) { m.at = b[0]; m.keep = m.keep || {}; b.slice(1).forEach((v, i) => { m.keep[b[0] + i] = v }); if (b[0] === 0 && b.length >= 8) { const [s, n, h, , d, o, y] = b.slice(1); m.off = Date.UTC(2000 + un(y), un(o & 31) - 1, un(d), un(h & 63), un(n), un(s)) - base() } if (b.length > 1) m.at = b[0] + b.length - 1 },
    get(p, m) { const r = m.at = (m.at ?? 0) & 255; m.at++; if (!r || !m.d) m.d = new Date(base() + (m.off || 0)); const d = m.d; return [bcd(d.getUTCSeconds()), bcd(d.getUTCMinutes()), bcd(d.getUTCHours()), d.getUTCDay() || 7, bcd(d.getUTCDate()), bcd(d.getUTCMonth() + 1), bcd(d.getUTCFullYear() % 100)][r] ?? (r === 0x11 ? 26 : r === 0x12 ? 64 : r === 15 ? 0 : m.keep?.[r] ?? 0) }
  };
}
DEF.bh1750.bus.turn = (p, m) => { m.lo = false };
/* VL53L0X: most of its registers only have to keep what was written. A measurement takes 33 ms */
DEF.vl53.bus = {
  a: () => 0x29, put(p, m, b, us) { m.at = b[0]; m.keep = m.keep || {}; b.slice(1).forEach((v, i) => { const r = b[0] + i; m.keep[r] = v; if (!r) m.due = v ? us + 33000 : 0, m.loop = v & 6; if (r === 0x0B && v & 1) m.due = m.loop ? Math.max(us + 1000, m.due + 33000) : Infinity }) },
  get(p, m, us) {
    const r = (m.at = (m.at ?? 0) & 255), k = m.keep || {}; m.at++; if (r === 0x14) { const d = p.c.mm >= 2000 ? 8190 : Math.max(0, Math.round(p.c.mm + wobble(4))); m.res = [(d > 8000 ? 0x20 : 0x58) | (us >= (m.due || 0) ? 1 : 0), 0, 0x10, 0, 0, 0, ...(d > 8000 ? [0, 0] : [2, 127]), 0, 1, d >> 8, d & 255]; m.at = 0x15; return m.res[0] }
    if (r === 0x1E) { const d = p.c.mm >= 2000 ? 8190 : Math.max(0, Math.round(p.c.mm + wobble(4))); m.res = m.res && m.whole ? m.res : [...Array(10).fill(0), d >> 8, d & 255] } if (r > 0x14 && r < 0x20) return m.res?.[r - 0x14] ?? 0;
    return !r ? (k[0] ?? 0) & 0xFE : r === 0x13 ? us >= (m.due || 0) ? 0x44 : 0x40 : r === 0xC0 ? 0xEE : r === 0xC1 ? 0xAA : r === 0xC2 ? 0x10 : r === 0x83 ? 1 : r > 0x8F && r < 0x94 ? k[0x94] === 0x6B ? r === 0x92 ? 0x85 : 0 : 255 : r === 0xB6 ? 11 : k[r] ?? { 1: 0xFF, 0x46: 0x26, 0x50: 6, 0x52: 0x96, 0x70: 4, 0x71: 2, 0x72: 0x8B }[r] ?? 0
  }
};

/* ---------- SPI ---------- */
/* RC522: the reader is a set of registers, and a list of bytes that goes to the card and back. The card is a MIFARE Classic with 1 KB */
const crcA = b => { let c = 0x6363; for (let v of b) { v ^= c & 255; v = (v ^ v << 4) & 255; c = c >> 8 ^ v << 8 ^ v << 3 ^ v >> 4 } return [c & 255, c >> 8 & 255] };
SPIS.rfid = (p, x) => {
  const m = x.mem; let R, box = [], n = 0, at = 0, reading = false, open = -1, writing = -1, card = 0, state = 'rest', turn = 0; const reset = () => { R = new Uint8Array(64); R[1] = 0x20; R[0x37] = 0x92; R[0x0E] = 0x80; R[7] = 0x21; box = []; open = -1 }; reset(); m.tags = m.tags || {};
  const uid = () => { const u = CARDID[card]; return [...u, u.reduce((a, b) => a ^ b, 0)] }, block = k => { const d = m.tags[card] = m.tags[card] || {}; return d[k] = d[k] || (k === 0 ? [...uid(), 8, 4, 0, 0x62, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69] : k % 4 === 3 ? [...Array(6).fill(0), 0xFF, 7, 0x80, 0x69, ...Array(6).fill(255)] : Array(16).fill(0)) }, seal = b => [...b, ...crcA(b)];
  /* What the card answers: [bytes, bits in the last one], or null when it stays silent */
  const ask = b => {
    if (card !== p.c.card) { card = p.c.card; state = 'rest'; open = writing = -1 } if (!card) return null; const [a, c] = b;
    if (writing >= 0 && b.length === 18) { block(writing).splice(0, 16, ...b.slice(0, 16)); writing = -1; return [[0x0A], 4] } if (a === 0x26 || a === 0x52) { open = -1; if (state === 'on' || (state === 'off' && a === 0x26)) { if (state === 'on') state = 'rest'; return null } state = 'ready'; return [[4, 0], 0] }
    if (a === 0x93 && c === 0x20 && state === 'ready') return [uid(), 0]; if (a === 0x93 && c === 0x70 && state === 'ready' && uid().every((v, i) => v === b[i + 2])) { state = 'on'; return [seal([8]), 0] } if (a === 0x50) { state = 'off'; return null }
    if (a === 0x30 && state === 'on') return open === c >> 2 ? [seal(block(c)), 0] : [[4], 4]; if (a === 0xA0 && state === 'on') { if (open !== c >> 2) return [[4], 4]; writing = c; return [[0x0A], 4] } return null
  };
  const talk = () => { const sent = box, me = ++turn; box = []; R[4] |= 0x40; R[6] = 0; const got = ask(sent); if (got) { box = got[0].slice(); R[0x0C] = got[1]; R[4] |= 0x30 } else x.after(25000, () => { if (me === turn) R[4] |= 1 }) };
  const order = c => { turn++; if (c === 15) { reset(); return } if (c === 3) { const [lo, hi] = crcA(box); box = []; R[0x22] = lo; R[0x21] = hi; R[5] |= 4 } if (c === 14) { const b = box; box = []; if (card && state === 'on' && b.slice(2, 8).every(v => v === 255)) { open = b[1] >> 2; R[8] |= 8; R[4] |= 0x10 } else x.after(25000, () => { R[4] |= 1 }) } };
  const write = (r, v) => { if (r === 9) { if (box.length < 64) box.push(v); return } if (r === 10) { if (v & 128) box = []; return } if (r === 4 || r === 5) { R[r] = v & 128 ? R[r] | v & 127 : R[r] & ~v; return } if (r === 0x37) return; R[r] = v; if (r === 1) { R[1] = v & 0x2F; if ((v & 15) !== 7) order(v & 15) } if (r === 0x0D && v & 128 && (R[1] & 15) === 12) { R[0x0D] &= 127; talk() } if (r === 8 && !(v & 8)) open = -1 };
  const read = r => r === 9 ? box.shift() ?? 0 : r === 10 ? box.length : R[r];
  return { pick(on) { n = 0 }, byte(v) { if (!n++) { reading = !!(v & 128); at = v >> 1 & 63; return 0 } if (!reading) { write(at, v); return 0 } const r = read(at); at = v >> 1 & 63; return r } };
};
/* nRF24L01: a radio with registers, and room for three messages each way. Its partner is the panel on the module, and radios on other boards */
const airText = b => { b = b.slice(); while (b.length && !b[b.length - 1]) b.pop(); return b.length > 1 && b.every(c => c > 8 && c < 127) ? String.fromCharCode(...b) : String((b[0] ?? 0) | ((b[1] ?? 0) << 24 >> 16)) };
const asRaw = v => v?.v !== undefined ? asRaw(v.v) : typeof v === 'string' ? textBytes(v) : typeof v === 'number' ? Number.isInteger(v) ? [v & 255, v >> 8 & 255] : [...new Uint8Array(Float32Array.of(v).buffer)] : Array.isArray(v) ? v.map(c => c & 255) : Object.values(v || {}).flatMap(asRaw);
SPIS.nrf = (p, x) => {
  const m = x.mem, M = x.chip; m.log = m.log || []; m.q = m.q || []; const R = m.R = m.R || { 0: [8], 1: [63], 2: [3], 3: [3], 4: [3], 5: [2], 6: [15], 10: [231, 231, 231, 231, 231], 11: [194, 194, 194, 194, 194], 12: [195], 13: [196], 14: [197], 15: [198], 16: [231, 231, 231, 231, 231] }; let c = -1, n = 0, got = [], ce = 0, busy = false; m.tx = m.tx || []; m.air = m.air || []; m.flag = m.flag || 0;
  const conf = () => R[0][0], listens = () => ce && (conf() & 3) === 3, status = () => m.flag | (m.air.length ? m.air[0].k << 1 : 14) | (m.tx.length > 2 ? 1 : 0), pipe = to => { for (let k = 0; k < 6; k++) if (R[2][0] >> k & 1) { const a = k < 2 ? R[10 + k] : [R[10 + k][0], ...R[11].slice(1)]; if (a.join() === to) return k } return -1 };
  m.take = (to, ch, b) => { const k = listens() && R[5][0] === ch ? pipe(to) : -1; if (k < 0 || m.air.length > 2) return false; const w = R[17 + k]?.[0] || 0, dyn = (R[29]?.[0] || 0) & 4 && (R[28]?.[0] || 0) >> k & 1; m.air.push({ k, b: dyn || !w ? b : range(w).map(i => b[i] ?? 0) }); m.flag |= 64; return true };
  const send = () => { if (busy || !ce || !m.tx.length || (conf() & 3) !== 2 || !x.on()) return; busy = true; x.after(500, () => { busy = false; const b = m.tx[0]; if (!b) return; const s = airText(b), to = R[16].join(); M.radioAt = x.us(); m.log.push({ s: s.slice(0, 15) }); if (m.log.length > 40) m.log.splice(0, 20); let heard = kind('nrf').length < 2; for (const w of M.hw.mates) for (const q of kind('nrf')) { const o = w.mem(q.id); if (q !== p && o?.take?.(to, R[5][0], b)) { heard = true; o.log.push({ s: s.slice(0, 15), me: 1 }) } else if (q !== p && w.M.radios?.some(r => r.on && r.hear && r.ch === R[5][0] && [...r.from].some(a => a === R[16].join('.') || wireAddress(a) === to)) && o?.q?.length < 3) { heard = true; o.q.push(s); o.log.push({ s: s.slice(0, 15), me: 1 }) } } if (heard || !(R[1][0] & 1)) { m.tx.shift(); m.flag |= 32 } else m.flag |= 16; if (!(m.flag & 16)) send() }) };
  x.hear('CE', v => { ce = v; send() }); x.poll(() => { if (m.q.length && m.air.length < 3 && listens() && x.on()) { const b = asRaw(m.q.shift()), k = (R[2][0] & 2) ? 1 : 0; const w = R[17 + k]?.[0] || 0, dyn = (R[29]?.[0] || 0) & 4 && (R[28]?.[0] || 0) >> k & 1; m.air.push({ k, b: dyn || !w ? b : range(w).map(i => b[i] ?? 0) }); m.flag |= 64 } });
  const done = () => { if (c < 0) return; if ((c & 0xE0) === 0x20 && got.length) { const r = c & 31; if (r === 7) { m.flag &= ~(got[0] & 0x70); send() } else { R[r] = [...got, ...(R[r] || []).slice(got.length)]; if (!r) send() } } else if (c === 0xA0 || c === 0xB0) { if (m.tx.length < 3) m.tx.push(got.slice()); send() } else if (c === 0x61) m.air.shift(); else if (c === 0xE1) m.tx = []; else if (c === 0xE2) m.air = []; c = -1 };
  return { pick(on) { if (!on) done(); n = 0; got = [] }, byte(v) { if (!n++) { c = v; return status() } got.push(v); if (c < 32) { if (c === 23) return (m.air.length ? 0 : 1) | (m.air.length > 2 ? 2 : 0) | (m.tx.length ? 0 : 16) | (m.tx.length > 2 ? 32 : 0); return c === 7 ? status() : (R[c] || [])[n - 2] ?? 0 } if (c === 0x61) return m.air[0]?.b[n - 2] ?? 0; if (c === 0x60) return m.air[0]?.b.length ?? 0; return 0 } };
};
/* A radio address in the built-in simulator is a number, such as 0xF0F0F0F0E1. On the wire it is five bytes, lowest first */
const wireAddress = a => /^\d+$/.test(a) ? range(5).map(i => Math.floor(+a / 256 ** i) % 256).join() : a.split('.').join();
/* An SD card of 32 MB with a FAT16 file system, made from the files in cardOf() and read back into them after every change */
const SDSTART = 128, SDFAT = 129, SDROOT = SDFAT + 128, SDDATA = SDROOT + 32, SDSIZE = 65536;
const buildCard = files => {
  const D = new Map(), at = n => D.get(n) || D.set(n, new Uint8Array(512)).get(n), w16 = (b, i, v) => { b[i] = v & 255; b[i + 1] = v >> 8 & 255 }, w32 = (b, i, v) => { w16(b, i, v & 65535); w16(b, i + 2, v >>> 16) }, put = (b, i, s) => { for (let k = 0; k < s.length; k++) b[i + k] = s.charCodeAt(k) };
  const mbr = at(0); mbr[450] = 6; w32(mbr, 454, SDSTART); w32(mbr, 458, SDSIZE - SDSTART); w16(mbr, 510, 0xAA55); const b = at(SDSTART); b[0] = 0xEB; b[1] = 0x3C; b[2] = 0x90; put(b, 3, 'WIREITUP'); w16(b, 11, 512); b[13] = 4; w16(b, 14, 1); b[16] = 2; w16(b, 17, 512); w16(b, 19, SDSIZE - SDSTART); b[21] = 0xF8; w16(b, 22, 64); w16(b, 24, 63); w16(b, 26, 255); w32(b, 28, SDSTART); b[36] = 0x80; b[38] = 0x29; w32(b, 39, 0x20261230); put(b, 43, 'WIREITUP   FAT16   '); w16(b, 510, 0xAA55);
  let next = 2; const link = (c, v) => { for (const f of [0, 64]) w16(at(SDFAT + f + (c >> 8)), (c & 255) * 2, v) }; link(0, 0xFFF8); link(1, 0xFFFF); const claim = n => { const first = next; for (let i = 0; i < n; i++) link(next + i, i === n - 1 ? 0xFFFF : next + i + 1); next += n; return first }, sector = (c, i) => SDDATA + (c - 2) * 4 + i;
  const name83 = n => { const [a, e = ''] = n.split('.'); return a.slice(0, 8).padEnd(8) + e.slice(0, 3).padEnd(3) }, entry = (b, i, n, dir, c, size) => { put(b, i, n); b[i + 11] = dir ? 16 : 32; w16(b, i + 24, 0x5D9E); w16(b, i + 26, c); w32(b, i + 28, size) };
  const tree = {}; for (const k in files) { let t = tree; const path = k.split('/').filter(Boolean); path.forEach((q, i) => { if (i === path.length - 1) t[q] = files[k]; else t = t[q] = typeof t[q] === 'object' ? t[q] : {} }) }
  const fill = (t, where) => { let i = 0; const spot = () => { const s = where(i >> 4), o = (i++ & 15) * 32; return [at(s), o] }; return { spot, all() { for (const k in t) { const v = t[k]; if (typeof v === 'string') { const n = Math.ceil(v.length / 2048), c = n ? claim(n) : 0; for (let j = 0; j < v.length; j += 512) put(at(SDDATA + (c - 2) * 4 + (j >> 9)), 0, v.slice(j, j + 512)); entry(...spot(), name83(k), 0, c, v.length) } else { const c = claim(Math.max(1, Math.ceil((Object.keys(v).length + 2) / 64))), f = fill(v, i => sector(c, i)); entry(...f.spot(), '.          ', 1, c, 0); entry(...f.spot(), '..         ', 1, 0, 0); entry(...spot(), name83(k), 1, c, 0); f.all() } } } } };
  fill(tree, i => SDROOT + i).all(); return D;
};
const readCard = D => {
  const none = new Uint8Array(512), at = n => D.get(n) || none, r16 = (b, i) => b[i] | b[i + 1] << 8, out = {}, chain = c => { const l = []; while (c > 1 && c < 0xFFF0 && l.length < 16384) { l.push(c); c = r16(at(SDFAT + (c >> 8)), (c & 255) * 2) } return l }, sectors = c => chain(c).flatMap(q => range(4).map(i => SDDATA + (q - 2) * 4 + i));
  const walk = (list, path, deep) => { for (const s of list) { const b = at(s); for (let i = 0; i < 512; i += 32) { if (!b[i]) return; if (b[i] === 0xE5 || b[i] === 46 || b[i + 11] & 8) continue; const t = String.fromCharCode(...b.slice(i, i + 11)), n = path + t.slice(0, 8).trim() + (t.slice(8).trim() ? '.' + t.slice(8).trim() : ''), c = r16(b, i + 26); if (b[i + 11] & 16) { if (deep < 5) walk(sectors(c), n + '/', deep + 1); continue } let size = r16(b, i + 28) + r16(b, i + 30) * 65536, s = ''; for (const q of sectors(c)) { if (size <= 0) break; s += String.fromCharCode(...at(q).slice(0, Math.min(512, size))); size -= 512 } out[n] = s } } };
  walk(range(32).map(i => SDROOT + i), '', 0); return out;
};
SPIS.sd = (p, x) => {
  let D = null, cmd = [], out = [], app = false, awake = false, data = null, to = 0, many = false, stream = -1, timer = 0; const m = x.mem, sec = n => D.get(n) || new Uint8Array(512), sendBlock = n => { out.push(0xFF, 0xFE, ...sec(n), 0xFF, 0xFF) };
  const save = () => { const me = ++timer; x.chip.sdAt = x.us(); x.after(20000, () => { if (me !== timer) return; const f = cardOf(p.id), now = readCard(D); for (const k in f) if (!(k in now)) delete f[k]; Object.assign(f, now) }) };
  const order = () => {
    const [c0, a, b, c, d] = cmd, n = c0 & 63, arg = (a * 16777216) + (b << 16 | c << 8 | d), idle = awake ? 0 : 1, was = app; cmd = []; app = false; out = [0xFF]; stream = -1; if (n === 0) { awake = false; many = false; D = buildCard(cardOf(p.id)); out.push(1); return } if (!D) { out.push(0xFF); return }
    if (n === 8) out.push(idle, 0, 0, c & 15, d); else if (n === 55) { app = true; out.push(idle) } else if (n === 41 && was) { awake = true; out.push(0) } else if (n === 58) out.push(idle, 0xC0, 0xFF, 0x80, 0); else if (n === 9) out.push(0, 0xFF, 0xFE, 0x40, 0x0E, 0, 0x32, 0x5B, 0x59, 0, 0, 0, 0x3F, 0x7F, 0x80, 0x0A, 0x40, 0, 1, 0xFF, 0xFF); else if (n === 10) out.push(0, 0xFF, 0xFE, 3, 0x57, 0x49, 0x57, 0x49, 0x52, 0x45, 0x55, 0x10, 0, 0, 0, 1, 1, 0xAC, 1, 0xFF, 0xFF); else if (n === 13) out.push(0, 0);
    else if (n === 17) { out.push(0); sendBlock(arg) } else if (n === 18) { out.push(0); stream = arg; sendBlock(stream++) } else if (n === 12) out.push(0, 0xFF); else if (n === 24 || n === 25) { out.push(0); to = arg; many = n === 25; data = [] } else out.push(0)
  };
  return { pick(on) { if (!on) { cmd = []; if (!data?.length && !many) data = null } }, byte(v) {
    if (data) { if (!data.length && !out.length) { if (v === 0xFE || v === 0xFC) { data.push(v); return 0xFF } if (v === 0xFD) { data = null; many = false; out = [0xFF, 0, 0, 0xFF]; return 0xFF } } else if (data.length) { data.push(v); if (data.length === 515) { D.set(to++, Uint8Array.from(data.slice(1, 513))); data = many ? [] : null; out = [5, 0, 0, 0, 0, 0xFF]; save() } return 0xFF } }
    if (cmd.length || (v & 0xC0) === 0x40 && !(data && many)) { cmd.push(v); if (cmd.length === 6) order(); return 0xFF } const r = out.length ? out.shift() : 0xFF; if (!out.length && stream >= 0) { sendBlock(stream++) } return r
  } };
};
