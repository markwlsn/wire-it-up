/* WireItUp — runs a sketch that the real Arduino compiler made.
   AVR8js (avr8js.js, by Uri Shaked) carries out the program one machine instruction at a time, as the ATmega328P on an Uno does.
   Chip joins it to the pins of a Board and has the same face as Sketch in arduino.js, so the rest of the app needn't know which one is running.
   No library calls can be seen here, only real signals. How the modules answer those is in signals.js. */
'use strict';
const MHZ = 16, ROOM = 32256, SRAM = 2048;            // cycles in a microsecond, bytes for a sketch (the bootloader takes the rest of 32 KB), bytes of memory
const PORTS = [[0x29, 0, 8], [0x23, 8, 6], [0x26, 14, 6]]; // PIND, PINB and PINC, each with its first Uno pin and how many of its bits are pins. DDR and PORT come right after PIN
const BAUDS = [300, 1200, 2400, 4800, 9600, 14400, 19200, 28800, 31250, 38400, 57600, 74880, 115200, 250000, 500000, 1000000];

/* Reads the .hex file that the Arduino compiler makes. Gives { bytes, size }, or throws an Error that says what is wrong */
function readHex(text) {
  const bytes = new Uint8Array(32768).fill(255), lines = String(text).trim().split(/\s+/); let base = 0, size = 0, ended = false; const other = 'This was compiled for another kind of board. Choose Arduino Uno in the Arduino IDE and compile it again.';
  for (const l of lines) {
    if (!/^:([0-9a-f]{2}){5,}$/i.test(l)) throw new Error('This isn’t a compiled sketch. Look for a file that ends in .ino.hex.'); const b = l.slice(1).match(/../g).map(h => parseInt(h, 16)), [n, hi, lo, kind] = b;
    if (b.length !== n + 5 || b.reduce((a, v) => a + v, 0) & 255) throw new Error('This file is damaged. Compile the sketch again.'); if (kind === 1) { ended = true; break } if (kind === 2) base = (b[4] << 8 | b[5]) << 4; if (kind === 4) base = (b[4] << 8 | b[5]) * 65536; if (kind) continue;
    const at = base + (hi << 8 | lo); if (at + n > 32768) throw new Error(other); for (let i = 0; i < n; i++) bytes[at + i] = b[4 + i]; if (at < ROOM) size = Math.max(size, Math.min(ROOM, at + n));
  }
  if (!ended) throw new Error('The end of this file is missing. Compile the sketch again.'); if (!size || bytes[1] !== 0x94 || bytes[0] !== 0x0C) throw new Error(other); return { bytes, size };
}

class Chip {
  constructor(code, hw) {
    const A = avr8js, cpu = this.cpu = new A.CPU(new Uint16Array(code.bytes.slice().buffer), SRAM); this.real = true; this.hw = hw; this.out = ''; this.rx = []; this.lcds = []; this.devs = []; this.servos = new Set(); this.pend = []; this.line = 1; this.paused = false; this.baud = 9600; this.skew = 0;
    this.port = { rxPin: 0, rx: this.rx, baud: 9600 }; this.level = Array(20).fill(0); this.rose = Array(20).fill(-1e9); this.gap = Array(20).fill(0); this.pulse = []; this.held = new Map(); this.pulls = new Map(); this.ears = range(20).map(() => []); this.links = []; this.late = 0; this.seen = -1e9; this.text = typeof TextDecoder === 'undefined' ? null : new TextDecoder();
    this.io = [A.portDConfig, A.portBConfig, A.portCConfig].map((c, k) => { const p = new A.AVRIOPort(cpu, c); p.addListener(() => this.moved(k)); cpu.readHooks[c.PIN] = () => { this.look(true); return cpu.data[c.PIN] }; return p });
    for (const c of [A.timer0Config, A.timer1Config, A.timer2Config]) new A.AVRTimer(cpu, c); const clock = new A.AVRClock(cpu, MHZ * 1e6); new A.AVRWatchdog(cpu, A.watchdogConfig, clock);
    const mem = cells(this); new A.AVREEPROM(cpu, { readMemory: a => mem[a], writeMemory: (a, v) => { mem[a] &= v }, eraseMemory: a => { mem[a] = 255 } });
    this.serialPort(new A.AVRUSART(cpu, A.usart0Config, MHZ * 1e6)); this.analog(new A.AVRADC(cpu, A.adcConfig)); this.twoWire(new A.AVRTWI(cpu, A.twiConfig, MHZ * 1e6)); this.fast(new A.AVRSPI(cpu, A.spiConfig, MHZ * 1e6));
  }
  get us() { return this.cpu.cycles / MHZ + this.skew } set us(v) { /* time comes from the chip itself */ }
  after(us, f) { this.cpu.addClockEvent(f, Math.max(1, Math.round(us * MHZ))) }

  /* ---------- pins ---------- */
  /* The program changed something on port k: pass it on to the circuit and the modules */
  moved(k) {
    const d = this.cpu.data, [pin, first, n] = PORTS[k], ddr = d[pin + 1], port = d[pin + 2], v = this.io[k].lastValue, P = this.hw.p;
    for (let i = 0; i < n; i++) { const mode = ddr >> i & 1 || (port >> i & 1) * 2, hi = mode === 1 ? v >> i & 1 : 0, p = P[first + i]; if (p.mode !== mode || p.hi !== hi) this.put(first + i, mode, hi) }
  }
  put(n, mode, hi) {
    const hw = this.hw, was = this.level[n], ears = this.ears[n]; if (ears.quick) { const p = hw.p[n]; p.mode = mode; p.hi = hi } else hw.set(n, p => { p.mode = mode; p.hi = hi; p.per = 0 }); this.seen = -1e9; hw.used.add(n); if (mode === 1) hw.outs.add(n);
    const lv = this.level[n] = mode === 1 ? hi : ears.length || mode === 2 ? 1 : 0; if (lv === was) return; const us = this.us; // a module's wire goes HIGH when the pin lets go of it
    if (lv) { this.gap[n] = us - this.rose[n]; this.rose[n] = us } else { const w = us - this.rose[n]; if (w > 400 && w < 2700 && this.gap[n] > 4000) { let s = this.pulse[n]; if (!s) this.servos.add(s = this.pulse[n] = { pin: n, us: w }); s.us = w } }
    for (const f of ears) f(lv, us);
  }
  /* What the input pins feel. now: the program is reading them at this moment */
  look(now) {
    const us = this.us, c = this.hw.circ; if (us - this.seen < (c && c.timed ? 12 : 40)) return; this.seen = us; if (c) this.hw.sync();
    for (let k = 0; k < 3; k++) for (let i = 0; i < PORTS[k][2]; i++) { const n = PORTS[k][1] + i, p = this.hw.p[n]; if (p.mode !== 1) this.feel(k, i, n, p, now) }
  }
  feel(k, i, n, p, now) {
    let v = this.pulls.get(n)?.size ? 0 : this.held.get(n); if (v === undefined) { const x = this.hw.volts(n), was = this.io[k].pinValue >> i & 1; v = x === null ? p.mode === 2 ? 1 : now && this.hw.circ ? (Math.random() < .5 ? 1 : 0) : was : x > 3 ? 1 : x < 1.5 ? 0 : was }
    if ((this.io[k].pinValue >> i & 1) !== v) this.io[k].setPin(i, !!v);
  }
  touch(n) { const k = n < 8 ? 0 : n < 14 ? 1 : 2, p = this.hw.p[n]; if (p.mode !== 1) { if (this.hw.circ) this.hw.sync(); this.feel(k, n - PORTS[k][1], n, p, false) } }
  /* A module holds a pin at 0 or 1. null lets go of it */
  hold(n, v) { if (n < 0 || n > 19) return; if (v === null) this.held.delete(n); else this.held.set(n, v); this.touch(n) }
  /* A module pulls a shared wire down, or lets it go up again */
  pull(n, who, on) { if (n < 0 || n > 19) return; const s = this.pulls.get(n) || this.pulls.set(n, new Set()).get(n); if (on) s.add(who); else s.delete(who); this.touch(n) }
  /* Called when the wiring changes: finds out which modules are on which pins */
  link() {
    const hw = this.hw, now = S.parts.filter(p => SIGNALS[p.t] || DEF[p.t].spi).map(p => ({ p, at: DEF[p.t].pins.map(([n]) => hw.pinOf(p.id + ':' + n)).join() })), soft = (hw.peers || []).filter(c => c.to > 0 || (c.from >= 0 && c.from !== 1)).map(c => ({ p: c.p, at: c.to + '-' + c.from, c }));
    const key = [...now, ...soft], same = key.length === this.links.length && key.every((q, i) => q.p === this.links[i].p && q.at === this.links[i].at); this.seen = -1e9; if (same) return; this.links = key; this.held.clear(); this.pulls.clear(); this.ears = range(20).map(() => []); this.polls = []; this.spis = [];
    for (const { p } of now) {
      const names = DEF[p.t].pins.map(q => q[0]), at = n => names.includes(n) ? hw.pinOf(p.id + ':' + n) : -1, make = DEF[p.t].make || (() => ({})); let good = -1e9, was = false; const ear = (n, f) => { const k = at(n); if (k >= 0 && k < 20) this.ears[k].push(f) };
      const x = { chip: this, at, mem: hw.mem(p.id, make), us: () => this.us, on: () => { if (this.us - good > 1000 || this.us < good) { good = this.us; hw.sync(); was = hw.circ.powered(p) } return was }, hear: (n, f) => ear(n, (v, us) => { if (x.on()) f(v, us) }), hold: (n, v) => this.hold(at(n), v), pull: (n, on) => this.pull(at(n), p.id, on), after: (us, f) => this.after(us, f), poll: f => this.polls.push(f), quick: n => { const k = at(n); if (k >= 0 && k < 20) this.ears[k].quick = 1 } };
      SIGNALS[p.t]?.(p, x); if (SPIS[p.t] && at('SCK') === 13 && at('MOSI') === 11 && at('MISO') === 12) { const cs = at(DEF[p.t].spi), dev = SPIS[p.t](p, x); if (cs >= 0) { this.spis.push({ cs, dev, x }); this.ears[cs].push(v => dev.pick(!v)) } }
    }
    for (const { c } of soft) softLine(this, c);
  }

  /* ---------- the chip's own hardware ---------- */
  serialPort(u) {
    this.usart = u; u.onByteTransmit = v => { const c = String.fromCharCode(v); this.out += (this.text ? this.text.decode(Uint8Array.of(v), { stream: true }) : c).replace('\r', ''); if (this.out.length > 20000) this.out = this.out.slice(-12000); this.hw.send(1, c, this.baud) };
    u.onConfigurationChange = () => { const b = u.baudRate; this.baud = this.port.baud = BAUDS.find(x => Math.abs(x - b) < x * .04) || b };
  }
  analog(adc) {
    adc.onADCRead = q => { let v = q.type === 2 ? q.voltage : q.type === 3 ? .378 : 0; if (!q.type) { if (this.hw.circ) this.hw.sync(); this.hw.used.add(14 + q.channel); v = this.hw.volts(14 + q.channel) ?? 1.6 + .6 * Math.sin(this.us / 9e4) + Math.random() * .3 } const n = Math.max(0, Math.min(1023, Math.floor(v / adc.referenceVoltage * 1024 + (Math.random() - .5) * .4))); this.cpu.addClockEvent(() => adc.completeADCRead(n), adc.sampleCycles) };
  }
  twoWire(twi) {
    let dev = null, sent = null; const slot = f => this.cpu.addClockEvent(f, Math.round(9 * MHZ * 1e6 / twi.sclFrequency)), flush = () => { if (dev && sent?.length) dev.b.put(dev.p, dev.m, sent, this.us, dev.hi); sent = null };
    twi.eventHandler = {
      start: () => { flush(); slot(() => twi.completeStart()) }, stop: () => { flush(); dev = null; twi.completeStop() },
      connectToSlave: (a, write) => { this.hw.used.add(18).add(19); dev = onBus(this, a); if (!dev) { const b = busBoard(this, a); if (b) { const w = b.M.wire; w.tx = []; if (!write && w.asked) inBoard(b.id, () => b.M.now(w.asked)); const q = w.tx.slice(); w.tx = []; dev = { b: { put: (p, m, s) => { if (w.got && b.M.pend.length < 8) { w.rx = s.slice(); b.M.pend.push({ f: w.got, v: [s.length] }) } }, get: () => q.length ? q.shift() : 255 } } } } sent = write && dev ? [] : null; if (dev && !write) dev.b.turn?.(dev.p, dev.m, this.us); slot(() => twi.completeConnect(!!dev)) },
      writeByte: v => { sent?.push(v); slot(() => twi.completeWrite(!!dev)) }, readByte: () => { const v = dev ? dev.b.get(dev.p, dev.m, this.us) & 255 : 255; slot(() => twi.completeRead(v)) }
    };
  }
  /* SPI: whole bytes for the modules that take them, and real pulses on D11 and D13 for any other chip */
  fast(spi) {
    spi.onByte = v => { const to = (this.spis || []).filter(d => this.level[d.cs] === 0 && this.hw.p[d.cs].mode === 1 && d.x.on()); let r = 255; if (to.length) for (const d of to) r &= d.dev.byte(v); else if (this.hw.circ) r = this.pulses(v, spi); this.cpu.addClockEvent(() => spi.completeTransfer(r), spi.transferCycles) };
  }
  pulses(v, spi) {
    const lsb = spi.dataOrder === 'lsbFirst', mode = this.cpu.data[0x4C] >> 2 & 3, idle = mode >> 1, late = mode & 1, half = spi.transferCycles / MHZ / 16; let r = 0; const get = k => { this.seen = -1e9; this.look(true); r |= (this.cpu.data[0x23] >> 4 & 1) << k };
    for (let i = 0; i < 8; i++) { const k = lsb ? i : 7 - i; if (!late) this.put(11, 1, v >> k & 1); this.skew = (2 * i + 1) * half; this.put(13, 1, 1 - idle); if (late) this.put(11, 1, v >> k & 1); else get(k); this.skew = (2 * i + 2) * half; this.put(13, 1, idle); if (late) get(k) }
    this.skew = 0; return r;
  }

  /* ---------- running ---------- */
  run(to) {
    const cpu = this.cpu, end = to * MHZ, go = avr8js.avrInstruction, d = cpu.data;
    while (cpu.cycles < end) {
      const stop = Math.min(end, cpu.cycles + 100 * MHZ); while (cpu.cycles < stop) { go(cpu); cpu.tick() }
      if (d[0x3D] || d[0x68]) this.look(false); if (this.polls) for (const f of this.polls) f(this.us);
      if (this.hw.peers?.length || this.port.late?.length) this.hw.feed(this.port); if (this.rx.length && this.usart.rxEnable && !this.usart.rxBusy && !(d[0xC0] & 128)) this.usart.writeByte(this.rx.shift());
    }
  }
}
/* What a compiled sketch does with the pins, without a circuit around it */
function inspectChip(code) { const b = new Board(), M = b.M = new Chip(code, b), t = performance.now(); for (let k = 1; k <= 20 && performance.now() - t < 60; k++) M.run(k * 2e4); return { outs: b.outs, used: b.used } }
