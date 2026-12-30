/* WireItUp — libraries that talk over the two buses of a board.
   Wire reads and writes the registers a module describes in its bus entry (modules3.js). SPI.transfer() really moves the pins of the bus,
   so it works with any chip that is wired to them. */
'use strict';
/* ---------- I2C ---------- */
const onBus = (M, a) => {
  const h = M.hw, c = h.circ; if (!c) return null; h.sync();
  for (const p of S.parts) { const b = DEF[p.t].bus; if (!b) continue; const hi = k => (c.at(p.id + ':' + k) ?? 0) - (c.at(p.id + ':' + DEF[p.t].pwr[1]) ?? 0) > 1.5; if (b.a(p, hi) !== a || !c.powered(p) || h.net(h.m.sda) !== c.sig(p.id + ':SDA') || h.net(h.m.scl) !== c.sig(p.id + ':SCL')) continue; const m = h.mem(p.id, DEF[p.t].make || (() => ({}))); return b.ready && !b.ready(p, m, M.us) ? null : { p, b, m, hi } } return null;
};
/* Another board on the same two wires that called Wire.begin(address) */
const busBoard = (M, a) => { const h = M.hw; return h.circ && h.mates.find(b => b.M.wire?.addr === a && b.net(b.m.sda) === h.net(h.m.sda) && b.net(b.m.scl) === h.net(h.m.scl)) || null };
const ownBus = M => { M.hw.own(M.hw.m.sda); M.hw.own(M.hw.m.scl) };
/* Sends bytes to an address. The answer is 0 when a module said yes, and 2 when nobody did */
const busSend = (M, a, bytes) => { M.us += 90 * (bytes.length + 1) + 20; ownBus(M); if (!M.hw.circ) return 0; const d = onBus(M, a); if (!d) { const b = busBoard(M, a), w = b?.M.wire; if (w?.got && bytes.length && b.M.pend.length < 8) { w.rx = bytes.slice(); b.M.pend.push({ f: w.got, v: [bytes.length] }) } return b ? 0 : 2 } if (bytes.length) d.b.put(d.p, d.m, bytes, M.us, d.hi); return 0 };
const busRead = (M, a, n) => { M.us += 90 * (n + 1) + 20; if (!M.hw.circ) return Array(n).fill(0); const d = onBus(M, a); if (!d) { const b = busBoard(M, a), w = b?.M.wire; if (!b) return []; w.tx = []; if (w.asked) inBoard(b.id, () => b.M.now(w.asked)); const out = w.tx.slice(0, n); w.tx = []; while (out.length < n) out.push(255); return out } return d ? range(n).map(() => d.b.get(d.p, d.m, M.us) & 255) : [] };
const wireOf = M => M.wire || (M.wire = { to: 0, tx: [], rx: [] }), textBytes = s => [...s].map(c => c.charCodeAt(0) & 255);
LIB.Wire_ = {
  m: {
    begin: optional(V0((M, o, a) => { const w = wireOf(M); if (typeof a === 'number') w.addr = a & 127 }, 'any')), end: noop(),
    onReceive: { t: 'void', takes: 1, hook: (M, f) => { wireOf(M).got = f } }, onRequest: { t: 'void', takes: 0, hook: (M, f) => { wireOf(M).asked = f } }, setClock: noop('u32'), setWireTimeout: optional(noop('u32', 'any')),
    beginTransmission: V0((M, o, a) => { const w = wireOf(M); w.to = a & 127; w.tx = [] }, 'u8'), endTransmission: optional(n2('u8', M => { const w = wireOf(M), r = busSend(M, w.to, w.tx); w.tx = []; return r }, 'any')),
    requestFrom: atLeast(2, n2('u8', (M, o, a, n) => { const w = wireOf(M); w.rx = busRead(M, a & 127, Math.min(32, n)); return w.rx.length }, 'i16', 'i16', 'any')), available: n2('i16', M => wireOf(M).rx.length), read: n2('i16', M => { const w = wireOf(M); return w.rx.length ? w.rx.shift() : -1 }), peek: n2('i16', M => wireOf(M).rx[0] ?? -1),
    write: { t: 'u8', any: 1, f: (M, o, x, n) => { const w = wireOf(M), b = typeof x === 'number' ? [x & 255] : typeof x === 'string' ? textBytes(x) : arr(x).slice(0, n ?? 32).map(v => v & 255), k = b.slice(0, 32 - w.tx.length); w.tx.push(...k); return k.length } }, print: { print: (M, o, s) => { wireOf(M).tx.push(...textBytes(s)) } }
  }
};
Object.assign(LIBS, { 'BH1750.h': 'BH1750', 'VL53L0X.h': 'VL53L0X', 'Adafruit_VL53L0X.h': 'Adafruit_VL53L0X', 'Adafruit_MCP4725.h': 'Adafruit_MCP4725', 'Adafruit_MCP3008.h': 'Adafruit_MCP3008', 'RF24.h': 'RF24', 'nRF24L01.h': 0, 'EEPROM.h': 'EEPROM_' });
Object.assign(CONST, { RF24_PA_MIN: 0, RF24_PA_LOW: 1, RF24_PA_HIGH: 2, RF24_PA_MAX: 3, RF24_1MBPS: 0, RF24_2MBPS: 1, RF24_250KBPS: 2, SPI_MODE0: 0, SPI_MODE1: 4, SPI_MODE2: 8, SPI_MODE3: 12, SPI_CLOCK_DIV2: 4, SPI_CLOCK_DIV4: 0, SPI_CLOCK_DIV8: 5, SPI_CLOCK_DIV16: 1, SS: 10, MOSI: 11, MISO: 12, SCK: 13, 'BH1750::CONTINUOUS_HIGH_RES_MODE': 16, 'BH1750::ONE_TIME_HIGH_RES_MODE': 32 });
GLOBALS.EEPROM = 'EEPROM.h';
const theOne = (M, t) => S.parts.find(p => p.t === t && M.hw.wired(t, M.hw.bus) === p), awake = t => M => { ownBus(M); return M.hw.i2c(t) ? 1 : 0 };
LIB.BH1750 = { need: 0, args: few(1), make: () => ({}), m: { begin: optional(n2('bool', awake('bh1750'), 'any', 'any', 'any')), configure: n2('bool', () => 1, 'any'), measurementReady: optional(n2('bool', () => 1, 'any')), readLightLevel: optional(n2('f', M => { M.us += 500; const p = theOne(M, 'bh1750'); return p ? Math.round(p.c.lux * 1.2) / 1.2 : -1 }, 'any')) } };
const farMM = (M, us) => { M.us += us; const p = theOne(M, 'vl53'); return p ? p.c.mm >= 2000 ? 8190 : Math.round(p.c.mm + jitter(4)) : 65535 };
LIB.VL53L0X = { need: 0, make: () => ({}), m: { init: optional(n2('bool', awake('vl53'), 'any')), setTimeout: noop('u16'), setMeasurementTimingBudget: n2('bool', () => 1, 'u32'), startContinuous: optional(noop('u32')), stopContinuous: noop(), timeoutOccurred: n2('bool', M => theOne(M, 'vl53') || !M.hw.circ ? 0 : 1), readRangeSingleMillimeters: n2('u16', M => farMM(M, 33000)), readRangeContinuousMillimeters: n2('u16', M => farMM(M, 33000)) } };
LIBSTRUCTS.VL53L0X_RangingMeasurementData_t = { lib: 'Adafruit_VL53L0X', f: [fld('RangeMilliMeter', 'u16'), fld('RangeStatus', 'u8')] };
LIB.Adafruit_VL53L0X = { need: 0, make: () => ({}), m: { begin: optional(n2('bool', awake('vl53'), 'any', 'any')), readRange: n2('u16', M => farMM(M, 33000)), rangingTest: atLeast(1, V0((M, o, p) => { const v = farMM(M, 33000), e = deref(p); e.RangeMilliMeter = v; e.RangeStatus = v > 8000 ? 4 : 0 }, 'any', 'any')) } };
LIB.Adafruit_MCP4725 = { need: 0, make: () => ({ a: 0x60 }), m: { begin: optional(n2('bool', (M, o, a = 0x62) => { o.a = a; return busSend(M, a, []) ? 0 : 1 }, 'u8', 'any')), setVoltage: atLeast(2, n2('bool', (M, o, v, keep) => { M.hw.sync(); return busSend(M, o.a, [v >> 8 & 15, v & 255]) ? 0 : 1 }, 'u16', 'any', 'any')) } };

/* ---------- SPI ---------- */
/* The SPI hardware of a board is much faster than digitalWrite(), so each change takes half a microsecond */
const quick = (M, n, v) => { M.us -= 3.5; M.hw.write(n, v) }, glance = (M, n) => { if (!M.hw.circ) return 0; M.us -= 3.5; return M.hw.read(n) };
const spiByte = (M, v, lsb) => { const [out, inp, clk] = M.hw.m.spi; let r = 0; for (let i = 0; i < 8; i++) { const k = lsb ? i : 7 - i; quick(M, out, v >> k & 1); quick(M, clk, 1); r |= glance(M, inp) << k; quick(M, clk, 0) } return r };
Object.assign(LIB.SPI_.m, {
  begin: V0(M => { const [a, , b, c] = M.hw.m.spi; for (const p of [c, a, b]) if (M.hw.m.io[p]) M.hw.pinMode(p, 1) }), setBitOrder: V0((M, o, b) => { M.lsb = !b }, 'u8'), setDataMode: noop('u8'), transfer16: n2('u16', (M, o, v) => spiByte(M, v >> 8, M.lsb) << 8 | spiByte(M, v & 255, M.lsb), 'u16'),
  transfer: { t: 'u8', any: 1, f: (M, o, x, n) => { if (typeof x === 'number') return spiByte(M, x & 255, M.lsb); const a = x.o || x, k = x.k || 0; for (let i = 0; i < n; i++) a[k + i] = spiByte(M, a[k + i] & 255, M.lsb); return 0 } }
});
CONST.SPISettings = 0;
LIB.Adafruit_MCP3008 = {
  need: 0, make: M => { const [mosi, miso, sck, cs] = M.hw.m.spi; return { sck, mosi, miso, cs } }, m: {
    begin: optional(n2('bool', (M, o, a, b, c, d) => { if (d !== undefined) Object.assign(o, { sck: a, mosi: b, miso: c, cs: d }); else if (a !== undefined) o.cs = a; for (const p of [o.sck, o.mosi, o.cs]) M.hw.pinMode(p, 1); M.hw.pinMode(o.miso, 0); M.hw.write(o.cs, 1); return 1 }, 'u8', 'u8', 'u8', 'u8')),
    readADC: n2('i16', (M, o, ch) => { const h = M.hw; h.write(o.cs, 0); let r = 0; const v = 0x18 | ch & 7; for (let i = 0; i < 17; i++) { quick(M, o.mosi, i < 5 ? v >> 4 - i & 1 : 0); quick(M, o.sck, 1); if (i > 6) r = r << 1 | glance(M, o.miso); quick(M, o.sck, 0) } h.write(o.cs, 1); return r }, 'u8')
  }
};

/* ---------- The radio. Its partner is the panel on the module ---------- */
const radioOf = (M, o) => M.hw.circ ? M.hw.wired('nrf', { CE: o.ce, CSN: o.csn, ...M.hw.fastBus }) : null, inbox = (M, o) => { const p = radioOf(M, o); return p && o.on ? M.hw.mem(p.id, chatty) : null };
const packet = x => { const v = deref(x); if (typeof v === 'number') return String(+v.toFixed(3)); if (typeof v === 'string') return v; if (Array.isArray(v)) return v.every(c => c === 0 || (c > 8 && c < 127)) ? arrStr(v) : v.join(' '); return Object.values(v || {}).map(q => packet(q)).join(' ') };
/* Radios on other boards hear a message when they listen to the same address on the same channel */
const pipeKey = a => typeof a === 'number' ? String(a) : (typeof a === 'string' ? textBytes(a) : arr(a)).slice(0, 5).join('.');
const onAir = (M, o, x) => { let n = 0; for (const b of M.hw.mates) for (const r of b.M.radios || []) if (r.on && r.hear && r.ch === o.ch && r.from.has(o.to)) inBoard(b.id, () => { const m = inbox(b.M, r); if (!m) return; n++; if (m.q.length < 3) m.q.push({ v: structuredClone(deref(x)) }); m.log.push({ s: packet(x).slice(0, 15), me: 1 }); if (m.log.length > 40) m.log.splice(0, 20) }); return n };
/* Copy what arrived into the variable, value by value */
const pour = (x, got, n) => { const v = deref(x), list = q => Array.isArray(q) ? q : q && typeof q === 'object' ? Object.values(q) : [q], from = list(got).flat(); if (Array.isArray(v)) for (let i = 0; i < v.length && i < n; i++) v[i] = +from[i] || 0; else if (v && typeof v === 'object') Object.keys(v).forEach((k, i) => { const q = list(got)[i]; v[k] = typeof v[k] === 'object' ? structuredClone(q ?? v[k]) : q ?? 0 }); else put(x, from[0] ?? 0) };
LIB.RF24 = {
  need: 2, say: n => `Tell ${n} its CE and CSN pins: RF24 ${n}(9, 10);`, args: ['u8', 'u8', 'any'], make: (M, ce, csn) => { M.hw.own(ce); M.hw.own(csn); const o = { ce, csn, on: false, hear: false, to: '', from: new Set(), ch: 76 }; (M.radios = M.radios || []).push(o); return o }, m: {
    begin: optional(n2('bool', (M, o) => { o.on = !M.hw.circ || !!radioOf(M, o); return o.on ? 1 : 0 }, 'any')), isChipConnected: n2('bool', (M, o) => !M.hw.circ || radioOf(M, o) ? 1 : 0), openWritingPipe: V0((M, o, a) => { o.to = pipeKey(a) }, 'any'), openReadingPipe: V0((M, o, n, a) => { o.from.add(pipeKey(a)) }, 'any', 'any'), setChannel: V0((M, o, c) => { o.ch = c }, 'u8'), startListening: V0((M, o) => { o.hear = true }), stopListening: optional(V0((M, o) => { o.hear = false }, 'any')),
    ...Object.fromEntries(['setPALevel', 'setDataRate', 'setPayloadSize', 'setAutoAck', 'setRetries', 'enableDynamicPayloads', 'enableAckPayload', 'setAddressWidth', 'setCRCLength'].map(n => [n, optional(noop('any', 'any'))])), powerUp: noop(), powerDown: noop(), printDetails: noop(), getPayloadSize: n2('u8', () => 32), getDynamicPayloadSize: n2('u8', () => 32),
    write: atLeast(2, n2('bool', (M, o, x) => { M.us += 1500; if (o.hear) throw new SketchError(M.line, 'The radio is listening. Call stopListening() before write().'); const m = inbox(M, o); if (!m) return 0; M.radioAt = M.us; m.log.push({ s: packet(x).slice(0, 15) }); if (m.log.length > 40) m.log.splice(0, 20); return onAir(M, o, x) || kind('nrf').length < 2 ? 1 : 0 }, 'any', 'u8', 'any')),
    available: optional(n2('bool', (M, o) => { const m = inbox(M, o); return m && o.hear && m.q.length ? 1 : 0 }, 'any')), read: V0((M, o, x, n) => { M.us += 100; const m = inbox(M, o), s = m && m.q.shift(); if (s === undefined || s === null || !x) return; if (s.v !== undefined) return pour(x, s.v, n); const v = deref(x), fill = a => { for (let i = 0; i < Math.min(a.length, n); i++) a[i] = i < s.length ? s.charCodeAt(i) & 255 : 0 }; if (Array.isArray(v)) fill(v); else if (typeof v === 'number') put(x, parseFloat(s) || 0); else if (v && typeof v === 'object') { const l = s.trim().split(/[\s,]+/); Object.keys(v).forEach((k, i) => { if (typeof v[k] === 'number') v[k] = parseFloat(l[i]) || 0; else if (Array.isArray(v[k])) for (let j = 0; j < v[k].length; j++) v[k][j] = (l[i] || '').charCodeAt(j) || 0 }) } }, 'any', 'u8')
  }
};

/* ---------- A board's own memory: bytes that stay when the power goes off, until the page closes ---------- */
const UNOMEM = new Map(), cells = M => { const id = uno()?.id || '-', n = M.hw.m.eeprom, a = UNOMEM.get(id); return a?.length === n ? a : UNOMEM.set(id, Array(n).fill(255)).get(id) }, cellOK = (M, i) => { const n = M.hw.m.eeprom; if (!(i >= 0 && i < n)) throw new SketchError(M.line, `The EEPROM of the ${M.hw.name} has ${n} places, 0 to ${n - 1}.`); return i };
LIB.EEPROM_ = { m: { begin: optional(noop('u16')), commit: n2('bool', () => 1), end: noop(), length: n2('u16', M => M.hw.m.eeprom), read: n2('u8', (M, o, i) => cells(M)[cellOK(M, i)], 'i16'), write: V0((M, o, i, v) => { M.us += 3300; if (M.hw.circ) cells(M)[cellOK(M, i)] = v }, 'i16', 'u8'), update: V0((M, o, i, v) => { const c = cells(M); cellOK(M, i); if (c[i] !== v && M.hw.circ) { M.us += 3300; c[i] = v } }, 'i16', 'u8') } };
/* put() and get() keep whole values. They are stored beside the bytes, at the address given */
const unoVals = new Map(); LIB.EEPROM_.m.put = V0((M, o, i, x) => { M.us += 6600; cellOK(M, i); if (M.hw.circ) unoVals.set((uno()?.id || '-') + i, structuredClone(deref(x))) }, 'i16', 'any'); LIB.EEPROM_.m.get = V0((M, o, i, x) => { const v = unoVals.get((uno()?.id || '-') + cellOK(M, i)); if (v !== undefined) put(x, structuredClone(v)) }, 'i16', 'any'); LIB.EEPROM_.m.put.ref = LIB.EEPROM_.m.get.ref = 1;
