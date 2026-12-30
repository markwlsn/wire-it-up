/* WireItUp — runs a sketch that the real Arduino compiler made.
   AVR8js (avr8js.js, by Uri Shaked) carries out the program one machine instruction at a time, as the ATmega328P on an Uno or the
   ATmega2560 on a Mega does. Chip joins it to the pins of a Board and has the same face as Sketch in arduino.js, so the rest of the app
   needn't know which one is running. No library calls can be seen here, only real signals. How the modules answer those is in signals.js. */
'use strict';
const MHZ = 16;                                       // cycles in a microsecond
const BAUDS = [300, 1200, 2400, 4800, 9600, 14400, 19200, 28800, 31250, 38400, 57600, 74880, 115200, 250000, 500000, 1000000];
/* The two chips. ports: which Arduino pin each bit of a port is. jumps: how many interrupt vectors a program starts with */
const CORES = {
  ATmega328P: { flash: 32768, sram: 2048, jumps: 26, ports: { D: [0, 1, 2, 3, 4, 5, 6, 7], B: [8, 9, 10, 11, 12, 13], C: [14, 15, 16, 17, 18, 19] }, timers: A => [A.timer0Config, A.timer1Config, A.timer2Config], uarts: A => [A.usart0Config], adc: A => A.adcConfig, twi: A => A.twiConfig, spi: A => A.spiConfig, eeprom: A => A.eepromConfig, dog: A => A.watchdogConfig, port: (A, k) => A[`port${k}Config`] },
  ATmega2560: {
    flash: 262144, sram: 8448, jumps: 57, // 8 KB, and 256 more bytes of registers in front of it
    ports: { A: [22, 23, 24, 25, 26, 27, 28, 29], B: [53, 52, 51, 50, 10, 11, 12, 13], C: [37, 36, 35, 34, 33, 32, 31, 30], D: [21, 20, 19, 18, , , , 38], E: [0, 1, , 5, 2, 3], F: [54, 55, 56, 57, 58, 59, 60, 61], G: [41, 40, 39, , , 4], H: [17, 16, , 6, 7, 8, 9], J: [15, 14], K: [62, 63, 64, 65, 66, 67, 68, 69], L: [49, 48, 47, 46, 45, 44, 43, 42] },
    /* Interrupts are given as their number in the datasheet. Every vector is two words long */
    timers(A) {
      const P = k => A[`port${k}Config`].PORT, C = { OCFC: 8, OCIEC: 8 }, big = (n, base, irq, a, b, c, x) => ({ ...A.timer1Config, ...C, captureInterrupt: irq * 2, compAInterrupt: irq * 2 + 2, compBInterrupt: irq * 2 + 4, compCInterrupt: irq * 2 + 6, ovfInterrupt: irq * 2 + 8, TIFR: 0x35 + n, TIMSK: 0x6E + n, TCCRA: base, TCCRB: base + 1, TCCRC: base + 2, TCNT: base + 4, ICR: base + 6, OCRA: base + 8, OCRB: base + 10, OCRC: base + 12, compPortA: P(a[0]), compPinA: +a[1], compPortB: P(b[0]), compPinB: +b[1], compPortC: P(c[0]), compPinC: +c[1], externalClockPort: P(x[0]), externalClockPin: +x[1] });
      return [{ ...A.timer0Config, compAInterrupt: 42, compBInterrupt: 44, ovfInterrupt: 46, compPortA: P('B'), compPinA: 7, compPortB: P('G'), compPinB: 5, externalClockPort: P('D'), externalClockPin: 7 }, big(1, 0x80, 16, 'B5', 'B6', 'B7', 'D6'), { ...A.timer2Config, compAInterrupt: 26, compBInterrupt: 28, ovfInterrupt: 30, compPortA: P('B'), compPinA: 4, compPortB: P('H'), compPinB: 6 }, big(3, 0x90, 31, 'E3', 'E4', 'E5', 'E6'), big(4, 0xA0, 41, 'H3', 'H4', 'H5', 'H7'), big(5, 0x120, 46, 'L3', 'L4', 'L5', 'L2')];
    },
    uarts: A => [[0xC0, 25], [0xC8, 36], [0xD0, 51], [0x130, 54]].map(([a, n]) => ({ rxCompleteInterrupt: n * 2, dataRegisterEmptyInterrupt: n * 2 + 2, txCompleteInterrupt: n * 2 + 4, UCSRA: a, UCSRB: a + 1, UCSRC: a + 2, UBRRL: a + 4, UBRRH: a + 5, UDR: a + 6 })),
    adc: A => ({ ...A.adcConfig, adcInterrupt: 58, numChannels: 16, muxInputMask: 0x3F, adcReferences: [A.ADCReference.AREF, A.ADCReference.AVCC, A.ADCReference.Internal1V1, A.ADCReference.Internal2V56], muxChannels: { ...Object.fromEntries(range(16).map(i => [i < 8 ? i : 24 + i, { type: 0, channel: i }])), 0x1E: { type: 2, voltage: 1.1 }, 0x1F: { type: 2, voltage: 0 } } }),
    twi: A => ({ ...A.twiConfig, twiInterrupt: 78 }), spi: A => ({ ...A.spiConfig, spiInterrupt: 48 }), eeprom: A => ({ ...A.eepromConfig, eepromReadyInterrupt: 60 }), dog: A => ({ ...A.watchdogConfig, watchdogInterrupt: 24 }),
    port(A, k) { const irq = (i, reg = 0x69) => ({ EICR: reg, EIMSK: 0x3D, EIFR: 0x3C, index: i, iscOffset: i % 4 * 2, interrupt: 2 + i * 2 }), c = A[`port${k}Config`], change = (n, mask) => ({ PCIE: n, PCICR: 0x68, PCIFR: 0x3B, PCMSK: 0x6B + n, pinChangeInterrupt: 18 + n * 2, mask: 255, offset: 0 }); return { ...c, pinChange: k === 'B' ? change(0) : k === 'K' ? change(2) : undefined, externalInterrupts: k === 'D' ? range(4).map(i => irq(i)) : k === 'E' ? [null, null, null, null, ...range(4).map(i => irq(4 + i, 0x6A))] : [] } }
  }
};
const coreOf = m => CORES[m.chip] || CORES.ATmega328P;

/* Reads the .hex file that the Arduino compiler makes for a board with this mcu. Gives { bytes, size }, or throws an Error that says what is wrong */
function readHex(text, m = BOARDS.uno.mcu) {
  const core = coreOf(m), room = core.flash, bytes = new Uint8Array(room).fill(255), lines = String(text).trim().split(/\s+/), name = Object.values(BOARDS).find(b => b.mcu === m)?.name || 'Arduino Uno R3'; let base = 0, size = 0, ended = false; const other = `This was compiled for another kind of board. Choose ${name} in the Arduino IDE and compile it again.`;
  for (const l of lines) {
    if (!/^:([0-9a-f]{2}){5,}$/i.test(l)) throw new Error('This isn’t a compiled sketch. Look for a file that ends in .ino.hex.'); const b = l.slice(1).match(/../g).map(h => parseInt(h, 16)), [n, hi, lo, kind] = b;
    if (b.length !== n + 5 || b.reduce((a, v) => a + v, 0) & 255) throw new Error('This file is damaged. Compile the sketch again.'); if (kind === 1) { ended = true; break } if (kind === 2) base = (b[4] << 8 | b[5]) << 4; if (kind === 4) base = (b[4] << 8 | b[5]) * 65536; if (kind) continue;
    const at = base + (hi << 8 | lo); if (at + n > room) throw new Error(other); for (let i = 0; i < n; i++) bytes[at + i] = b[4 + i]; if (at < m.rom) size = Math.max(size, Math.min(m.rom, at + n));
  }
  if (!ended) throw new Error('The end of this file is missing. Compile the sketch again.');
  /* A program starts with one jump for every interrupt: a long JMP, or a short one and a gap */
  let jumps = 0; const jump = i => (bytes[i] === 0x0C && bytes[i + 1] === 0x94) || (bytes[i + 1] >> 4 === 12 && !bytes[i + 2] && !bytes[i + 3]); while (jumps < 60 && jump(jumps * 4)) jumps++; if (!size || !jumps || (core.jumps > 40 ? jumps < 57 : jumps > 42 && size > 400)) throw new Error(other); return { bytes, size };
}

class Chip {
  constructor(code, hw) {
    const A = avr8js, m = this.m = hw.m, core = this.core = coreOf(m), cpu = this.cpu = new A.CPU(new Uint16Array(code.bytes.slice().buffer), core.sram), n = m.n; this.real = true; this.hw = hw; this.out = ''; this.rx = []; this.lcds = []; this.devs = []; this.servos = new Set(); this.pend = []; this.line = 1; this.paused = false; this.baud = 9600; this.skew = 0;
    this.port = { rxPin: 0, rx: this.rx, baud: 9600 }; this.level = Array(n).fill(0); this.rose = Array(n).fill(-1e9); this.gap = Array(n).fill(0); this.pulse = []; this.held = new Map(); this.pulls = new Map(); this.ears = range(n).map(() => []); this.links = []; this.late = 0; this.text = typeof TextDecoder === 'undefined' ? null : new TextDecoder();
    /* Every port with its registers and pins, and where to find each pin */
    this.ports = Object.keys(core.ports).map(k => ({ ...core.port(A, k), pins: core.ports[k] })); this.where = []; this.ports.forEach((c, k) => c.pins.forEach((p, i) => { this.where[p] = [k, i] })); this.all = [...this.where.keys()].filter(p => this.where[p]); this.wired = new Set(this.all); this.saw = this.ports.map(() => -1e9); this.seen = -1e9;
    this.io = this.ports.map((c, k) => { const p = new A.AVRIOPort(cpu, c); p.addListener(() => this.moved(k)); cpu.readHooks[c.PIN] = () => { this.look(true, k); return cpu.data[c.PIN] }; return p });
    for (const c of core.timers(A)) new A.AVRTimer(cpu, c); const clock = new A.AVRClock(cpu, MHZ * 1e6); new A.AVRWatchdog(cpu, core.dog(A), clock);
    const mem = cells(this); new A.AVREEPROM(cpu, { readMemory: a => mem[a], writeMemory: (a, v) => { mem[a] &= v }, eraseMemory: a => { mem[a] = 255 } }, core.eeprom(A));
    /* The first serial port goes to the computer too. The others only go to pins */
    this.uarts = core.uarts(A).map((c, i) => { const u = new A.AVRUSART(cpu, c, MHZ * 1e6); u.UCSRA = c.UCSRA; if (!i) { u.port = this.port; this.serialPort(u); return u } const [, rx, tx] = m.ports[i - 1], o = u.port = { rx: [], rxPin: rx, tx, baud: 9600 }; (this.softs ||= []).push(o); u.onByteTransmit = v => hw.send(tx, String.fromCharCode(v), o.baud); u.onConfigurationChange = () => { o.baud = this.speed(u) }; return u });
    this.analog(new A.AVRADC(cpu, core.adc(A))); this.twoWire(new A.AVRTWI(cpu, core.twi(A), MHZ * 1e6)); this.fast(new A.AVRSPI(cpu, core.spi(A), MHZ * 1e6));
  }
  get us() { return this.cpu.cycles / MHZ + this.skew } set us(v) { /* time comes from the chip itself */ }
  after(us, f) { this.cpu.addClockEvent(f, Math.max(1, Math.round(us * MHZ))) }

  /* ---------- pins ---------- */
  /* The program changed something on port k: pass it on to the circuit and the modules */
  moved(k) {
    const d = this.cpu.data, { DDR, PORT, pins } = this.ports[k], ddr = d[DDR], port = d[PORT], v = this.io[k].lastValue, P = this.hw.p;
    for (let i = 0; i < pins.length; i++) { const n = pins[i]; if (n === undefined) continue; const mode = ddr >> i & 1 || (port >> i & 1) * 2, hi = mode === 1 ? v >> i & 1 : 0, p = P[n]; if (p.mode !== mode || p.hi !== hi) this.put(n, mode, hi) }
  }
  /* What was seen of the pins before is no longer true */
  stale() { this.seen = -1e9; this.saw.fill(-1e9) }
  put(n, mode, hi) {
    const hw = this.hw, was = this.level[n], ears = this.ears[n]; if (ears.quick) { const p = hw.p[n]; p.mode = mode; p.hi = hi } else hw.set(n, p => { p.mode = mode; p.hi = hi; p.per = 0 }); this.stale(); hw.used.add(n); if (mode === 1) hw.outs.add(n);
    const lv = this.level[n] = mode === 1 ? hi : ears.length || mode === 2 ? 1 : 0; if (lv === was) return; const us = this.us; // a module's wire goes HIGH when the pin lets go of it
    if (lv) { this.gap[n] = us - this.rose[n]; this.rose[n] = us } else { const w = us - this.rose[n]; if (w > 400 && w < 2700 && this.gap[n] > 4000) { let s = this.pulse[n]; if (!s) this.servos.add(s = this.pulse[n] = { pin: n, us: w }); s.us = w } }
    for (const f of ears) f(lv, us);
  }
  /* What the input pins feel: those of port k, because the program is reading them at this moment, or all that are wired */
  look(now, k) {
    const us = this.us, c = this.hw.circ, one = k !== undefined; if (us - (one ? this.saw[k] : this.seen) < (c && c.timed ? 12 : 40)) return; if (one) this.saw[k] = us; else this.seen = us; if (c) this.hw.sync();
    for (const n of one ? this.ports[k].pins : this.all) { if (n === undefined) continue; const p = this.hw.p[n]; if (p.mode !== 1 && (one || p.mode === 2 || this.wired.has(n))) this.feel(this.where[n][0], this.where[n][1], n, p, now) }
  }
  feel(k, i, n, p, now) {
    let v = this.pulls.get(n)?.size ? 0 : this.held.get(n); if (v === undefined) { const x = this.hw.volts(n), was = this.io[k].pinValue >> i & 1; v = x === null ? p.mode === 2 ? 1 : now && this.hw.circ ? (Math.random() < .5 ? 1 : 0) : was : x > 3 ? 1 : x < 1.5 ? 0 : was }
    if ((this.io[k].pinValue >> i & 1) !== v) this.io[k].setPin(i, !!v);
  }
  touch(n) { const p = this.hw.p[n]; if (p.mode !== 1) { if (this.hw.circ) this.hw.sync(); this.feel(...this.where[n], n, p, false) } }
  /* A module holds a pin at 0 or 1. null lets go of it */
  hold(n, v) { if (!this.where[n]) return; if (v === null) this.held.delete(n); else this.held.set(n, v); this.touch(n) }
  /* A module pulls a shared wire down, or lets it go up again */
  pull(n, who, on) { if (!this.where[n]) return; const s = this.pulls.get(n) || this.pulls.set(n, new Set()).get(n); if (on) s.add(who); else s.delete(who); this.touch(n) }
  /* Called when the wiring changes: finds out which modules are on which pins */
  link() {
    const hw = this.hw, now = S.parts.filter(p => SIGNALS[p.t] || DEF[p.t].spi).map(p => ({ p, at: DEF[p.t].pins.map(([n]) => hw.pinOf(p.id + ':' + n)).join() })), uart = this.uarts.map(u => u.port.rxPin), soft = (hw.peers || []).filter(c => (c.to >= 0 && !uart.includes(c.to)) || (c.from >= 0 && !this.hardTx(c.from))).map(c => ({ p: c.p, at: c.to + '-' + c.from, c }));
    const key = [...now, ...soft], same = key.length === this.links.length && key.every((q, i) => q.p === this.links[i].p && q.at === this.links[i].at); this.stale(); if (hw.circ) { const at = hw.circ.nodes[hw.id || uno()?.id] || []; this.wired = new Set(this.all.filter(n => at[n] >= 0)) } if (same) return; this.links = key; this.held.clear(); this.pulls.clear(); this.ears = range(this.m.n).map(() => []); this.polls = []; this.spis = [];
    for (const { p } of now) {
      const names = DEF[p.t].pins.map(q => q[0]), at = n => names.includes(n) ? hw.pinOf(p.id + ':' + n) : -1, make = DEF[p.t].make || (() => ({})); let good = -1e9, was = false; const ear = (n, f) => { const k = at(n); if (this.where[k]) this.ears[k].push(f) };
      const x = { chip: this, at, mem: hw.mem(p.id, make), us: () => this.us, on: () => { if (this.us - good > 1000 || this.us < good) { good = this.us; hw.sync(); was = hw.circ.powered(p) } return was }, hear: (n, f) => ear(n, (v, us) => { if (x.on()) f(v, us) }), hold: (n, v) => this.hold(at(n), v), pull: (n, on) => this.pull(at(n), p.id, on), after: (us, f) => this.after(us, f), poll: f => this.polls.push(f), quick: n => { const k = at(n); if (this.where[k]) this.ears[k].quick = 1 } };
      SIGNALS[p.t]?.(p, x); if (SPIS[p.t] && at('SCK') === this.m.spi[2] && at('MOSI') === this.m.spi[0] && at('MISO') === this.m.spi[1]) { const cs = at(DEF[p.t].spi), dev = SPIS[p.t](p, x); if (cs >= 0) { this.spis.push({ cs, dev, x }); this.ears[cs].push(v => dev.pick(!v)) } }
    }
    for (const { c } of soft) softLine(this, c);
  }
  /* Does the chip's own hardware send serial text on this pin? */
  hardTx(n) { return n === 1 || !!this.m.ports?.some(q => q[2] === n) }

  /* ---------- the chip's own hardware ---------- */
  serialPort(u) {
    this.usart = u; u.onByteTransmit = v => { const c = String.fromCharCode(v); this.out += (this.text ? this.text.decode(Uint8Array.of(v), { stream: true }) : c).replace('\r', ''); if (this.out.length > 20000) this.out = this.out.slice(-12000); this.hw.send(1, c, this.baud) };
    u.onConfigurationChange = () => { this.baud = this.port.baud = this.speed(u) };
  }
  speed(u) { const b = u.baudRate; return BAUDS.find(x => Math.abs(x - b) < x * .04) || b }
  analog(adc) {
    adc.onADCRead = q => { let v = q.type === 2 ? q.voltage : q.type === 3 ? .378 : 0; if (!q.type) { if (this.hw.circ) this.hw.sync(); this.hw.used.add(this.m.a0 + q.channel); v = this.hw.volts(this.m.a0 + q.channel) ?? 1.6 + .6 * Math.sin(this.us / 9e4) + Math.random() * .3 } const n = Math.max(0, Math.min(1023, Math.floor(v / adc.referenceVoltage * 1024 + (Math.random() - .5) * .4))); this.cpu.addClockEvent(() => adc.completeADCRead(n), adc.sampleCycles) };
  }
  twoWire(twi) {
    let dev = null, sent = null; const slot = f => this.cpu.addClockEvent(f, Math.round(9 * MHZ * 1e6 / twi.sclFrequency)), flush = () => { if (dev && sent?.length) dev.b.put(dev.p, dev.m, sent, this.us, dev.hi); sent = null };
    twi.eventHandler = {
      start: () => { flush(); slot(() => twi.completeStart()) }, stop: () => { flush(); dev = null; twi.completeStop() },
      connectToSlave: (a, write) => { this.hw.used.add(this.m.sda).add(this.m.scl); dev = onBus(this, a); if (!dev) { const b = busBoard(this, a); if (b) { const w = b.M.wire; w.tx = []; if (!write && w.asked) inBoard(b.id, () => b.M.now(w.asked)); const q = w.tx.slice(); w.tx = []; dev = { b: { put: (p, m, s) => { if (w.got && b.M.pend.length < 8) { w.rx = s.slice(); b.M.pend.push({ f: w.got, v: [s.length] }) } }, get: () => q.length ? q.shift() : 255 } } } } sent = write && dev ? [] : null; if (dev && !write) dev.b.turn?.(dev.p, dev.m, this.us); slot(() => twi.completeConnect(!!dev)) },
      writeByte: v => { sent?.push(v); slot(() => twi.completeWrite(!!dev)) }, readByte: () => { const v = dev ? dev.b.get(dev.p, dev.m, this.us) & 255 : 255; slot(() => twi.completeRead(v)) }
    };
  }
  /* SPI: whole bytes for the modules that take them, and real pulses on the pins for any other chip */
  fast(spi) {
    spi.onByte = v => { const to = (this.spis || []).filter(d => this.level[d.cs] === 0 && this.hw.p[d.cs].mode === 1 && d.x.on()); let r = 255; if (to.length) for (const d of to) r &= d.dev.byte(v); else if (this.hw.circ) r = this.pulses(v, spi); this.cpu.addClockEvent(() => spi.completeTransfer(r), spi.transferCycles) };
  }
  pulses(v, spi) {
    const lsb = spi.dataOrder === 'lsbFirst', mode = this.cpu.data[0x4C] >> 2 & 3, idle = mode >> 1, late = mode & 1, half = spi.transferCycles / MHZ / 16; let r = 0; const [out, inp, clk] = this.m.spi, [port, bit] = this.where[inp], get = k => { this.stale(); this.look(true, port); r |= (this.cpu.data[this.ports[port].PIN] >> bit & 1) << k };
    for (let i = 0; i < 8; i++) { const k = lsb ? i : 7 - i; if (!late) this.put(out, 1, v >> k & 1); this.skew = (2 * i + 1) * half; this.put(clk, 1, 1 - idle); if (late) this.put(out, 1, v >> k & 1); else get(k); this.skew = (2 * i + 2) * half; this.put(clk, 1, idle); if (late) get(k) }
    this.skew = 0; return r;
  }

  /* ---------- running ---------- */
  run(to) {
    const cpu = this.cpu, end = to * MHZ, go = avr8js.avrInstruction, d = cpu.data;
    while (cpu.cycles < end) {
      const stop = Math.min(end, cpu.cycles + 100 * MHZ); while (cpu.cycles < stop) { go(cpu); cpu.tick() }
      if (d[0x3D] || d[0x68]) this.look(false); if (this.polls) for (const f of this.polls) f(this.us);
      for (const u of this.uarts) { const q = u.port; if (this.hw.peers?.length || q.late?.length) this.hw.feed(q); if (q.rx.length && u.rxEnable && !u.rxBusy && !(d[u.UCSRA] & 128)) u.writeByte(q.rx.shift()) }
    }
  }
}
/* What a compiled sketch does with the pins, without a circuit around it */
function inspectChip(code) { const b = new Board(), M = b.M = new Chip(code, b), t = performance.now(); for (let k = 1; k <= 20 && performance.now() - t < 60; k++) M.run(k * 2e4); return { outs: b.outs, used: b.used } }
