/* WireItUp — experiments by subject. Each one opens wired and running, and compares what the student measures with what theory predicts.
   To add one, write it here and run: node tools/layout.js your-id
     s        subject, from SUBJECTS                     parts   { id: [type, value, controls] }
     nets     pins that are joined, one string per net   pr      probes: [+, −, second +]
     td, ac   time per square (0 = automatic), AC coupling, xy for X-Y mode
     show     'scope', 'sweep' and 'curve', in order     curve   what the I-V tool sweeps: { src, id, lo, hi, step }
     do       things to try. {r1|the text} selects a part
     reads    [name, measured(m), theory(v, c), unit, how close it should be in %]. m is explained at labMeter, v(id) is a part's value, c(id) its controls
     why      the idea behind it                         eq      the formula to remember
     truth    a truth table: in lists [name, switch number], out lists [name, light number, theory(...inputs)]. The switches are part s, the lights l
     names    what the lights show, for the logic analyzer (show: 'logic')
     boards   2 for a second breadboard      code   a sketch, for circuits with an Uno
     split    draw the two scope lines apart
     trig     how the scope lines up: 2 on the second probe, { fall or rise: ms } on the first edge after a quiet time
     win      milliseconds of signal used for the spectrum and the readings about it      spec   the frequencies it shows, [from, to] */
'use strict';
const SUBJECTS = [['Circuits', 'Circuits', 'Resistors, capacitors and coils'], ['Electronics', 'Electronics', 'Diodes, transistors and op-amps'], ['Logic', 'Logic design', 'Gates, decoders, flip-flops and counters'], ['Computer', 'Computer organization', 'Adders, an ALU, memory and a small computer'], ['Micro', 'Microcontrollers', 'Pins, analog values, interrupts, SPI and I2C with an Uno'], ['Comms', 'Communications', 'AM, FM, sampling, pulses and digital signals']];
const par = (...r) => 1 / r.reduce((a, x) => a + 1 / x, 0), LN = Math.log, SQ = Math.sqrt, PI2 = 2 * Math.PI;
const LABS = [
  /* ---------- Circuits ---------- */
  {
    id: 'ohm', s: 'Circuits', title: 'Ohm’s law', about: 'Voltage, current and resistance.', parts: { v: ['lab', null, { v: 5 }], r1: ['res', 1000] }, nets: ['v:+ r1:1', 'r1:2 v:COM'], pr: ['r1:1', 'r1:2'], show: ['curve'], curve: { src: 'v', id: 'r1', lo: 0, hi: 10 },
    do: ['Click the {v|power supply} and change its voltage. The current follows it.', 'Change {r1|R1} to 2.2 kΩ. The line gets less steep.', 'Double the voltage and look at the power. It goes up four times.'],
    reads: [['Voltage across R1', m => m.V('r1:1', 'r1:2'), (v, c) => c('v').v, 'V', 1], ['Current', m => m.mA('r1'), (v, c) => c('v').v / v('r1') * 1e3, 'mA', 1], ['Power', m => m.V('r1:1', 'r1:2') * m.mA('r1'), (v, c) => c('v').v ** 2 / v('r1') * 1e3, 'mW', 2]],
    why: 'A resistor’s current rises in step with its voltage, so its curve is a straight line through zero. The slope is 1 ÷ R.', eq: 'V = I × R,  P = V × I'
  },
  {
    id: 'divider', s: 'Circuits', title: 'Voltage divider and loading', about: 'Why a divider sags when you connect something.', parts: { v: ['lab', null, { v: 10 }], r1: ['res', 1000], r2: ['res', 2200], s: ['sw', null, { on: 0 }], rl: ['res', 1000] }, nets: ['v:+ r1:1', 'r1:2 r2:1 s:C', 's:2 rl:1', 'r2:2 rl:2 v:COM'], pr: ['r2:1', 'r2:2'],
    do: ['Read the output with nothing connected.', 'Flip the {s|switch} to connect the {rl|load}. The output drops.', 'Change the load to 100 kΩ. Now it barely matters.'],
    reads: [['Output voltage', m => m.V('r2:1', 'r2:2'), (v, c) => { const b = c('s').on ? par(v('r2'), v('rl')) : v('r2'); return c('v').v * b / (v('r1') + b) }, 'V', 1], ['Current from the supply', m => m.mA('r1'), (v, c) => c('v').v / (v('r1') + (c('s').on ? par(v('r2'), v('rl')) : v('r2'))) * 1e3, 'mA', 1]],
    why: 'Two resistors share the voltage in proportion to their size. A load sits in parallel with R2, which makes the lower half smaller, so its share shrinks. A load at least ten times bigger than R2 changes little.', eq: 'Vout = V × R2 ÷ (R1 + R2)'
  },
  {
    id: 'kirchhoff', s: 'Circuits', title: 'Kirchhoff’s laws', about: 'Currents split and join. Voltages add up.', parts: { v: ['lab', null, { v: 12 }], r1: ['res', 1000], r2: ['res', 2200], r3: ['res', 3300] }, nets: ['v:+ r1:1', 'r1:2 r2:1 r3:1', 'r2:2 r3:2 v:COM'], pr: ['r2:1', 'r2:2'],
    do: ['Add up the currents through {r2|R2} and {r3|R3}. They give the current through {r1|R1}.', 'Add the voltage across R1 to the one across R2. They give the supply voltage.', 'Make R3 much smaller. Most of the current now takes that path.'],
    reads: [['Current through R1', m => m.mA('r1'), (v, c) => c('v').v / (v('r1') + par(v('r2'), v('r3'))) * 1e3, 'mA', 1], ['Current through R2', m => m.mA('r2'), (v, c) => c('v').v * par(v('r2'), v('r3')) / (v('r1') + par(v('r2'), v('r3'))) / v('r2') * 1e3, 'mA', 1], ['Current through R3', m => m.mA('r3'), (v, c) => c('v').v * par(v('r2'), v('r3')) / (v('r1') + par(v('r2'), v('r3'))) / v('r3') * 1e3, 'mA', 1], ['R1 + R2 voltages', m => m.V('r1:1', 'r1:2') + m.V('r2:1', 'r2:2'), (v, c) => c('v').v, 'V', 1]],
    why: 'Current can’t pile up at a junction, so what flows in flows out. And going once around any loop, the voltages gained and lost cancel.', eq: 'I1 = I2 + I3,  V = V1 + V2'
  },
  {
    id: 'maxpower', s: 'Circuits', title: 'Maximum power transfer', about: 'Which load gets the most power?', parts: { v: ['lab', null, { v: 10 }], rs: ['res', 1000], p: ['pot', 10000, { pos: 10 }] }, nets: ['v:+ rs:1', 'rs:2 p:W', 'p:2 v:COM'], pr: ['p:W', 'p:2'],
    do: ['The {p|potentiometer} is the load. Slide it from 1% to 100% and watch the power.', 'Find the peak. It is at 10%, where the load is 1 kΩ, the same as {rs|R1}.', 'At the peak, look at the voltage. It is half of the supply.'],
    reads: [['Load resistance', m => m.V('p:W', 'p:2') / m.mA('rs') * 1e3, (v, c) => v('p') * c('p').pos / 100, 'Ω', 2], ['Load voltage', m => m.V('p:W', 'p:2'), (v, c) => { const l = v('p') * c('p').pos / 100; return c('v').v * l / (l + v('rs')) }, 'V', 2], ['Load power', m => m.V('p:W', 'p:2') * m.mA('rs'), (v, c) => { const l = v('p') * c('p').pos / 100; return c('v').v ** 2 * l / (l + v('rs')) ** 2 * 1e3 }, 'mW', 2]],
    why: 'A small load gets a lot of current but little voltage. A big one gets the voltage but little current. The product is largest when the load equals the resistance in front of it.', eq: 'Pmax = V² ÷ (4 × Rs)'
  },
  {
    id: 'wheatstone', s: 'Circuits', title: 'Wheatstone bridge', about: 'Measure a tiny change in resistance.', parts: { v: ['lab', null, { v: 5 }], r1: ['res', 10000], r2: ['res', 10000], r3: ['res', 10000], th: ['ntc', null, { temp: 25 }] }, nets: ['v:+ r1:1 r3:1', 'r1:2 r2:1', 'r3:2 th:1', 'r2:2 th:2 v:COM'], pr: ['r2:1', 'th:1'],
    do: ['At 25 °C all four resistances are equal, so the bridge reads 0 V.', 'Click the {th|thermistor} and warm it up by one degree. The meter moves right away.', 'Cool it below 25 °C. The sign flips.'],
    reads: [['Bridge voltage', m => m.V('r2:1', 'th:1'), (v, c) => { const t = 1e4 * Math.exp(3950 * (1 / (c('th').temp + 273.15) - 1 / 298.15)); return c('v').v * (v('r2') / (v('r1') + v('r2')) - t / (v('r3') + t)) }, 'V', 2, .005]],
    why: 'It is two voltage dividers side by side. The meter shows only the difference between them, so even a small change stands out from zero. Scales and thermometers work this way.', eq: 'Balanced when R1 ÷ R2 = R3 ÷ Rx'
  },
  {
    id: 'rc', s: 'Circuits', title: 'Charging a capacitor', about: 'The RC time constant on a scope.', parts: { g: ['gen', null, { f: 10, w: 1, a: 2.5, o: 2.5 }], r: ['res', 10000], c: ['ccap', 1000] }, nets: ['g:OUT r:1', 'r:2 c:1', 'c:2 g:GND'], pr: ['c:1', 'c:2', 'g:OUT'], show: ['scope'],
    do: ['The {g|signal generator} switches between 0 and 5 V. Watch the capacitor chase it.', 'Change {r|R1} to 22 kΩ. The curve gets slower.', 'Raise the frequency to 100 Hz. The capacitor no longer has time to fill.'],
    reads: [['Time constant', m => m.tau(), (v) => (v('r') + 50) * v('c') * 1e-6, 'ms', 4], ['Highest voltage', m => m.max(), (v, c) => { const t = (v('r') + 50) * v('c') * 1e-9, x = Math.exp(-.5 / c('g').f / t); return 5 / (1 + x) }, 'V', 2]],
    why: 'At first the capacitor is empty and the current is large. As it fills, less voltage is left for the resistor, so it slows down. After one time constant it is 63% full, and after five it is practically done.', eq: 'τ = R × C'
  },
  {
    id: 'rl', s: 'Circuits', title: 'Current in a coil', about: 'An inductor resists change.', parts: { g: ['gen', null, { f: 1000, w: 1, a: 2.5, o: 2.5 }], l: ['ind', 100000], r: ['res', 1000] }, nets: ['g:OUT l:1', 'l:2 r:1', 'r:2 g:GND'], pr: ['r:1', 'r:2', 'g:OUT'], show: ['scope'],
    do: ['The voltage across {r|R1} shows the current. It rises slowly although the {g|generator} jumps.', 'Change the {l|coil} to 10 mH. The current keeps up better.', 'Make R1 bigger. That makes it faster, the opposite of a capacitor.'],
    reads: [['Time constant', m => m.tau() * 1e3, (v) => v('l') / (v('r') + 110), 'µs', 6], ['Highest voltage on R1', m => m.max(), (v, c) => { const R = v('r') + 110, x = Math.exp(-.5 / c('g').f * R / (v('l') * 1e-6)); return 5 * v('r') / R / (1 + x) }, 'V', 3]],
    why: 'A coil makes a voltage that fights any change in its current. This one also has 60 Ω of wire in it, and the generator adds 50 Ω, so R1 never gets the full 5 V.', eq: 'τ = L ÷ R'
  },
  {
    id: 'lowpass', s: 'Circuits', title: 'Low-pass filter', about: 'Keep the bass, drop the treble.', parts: { g: ['gen', null, { f: 1000, a: 1 }], r: ['res', 1000], c: ['ccap', 100] }, nets: ['g:OUT r:1', 'r:2 c:1', 'c:2 g:GND'], pr: ['c:1', 'c:2', 'g:OUT'], show: ['sweep', 'scope'],
    do: ['Point at the gain plot to read any frequency.', 'Set the {g|generator} to 10 kHz and compare the two waves. The output is small and late.', 'Switch the generator to a square wave. The filter rounds its corners.'],
    reads: [['Corner frequency', m => m.cut(0), (v) => 1 / (PI2 * (v('r') + 50) * v('c') * 1e-9), 'Hz', 2], ['Output ÷ input', m => m.pp() / 2, (v, c) => c('g').a / Math.hypot(1, PI2 * c('g').f * (v('r') + 50) * v('c') * 1e-9), '×', 3]],
    why: 'To slow waves the capacitor is nearly open, so they pass. Fast waves find it easy to go through the capacitor to ground. At the corner frequency 71% is left, which is −3 dB. Above it, ten times the frequency means a tenth of the voltage.', eq: 'fc = 1 ÷ (2π × R × C)'
  },
  {
    id: 'highpass', s: 'Circuits', title: 'High-pass filter', about: 'Block DC, pass the signal.', parts: { g: ['gen', null, { f: 1000, a: 1, o: 2 }], c: ['ccap', 100], r: ['res', 1000] }, nets: ['g:OUT c:1', 'c:2 r:1', 'r:2 g:GND'], pr: ['r:1', 'r:2', 'g:OUT'], show: ['sweep', 'scope'],
    do: ['The {g|generator} adds 2 V of offset. The output swings around 0 V: the capacitor removed it.', 'Lower the frequency to 100 Hz. Little is left.', 'Try a square wave. Only the jumps get through.'],
    reads: [['Corner frequency', m => m.cut(0), (v) => 1 / (PI2 * (v('r') + 50) * v('c') * 1e-9), 'Hz', 2], ['Average output', m => m.avg(), () => 0, 'V', 0, .03]],
    why: 'No steady current can go through a capacitor, so DC stops here. The faster the signal, the better it passes. Amplifiers use this between their stages.', eq: 'fc = 1 ÷ (2π × R × C)'
  },
  {
    id: 'resonance', s: 'Circuits', title: 'RLC resonance', about: 'One frequency gets through.', parts: { g: ['gen', null, { f: 5000, a: 1 }], l: ['ind', 10000], c: ['ccap', 100], r: ['res', 100] }, nets: ['g:OUT l:1', 'l:2 c:1', 'c:2 r:1', 'r:2 g:GND'], pr: ['r:1', 'r:2', 'g:OUT'], show: ['sweep', 'scope'],
    do: ['Find the peak on the gain plot, then look at the phase there. It is 0°.', 'Change {r|R1} to 1 kΩ. The peak gets wide and flat.', 'Change the {c|capacitor} to 10 nF. The peak moves up about three times.'],
    reads: [['Peak frequency', m => m.peak(), (v) => 1 / (PI2 * SQ(v('l') * 1e-6 * v('c') * 1e-9)), 'Hz', 4], ['Bandwidth', m => m.cut(1) - m.cut(0), (v) => (v('r') + 65) / (PI2 * v('l') * 1e-6), 'Hz', 4]],
    why: 'The coil and the capacitor pass energy back and forth. At one frequency their effects cancel exactly, and only the resistance is left. Radios tune in to a station this way.', eq: 'f0 = 1 ÷ (2π × √(L × C)),  Q = f0 ÷ bandwidth'
  },
  /* ---------- Electronics ---------- */
  {
    id: 'diodecurve', s: 'Electronics', title: 'Diode curve', about: 'Four kinds of diode compared.', parts: { v: ['lab', null, { v: 5 }], r: ['res', 220], d: ['dio', '1N4007'] }, nets: ['v:+ r:1', 'r:2 d:A', 'd:K v:COM'], pr: ['d:A', 'd:K'], show: ['curve'], curve: { src: 'v', id: 'd', lo: -5, hi: 5 },
    do: ['Point at the curve to read it. Almost nothing flows below 0.5 V.', 'Change the {d|diode} to a 1N5819. It starts at a lower voltage.', 'Try the 1N34A, the old germanium diode used in crystal radios.'],
    reads: [['Voltage at 10 mA', m => m.at(10), (v) => { const j = JUNCTION[v('d')]; return j.n * LN(.01 / j.is + 1) + .01 * j.rs }, 'V', 2], ['Voltage now', m => m.V('d:A', 'd:K'), (v, c) => { const j = JUNCTION[v('d')], i = (c('v').v - .6) / v('r'); return j.n * LN(i / j.is + 1) + i * j.rs }, 'V', 3]],
    why: 'A diode isn’t a resistor. Its current grows about tenfold for every 0.1 V. In a circuit, silicon always seems to use up about 0.7 V, a Schottky diode about 0.3 V.', eq: 'I = Is × (e^(V ÷ nVt) − 1)'
  },
  {
    id: 'halfwave', s: 'Electronics', title: 'Half-wave rectifier', about: 'From AC to bumpy DC.', parts: { t: 'tr', d: ['dio', '1N4007'], s: ['sw', null, { on: 0 }], c: ['cap', 100], rl: ['load', 1000] }, nets: ['t:AC1 d:A', 'd:K rl:1 s:C', 's:2 c:+', 'c:− rl:2 t:AC2'], gnd: 'rl:2', pr: ['rl:1', 'rl:2', 't:AC1'], show: ['scope'],
    do: ['Only the top half of the {t|transformer’s} wave gets through.', 'Flip the {s|switch} to add the {c|capacitor}. It fills the gaps.', 'Change the capacitor to 10 µF, then to 1000 µF, and compare the ripple.'],
    reads: [['Highest output', m => m.max(), () => 9 * SQ(2) - .62, 'V', 2], ['Ripple', m => m.pp(), (v, c) => c('s').on ? (9 * SQ(2) - .62) / (v('rl') * 60 * v('c') * 1e-6) : 9 * SQ(2) - .62, 'V', 20]],
    why: 'The diode conducts only when its input is higher than its output. The capacitor then feeds the load until the next peak. The ripple formula assumes it does so for the whole wave, so it reads a little high.', eq: 'Ripple ≈ I ÷ (f × C)'
  },
  {
    id: 'fullwave', s: 'Electronics', title: 'Bridge rectifier', about: 'Use both halves of the wave.', parts: { t: 'tr', d: 'bridge', s: ['sw', null, { on: 1 }], c: ['cap', 470], rl: ['load', 220] }, nets: ['t:AC1 d:~1', 't:AC2 d:~2', 'd:+ rl:1 s:C', 's:2 c:+', 'c:− rl:2 d:−'], pr: ['rl:1', 'rl:2'], show: ['scope'],
    do: ['Flip the {s|switch} off to see the bare wave. There are now 120 bumps per second, not 60.', 'Change the {rl|load} to 47 Ω. More current means more ripple.', 'Compare it with the half-wave rectifier: the gaps are half as long.'],
    reads: [['Highest output', m => m.max(), () => 9 * SQ(2) - 1.35, 'V', 4], ['Ripple', m => m.pp(), (v, c) => c('s').on ? (9 * SQ(2) - 1.35) / (v('rl') * 120 * v('c') * 1e-6) : 9 * SQ(2) - 1.35, 'V', 32]],
    why: 'Whichever way the AC points, two of the four diodes send it to the load the same way round. The price is two diode drops instead of one. The formula assumes the capacitor feeds the load all the time, so it reads a bit high.', eq: 'Ripple ≈ I ÷ (2 × f × C)'
  },
  {
    id: 'clipper', s: 'Electronics', title: 'Clipper', about: 'Cut off the tops of a wave.', parts: { g: ['gen', null, { f: 1000, a: 5 }], r: ['res', 1000], d1: ['dio', '1N4148'], d2: ['dio', '1N4148'] }, nets: ['g:OUT r:1', 'r:2 d1:A d2:K', 'd1:K d2:A g:GND'], pr: ['d1:A', 'd1:K', 'g:OUT'], show: ['scope'],
    do: ['Lower the {g|generator} to 0.5 V. The wave passes untouched.', 'Remove {d2|D2}. Only the top is cut.', 'In Measure, turn on X-Y to see output against input.'],
    reads: [['Highest output', m => m.max(), () => .7, 'V', 6], ['Lowest output', m => m.min(), () => -.7, 'V', 6]],
    why: 'As soon as the output reaches about 0.7 V, one of the diodes conducts and holds it there. The resistor takes the rest. This protects inputs, and it is how a guitar distortion pedal gets its sound.', eq: 'Vout stays between −0.7 V and +0.7 V'
  },
  {
    id: 'clamper', s: 'Electronics', title: 'Clamper', about: 'Move a whole wave up.', parts: { g: ['gen', null, { f: 1000, a: 5 }], c: ['ccap', 1000], d: ['dio', '1N4148'], r: ['res', 100000] }, nets: ['g:OUT c:1', 'c:2 d:K r:1', 'd:A r:2 g:GND'], pr: ['r:1', 'r:2', 'g:OUT'], show: ['scope'],
    do: ['Both waves have the same shape and size. One sits higher.', 'Change the {g|generator’s} peak. The bottom stays near 0 V.', 'Change {r|R1} to 1 kΩ. The capacitor leaks between peaks, and the wave tilts.'],
    reads: [['Lowest output', m => m.min(), () => -.55, 'V', 0, .15], ['Highest output', m => m.max(), (v, c) => 2 * c('g').a - .55, 'V', 3]],
    why: 'On the first dip the diode charges the capacitor to nearly the peak voltage. The capacitor then acts like a battery in series with the signal and lifts all of it.', eq: 'Vout = Vin + Vpeak − 0.6 V'
  },
  {
    id: 'zenerreg', s: 'Electronics', title: 'Zener regulator', about: 'A steady voltage from two parts.', parts: { v: ['lab', null, { v: 12 }], r: ['res', 470], z: ['zen', 5.1], rl: ['res', 1000] }, nets: ['v:+ r:1', 'r:2 z:K rl:1', 'z:A rl:2 v:COM'], pr: ['z:K', 'z:A'], show: ['curve'], curve: { src: 'v', id: 'z', lo: -12, hi: 12 },
    do: ['Sweep the {v|supply} from 8 V to 16 V. The output hardly moves.', 'Change the {rl|load} to 330 Ω. It asks for more than R1 can give, and the voltage collapses.', 'Drop the supply to 5 V. The Zener lets go.'],
    reads: [['Output voltage', m => m.V('z:K', 'z:A'), (v, c) => Math.min(v('z'), c('v').v * v('rl') / (v('rl') + v('r'))), 'V', 4], ['Zener current', m => Math.abs(m.mA('z')), (v, c) => Math.max(0, (c('v').v - v('z')) / v('r') - v('z') / v('rl')) * 1e3, 'mA', 6, .3]],
    why: 'Backwards, a Zener diode blocks until its rated voltage, then takes whatever current is needed to stay there. It only works while there is current to spare, so R1 has to be small enough for the largest load.', eq: 'Iz = (V − Vz) ÷ R1 − Vz ÷ RL'
  },
  {
    id: 'bjtcurves', s: 'Electronics', title: 'Transistor curves', about: 'One small current controls a large one.', parts: { v: ['lab', null, { v: 5 }], rc: ['res', 100], b: ['bat', 3], rb: ['res', 100000], q: 'npn' }, nets: ['v:+ rc:1', 'rc:2 q:C', 'b:+ rb:1', 'rb:2 q:B', 'q:E b:− v:COM'], pr: ['q:C', 'q:E'], show: ['curve'], curve: { src: 'v', id: 'q', lo: 0, hi: 10, step: { id: 'b', v: [1.7, 2.7, 3.7, 4.7], say: v => Math.round((v - .7) * 10) + ' µA' } },
    do: ['Each curve belongs to one base current. The gaps between them are equal.', 'Left of about 0.2 V the transistor is saturated, like a closed switch.', 'Change the {b|battery} to 5 V and read the collector current of {q|Q1}.'],
    reads: [['Base current', m => m.mA('rb') * 1e3, (v) => (v('b') - .64) / v('rb') * 1e6, 'µA', 3], ['Current gain', m => m.mA('q') / m.mA('rb'), (v, c) => 200 * (1 + 4.5 / 100), '×', 4]],
    why: 'The collector current is about 200 times the base current, whatever the collector voltage is, as long as there is enough of it. The slight slope is the Early effect.', eq: 'Ic = β × Ib'
  },
  {
    id: 'ceamp', s: 'Electronics', title: 'Common-emitter amplifier', about: 'Make a 10 mV signal 200 times bigger.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: .005 }], ci: ['cap', 10], r1: ['res', 47000], r2: ['res', 10000], rc: ['res', 4700], re: ['res', 1000], ce: ['cap', 100], q: 'npn' }, nets: ['v:+ r1:1 rc:1', 'g:OUT ci:−', 'ci:+ r1:2 r2:1 q:B', 'rc:2 q:C', 'q:E re:1 ce:+', 'v:COM g:GND r2:2 re:2 ce:−'], pr: ['q:C', 're:2', 'g:OUT'], ac: 1, show: ['scope', 'sweep'],
    do: ['Compare the two waves. The output is upside down.', 'Raise the {g|generator} to 50 mV. The output hits the supply and gets flat.', 'Remove the {ce|bypass capacitor}. The gain falls to about 4.7, which is RC ÷ RE.'],
    reads: [['Collector current', m => m.mA('q'), (v, c) => { const V = c('v').v * v('r2') / (v('r1') + v('r2')), R = par(v('r1'), v('r2')); return (V - .65) / (v('re') + R / 200) * 1e3 }, 'mA', 4], ['Gain', m => m.gain(), (v, c) => { const V = c('v').v * v('r2') / (v('r1') + v('r2')), R = par(v('r1'), v('r2')), i = (V - .65) / (v('re') + R / 200); return i / .02585 * v('rc') }, '×', 12], ['Lowest useful frequency', m => m.cut(0), null, 'Hz']],
    why: 'R1 and R2 hold the base at about 2 V, so the transistor is half on. The signal nudges the base, the collector current swings, and RC turns that into a voltage. CE lets the signal skip RE, which gives the full gain.', eq: 'Gain = −RC × Ic ÷ 26 mV'
  },
  {
    id: 'follower', s: 'Electronics', title: 'Emitter follower', about: 'No voltage gain, but plenty of current.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: .5 }], ci: ['cap', 10], r1: ['res', 47000], r2: ['res', 56000], re: ['res', 1000], co: ['cap', 100], rl: ['res', 220], q: 'npn' }, nets: ['v:+ r1:1 q:C', 'g:OUT ci:−', 'ci:+ r1:2 r2:1 q:B', 'q:E re:1 co:+', 'co:− rl:1', 'v:COM g:GND r2:2 re:2 rl:2'], pr: ['rl:1', 'rl:2', 'g:OUT'], ac: 1, show: ['scope', 'sweep'],
    do: ['The two waves are nearly the same size, and not inverted.', 'Change the {rl|load} from 220 Ω to 10 kΩ. The output hardly changes.', 'Raise the {g|generator} to 2 V. The bottom clips first.'],
    reads: [['Gain', m => m.gain(), (v, c) => { const L = par(v('re'), v('rl')), i = (12 * v('r2') / (v('r1') + v('r2')) - .7) / v('re'); return L / (L + .02585 / i) }, '×', 4]],
    why: 'The emitter always sits 0.7 V below the base, so it copies the signal. The base only supplies 1/200 of the load current. That makes it a buffer between a weak source and a hungry load.', eq: 'Gain ≈ 1,  Rin ≈ β × RL'
  },
  {
    id: 'pushpull', s: 'Electronics', title: 'Push-pull output', about: 'Two transistors share the work.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: 3 }], q1: 'tip31', q2: 'tip32', rl: ['load', 100] }, nets: ['v:+ q1:C', 'v:− q2:C', 'g:OUT q1:B q2:B', 'q1:E q2:E rl:1', 'rl:2 v:COM g:GND'], pr: ['rl:1', 'rl:2', 'g:OUT'], show: ['scope'],
    do: ['Look where the output crosses zero. There is a flat step in it.', 'Lower the {g|generator} to 0.5 V. Nothing comes out at all.', 'In Measure, turn on X-Y. The dead zone is the flat part in the middle.'],
    reads: [['Highest output', m => m.max(), (v, c) => c('g').a - .75, 'V', 6]],
    why: 'The NPN pushes current during the top half and the PNP pulls it during the bottom half. Each needs about 0.7 V before it starts, so between −0.7 V and +0.7 V neither conducts. Real audio amplifiers add a small bias to hide this crossover distortion.', eq: 'Dead zone: −0.7 V to +0.7 V'
  },
  {
    id: 'jfetamp', s: 'Electronics', title: 'JFET amplifier', about: 'An amplifier that draws no input current.', parts: { v: ['lab', null, { v: 15 }], g: ['gen', null, { f: 1000, a: .1 }], ci: ['ccap', 100], rg: ['res', 1000000], rd: ['res', 3300], rs: ['res', 470], cs: ['cap', 47], q: 'jfet' }, nets: ['v:+ rd:1', 'g:OUT ci:1', 'ci:2 rg:1 q:G', 'rd:2 q:D', 'q:S rs:1 cs:+', 'v:COM g:GND rg:2 rs:2 cs:−'], pr: ['q:D', 'rs:2', 'g:OUT'], ac: 1, show: ['scope', 'sweep'],
    do: ['Compare the gain with the common-emitter amplifier. It is much lower.', 'Change {rg|RG} to 10 MΩ. Nothing changes, because the gate takes no current.', 'Raise the {g|generator} to 1 V and look for distortion.'],
    reads: [['Drain current', m => m.mA('q'), (v) => { let i = 1e-3; for (let k = 0; k < 60; k++) i = (i + 1e-3 * (2 - i * v('rs')) ** 2) / 2; return i * 1e3 }, 'mA', 6], ['Gain', m => m.gain(), (v) => { let i = 1e-3; for (let k = 0; k < 60; k++) i = (i + 1e-3 * (2 - i * v('rs')) ** 2) / 2; return 2e-3 * (2 - i * v('rs')) * v('rd') }, '×', 8]],
    why: 'The current through RS lifts the source above the gate, which gives the JFET the negative gate voltage it needs. The signal then changes the width of the channel.', eq: 'Id = Idss × (1 − Vgs ÷ Vp)²'
  },
  {
    id: 'moscurves', s: 'Electronics', title: 'MOSFET curves', about: 'Voltage in, current out.', parts: { v: ['lab', null, { v: 10 }], rd: ['res', 47], b: ['bat', 3], q: 'nmos' }, nets: ['v:+ rd:1', 'rd:2 q:D', 'b:+ q:G', 'q:S b:− v:COM'], pr: ['q:D', 'q:S'], show: ['curve'], curve: { src: 'v', id: 'q', lo: 0, hi: 10, step: { id: 'b', v: [2.4, 2.6, 2.8, 3], say: v => v + ' V' } },
    do: ['The gaps between the curves grow. Compare that with the bipolar transistor.', 'Change the {b|battery} to 1.5 V. That is below the threshold, so nothing flows.', 'Set it to 5 V. The MOSFET becomes a closed switch.'],
    reads: [['Drain current', m => m.mA('q'), (v, c) => { const o = v('b') - 2.1; return o <= 0 ? 0 : Math.min(50 * o * o * 1.08, (c('v').v / v('rd')) * 1e3) }, 'mA', 8, .01]],
    why: 'The gate is insulated, so it takes voltage but no current. Above the threshold of about 2.1 V, the current grows with the square of what is left.', eq: 'Id = k ÷ 2 × (Vgs − Vth)²'
  },
  {
    id: 'inverting', s: 'Electronics', title: 'Inverting amplifier', about: 'Two resistors set the gain.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: .5 }], ri: ['res', 10000], rf: ['res', 100000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT ri:1', 'ri:2 u:IN− rf:1', 'rf:2 u:OUT', 'u:IN+ v:COM g:GND'], pr: ['u:OUT', 'u:IN+', 'g:OUT'], show: ['scope', 'sweep'],
    do: ['The output is ten times bigger and upside down.', 'Raise the {g|generator} to 2 V. The output clips just below ±12 V.', 'Change {rf|RF} to 47 kΩ. Work out the new gain first, then check.'],
    reads: [['Gain', m => m.gain(), (v) => v('rf') / v('ri'), '×', 2], ['Voltage at IN−', m => m.V('u:IN−', 'u:IN+'), () => 0, 'V', 0, .02]],
    why: 'The op-amp moves its output until its two inputs are equal. IN+ is at 0 V, so IN− stays there too, a “virtual ground”. All the input current has to continue through RF.', eq: 'Gain = −RF ÷ RI'
  },
  {
    id: 'noninverting', s: 'Electronics', title: 'Non-inverting amplifier', about: 'Gain without loading the source.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: .5 }], rg: ['res', 10000], rf: ['res', 47000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT u:IN+', 'rg:1 u:IN− rf:1', 'rf:2 u:OUT', 'rg:2 v:COM g:GND'], pr: ['u:OUT', 'rg:2', 'g:OUT'], show: ['scope', 'sweep'],
    do: ['Both waves rise together this time.', 'Remove {rg|RG}. The gain becomes 1, and you have a voltage follower.', 'Change RG to 1 kΩ. The gain would be 48, so the output clips.'],
    reads: [['Gain', m => m.gain(), (v) => 1 + v('rf') / v('rg'), '×', 2]],
    why: 'RG and RF are a divider that sends part of the output back to IN−. The op-amp raises its output until that part matches the input. The source only sees the op-amp’s input, which takes almost no current.', eq: 'Gain = 1 + RF ÷ RG'
  },
  {
    id: 'summing', s: 'Electronics', title: 'Summing amplifier', about: 'Add voltages with one op-amp.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: 1 }], b: ['bat', 3], r1: ['res', 10000], r2: ['res', 10000], rf: ['res', 10000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT r1:1', 'b:+ r2:1', 'r1:2 r2:2 rf:1 u:IN−', 'rf:2 u:OUT', 'u:IN+ v:COM g:GND b:−'], pr: ['u:OUT', 'u:IN+', 'g:OUT'], show: ['scope'],
    do: ['The output is the sine wave plus 3 V, turned upside down.', 'Change {r2|R2} to 22 kΩ. The battery now counts for less than half.', 'Turn the battery to 9 V and watch the wave run into the supply.'],
    reads: [['Average output', m => m.avg(), (v) => -v('b') * v('rf') / v('r2'), 'V', 2], ['Top to bottom', m => m.pp(), (v, c) => 2 * c('g').a * v('rf') / (v('r1') + 50), 'V', 2]],
    why: 'IN− is a virtual ground, so each input pushes its own current into it without noticing the others. RF carries the sum. Audio mixers work like this, and so do digital-to-analog converters.', eq: 'Vout = −RF × (V1 ÷ R1 + V2 ÷ R2)'
  },
  {
    id: 'integrator', s: 'Electronics', title: 'Integrator', about: 'Turn a square wave into a triangle.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: 1, w: 1 }], ri: ['res', 10000], c: ['ccap', 10], rf: ['res', 1000000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT ri:1', 'ri:2 u:IN− c:1 rf:1', 'c:2 rf:2 u:OUT', 'u:IN+ v:COM g:GND'], pr: ['u:OUT', 'u:IN+', 'g:OUT'], ac: 1, show: ['scope', 'sweep'],
    do: ['While the input is high, the output falls in a straight line.', 'Double the frequency of the {g|generator}. The triangle gets half as tall.', 'Try a sine wave. It comes out as a sine, a quarter wave early.'],
    reads: [['Top to bottom', m => m.pp(), (v, c) => c('g').a / (2 * c('g').f) / ((v('ri') + 50) * v('c') * 1e-9), 'V', 4]],
    why: 'The input current charges the capacitor, and a steady current makes its voltage climb steadily. That is integration: adding up over time. RF is there to stop tiny errors from piling up forever.', eq: 'Slope = −Vin ÷ (R × C)'
  },
  {
    id: 'schmitt', s: 'Electronics', title: 'Schmitt trigger', about: 'A switch with a memory.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 100, a: 5, w: 2 }], r1: ['res', 10000], r2: ['res', 47000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT u:IN−', 'u:IN+ r1:1 r2:1', 'r2:2 u:OUT', 'r1:2 v:COM g:GND'], pr: ['u:OUT', 'r1:2', 'g:OUT'], show: ['scope'],
    do: ['The output flips at one level going up, and at another coming down.', 'In Measure, turn on X-Y. The loop you see is called hysteresis.', 'Change {r2|R2} to 100 kΩ. The two levels move closer together.'],
    reads: [['Switches at', m => m.flip(), (v) => 10.5 * v('r1') / (v('r1') + v('r2')), 'V', 5]],
    why: 'R1 and R2 feed part of the output back to IN+. Once the output flips, it moves the target away from the input, so small noise can’t flip it back.', eq: 'Vt = ±Vsat × R1 ÷ (R1 + R2)'
  },
  {
    id: 'sallenkey', s: 'Electronics', title: 'Active low-pass filter', about: 'A steeper filter with an op-amp.', parts: { v: ['lab', null, { v: 12 }], g: ['gen', null, { f: 1000, a: 1 }], r1: ['res', 10000], r2: ['res', 10000], c1: ['ccap', 22], c2: ['ccap', 10], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'g:OUT r1:1', 'r1:2 r2:1 c1:1', 'r2:2 c2:1 u:IN+', 'c1:2 u:OUT u:IN−', 'c2:2 v:COM g:GND'], pr: ['u:OUT', 'c2:2', 'g:OUT'], show: ['sweep', 'scope'],
    do: ['Compare the slope with the plain RC filter. This one falls twice as fast.', 'Change {c1|C1} to 220 nF. A bump appears just before the corner.', 'Send in a square wave and watch it become almost a sine.'],
    reads: [['Corner frequency', m => m.cut(0), (v) => 1 / (PI2 * SQ(v('r1') * v('r2') * v('c1') * v('c2')) * 1e-9), 'Hz', 9], ['Fall from 10 to 100 kHz', m => m.db(1e4) - m.db(1e5), () => 40, 'dB', 3]],
    why: 'Two RC sections in a row would sag long before the corner. Feeding the output back through C1 holds the gain up until the corner and lets it drop sharply after it. This is the Sallen-Key circuit.', eq: 'fc = 1 ÷ (2π × √(R1 × R2 × C1 × C2))'
  },
  {
    id: 'relaxation', s: 'Electronics', title: 'Square-wave oscillator', about: 'An op-amp that never settles.', parts: { v: ['lab', null, { v: 12 }], r: ['res', 10000], c: ['ccap', 100], r1: ['res', 10000], r2: ['res', 10000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'u:OUT r:1 r2:1', 'r:2 c:1 u:IN−', 'r2:2 r1:1 u:IN+', 'r1:2 c:2 v:COM'], pr: ['u:OUT', 'c:2', 'c:1'], td: .5, show: ['scope'],
    do: ['Watch the capacitor charge towards the output and get turned back halfway.', 'Change {r|R1} to 22 kΩ. The frequency drops to less than half.', 'Change the {c|capacitor} to 10 nF for a tone ten times higher.'],
    reads: [['Frequency', m => m.hz(), (v) => 1 / (2 * v('r') * v('c') * 1e-9 * LN(1 + 2 * v('r1') / v('r2'))), 'Hz', 3]],
    why: 'It is a Schmitt trigger that feeds itself. The output charges the capacitor, the capacitor flips the trigger, and the output reverses. Nothing comes in from outside.', eq: 'f = 1 ÷ (2RC × ln 3)'
  },
  {
    id: 'wien', s: 'Electronics', title: 'Wien bridge oscillator', about: 'A sine wave out of nothing.', parts: { v: ['lab', null, { v: 12 }], ra: ['res', 10000], ca: ['ccap', 10], rb: ['res', 10000], cb: ['ccap', 10], rg: ['res', 10000], rf: ['res', 22000], u: 'lm741' }, nets: ['v:+ u:V+', 'v:− u:V−', 'u:OUT ra:1 rf:1', 'ra:2 ca:1', 'ca:2 u:IN+ rb:1 cb:1', 'rf:2 u:IN− rg:1', 'rb:2 cb:2 rg:2 v:COM'], pr: ['u:OUT', 'rg:2'], td: .2, show: ['scope'],
    do: ['Turn the power off and on. The wave grows from almost nothing in a few milliseconds.', 'Change {rf|RF} to 18 kΩ. The gain is now below 3, and the wave dies away.', 'Change both capacitors to 22 nF and predict the new frequency.'],
    reads: [['Frequency', m => m.hz(), (v) => 1 / (PI2 * SQ(v('ra') * v('rb') * v('ca') * v('cb')) * 1e-9), 'Hz', 6]],
    why: 'Only one frequency comes back through the two RC pairs in step with itself, at a third of its size. A gain just over 3 makes up for that loss, so this one wave keeps growing until the supply limits it.', eq: 'f = 1 ÷ (2π × R × C),  gain > 3'
  },
  {
    id: 'multivibrator', s: 'Electronics', title: 'Two-transistor flasher', about: 'The classic with no chip at all.', parts: { b: ['bat', 9], q1: 'npn', q2: 'npn', r1: ['res', 470], r2: ['res', 47000], r3: ['res', 47000], r4: ['res', 470], c1: ['cap', 10], c2: ['cap', 10], l1: ['led', 'red'], l2: ['led', 'green'] }, nets: ['b:+ r1:1 r2:1 r3:1 r4:1', 'r1:2 l1:+', 'l1:− q1:C c1:+', 'c1:− r2:2 q2:B', 'r4:2 l2:+', 'l2:− q2:C c2:+', 'c2:− r3:2 q1:B', 'q1:E q2:E b:−'], pr: ['q1:C', 'q1:E', 'q2:B'], td: 100, show: ['scope'],
    do: ['Watch the base of {q2|Q2} on the scope. It dips below 0 V, then climbs back.', 'Change {c1|C1} to 47 µF. One LED now stays on much longer.', 'Change both capacitors to 1 µF. It flashes too fast to follow.'],
    reads: [['Flashes per second', m => m.hz(), (v) => 1 / (LN(2) * (v('r2') * v('c1') + v('r3') * v('c2')) * 1e-6), 'Hz', 18]],
    why: 'When one transistor turns on, its capacitor pushes the other one’s base negative and keeps it off. That capacitor slowly recharges, the other transistor wakes up, and the roles swap. The LEDs make it slightly faster than the formula says.', eq: 'T = 0.69 × (R2 × C1 + R3 × C2)'
  },
  {
    id: 'ujtosc', s: 'Electronics', title: 'UJT relaxation oscillator', about: 'Fill slowly, empty at once.', parts: { v: ['lab', null, { v: 12 }], r: ['res', 47000], c: ['ccap', 100], r2: ['res', 470], r1: ['res', 100], q: 'ujt' }, nets: ['v:+ r:1 r2:1', 'r:2 c:1 q:E', 'r2:2 q:B2', 'q:B1 r1:1', 'r1:2 c:2 v:COM'], pr: ['c:1', 'c:2', 'q:B1'], td: 1, show: ['scope'],
    do: ['The capacitor draws a sawtooth. Each time it empties, B1 gives a short pulse.', 'Change {r|R1} to 100 kΩ to slow it down.', 'Change the supply. The frequency hardly moves, because the trigger level moves along.'],
    reads: [['Frequency', m => m.hz(), (v) => 1 / (v('r') * v('c') * 1e-9 * LN(1 / (1 - .6))), 'Hz', 15]],
    why: 'The unijunction transistor blocks until its emitter reaches about 60% of the supply, then suddenly conducts and drains the capacitor. Those sharp pulses were the usual way to trigger SCRs.', eq: 'f = 1 ÷ (R × C × ln(1 ÷ (1 − η)))'
  },
  {
    id: 'scrlatch', s: 'Electronics', title: 'SCR latch', about: 'One tap and it stays on.', parts: { v: ['lab', null, { v: 12 }], s: ['sw', null, { on: 0 }], la: ['bulb', 12], q: 'scr', k: 'btn', rg: ['res', 1000] }, nets: ['v:+ s:C', 's:1 la:1 k:L1', 'la:2 q:A', 'k:R1 rg:1', 'rg:2 q:G', 'q:K v:COM'], pr: ['q:A', 'q:K'], show: [],
    do: ['Press the {k|button} once and let go. The bulb stays on.', 'Press it again. Nothing changes.', 'Flip the {s|switch} away and back to reset it.'],
    reads: [['Bulb current', m => m.mA('la'), null, 'mA'], ['Voltage across the SCR', m => m.V('q:A', 'q:K'), null, 'V']],
    why: 'Inside an SCR are two transistors that hold each other on. The gate only starts it. After that it conducts until the current is interrupted, which is why it suits alarms and also AC, where the current stops by itself 120 times a second.', eq: 'Off again only when I < holding current'
  },
  {
    id: 'flyback', s: 'Electronics', title: 'Why a relay needs a diode', about: 'A 5 V coil that makes 150 V.', parts: { v: ['lab', null, { v: 5 }], g: ['gen', null, { f: 10, w: 1, a: 2.5, o: 2.5 }], rb: ['res', 1000], q: 'npn', k: 'rly', d: ['dio', '1N4007'], s: ['sw', null, { on: 0 }] }, nets: ['v:+ k:A1 d:K', 'g:OUT rb:1', 'rb:2 q:B', 'q:C k:A2 s:C', 's:2 d:A', 'q:E v:COM g:GND'], pr: ['q:C', 'q:E', 'g:OUT'], td: 20, show: ['scope'],
    do: ['Each time the transistor turns off, the coil kicks its collector far above 5 V.', 'Flip the {s|switch} to connect the {d|diode}. The spike is gone.', 'With the diode in, read the highest voltage again. It is just above 5 V.'],
    reads: [['Highest voltage', m => m.max(), (v, c) => c('s').on ? c('v').v + .8 : null, 'V', 12]],
    why: 'A coil keeps its current going. When the transistor opens, that current has nowhere to go, so the voltage shoots up until something gives. The diode offers it a loop to die out in. Without it, transistors and Uno pins break.', eq: 'V = L × ΔI ÷ Δt'
  },
  {
    id: 'lm317', s: 'Electronics', title: 'Adjustable power supply', about: 'Build your own with an LM317.', parts: { b: ['bat', 12], u: 'lm317', r1: ['res', 220], p: ['pot', 1000, { pos: 50 }], ci: ['ccap', 100], co: ['cap', 10], rl: ['load', 220] }, nets: ['b:+ u:IN ci:1', 'u:OUT r1:1 co:+ rl:1', 'u:ADJ r1:2 p:1', 'p:W p:2 ci:2 co:− rl:2 b:−'], pr: ['rl:1', 'rl:2'], show: [],
    do: ['Turn the {p|knob} and watch the output.', 'Find the highest voltage it reaches. The LM317 needs about 2 V for itself.', 'Change the {rl|load} to 47 Ω. The voltage stays the same.'],
    reads: [['Output voltage', m => m.V('rl:1', 'rl:2'), (v, c) => { const r = v('p') * (1 - c('p').pos / 100); return Math.min(1.25 * (1 + r / v('r1')) + 5e-5 * r, 10) }, 'V', 4]],
    why: 'The LM317 keeps exactly 1.25 V between OUT and ADJ. That fixes the current through R1, and the same current through the knob adds the rest of the voltage.', eq: 'Vout = 1.25 V × (1 + R2 ÷ R1)'
  },
  /* ---------- Logic design ---------- */
  {
    id: 'gates1', s: 'Logic', title: 'Logic gates', about: 'Try all the basic gates with two switches.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', u: ['ic', '7408'] }, nets: ['b:+ s:VCC u:14', 'b:− s:GND l:GND u:7', 's:S1 u:1', 's:S0 u:2', 'u:3 l:D0'], show: ['truth'], truth: { in: [['A', 1], ['B', 0]], out: [['Y', 0, (a, b) => (GATES[part('u')?.v] || GATES['7408'])[1](a, b)]] },
    do: ['Click the switches on the {s|board} while the power is on, or click a row of the table.', 'Change the {u|chip} to a 7432 (OR), a 7400 (NAND) and a 7486 (XOR), and fill in each table.', 'Look for the row that makes XOR different from OR.'],
    why: 'A gate compares its inputs and gives 1 or 0. AND wants both, OR wants at least one, and XOR wants exactly one. NAND and NOR are the opposites of AND and OR.', eq: 'AND: Y = A · B   OR: Y = A + B   XOR: Y = A ⊕ B'
  },
  {
    id: 'nandxor', s: 'Logic', title: 'Everything from NAND', about: 'Build an XOR out of four NAND gates.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', u: ['ic', '7400'] }, nets: ['b:+ s:VCC u:14', 'b:− s:GND l:GND u:7', 's:S1 u:1 u:4', 's:S0 u:2 u:10', 'u:3 u:5 u:9', 'u:6 u:12', 'u:8 u:13', 'u:11 l:D0'], show: ['truth'], truth: { in: [['A', 1], ['B', 0]], out: [['Y', 0, (a, b) => a !== b]] },
    do: ['Fill in the table. It is the same as for a 7486.', 'Follow the wires and write down what each gate gives when A = 1 and B = 0.', 'On an empty circuit, make a NOT: join both inputs of one NAND.'],
    why: 'NAND is a universal gate. NOT, AND, OR and everything else can be made from it, so one kind of chip is enough to build a whole computer.', eq: 'A ⊕ B = ((A·(A·B)′)′ · (B·(A·B)′)′)′'
  },
  {
    id: 'demorgan', s: 'Logic', title: 'De Morgan’s law', about: 'Two circuits that always agree.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', n: ['ic', '7400'], i: ['ic', '7404'], o: ['ic', '7432'] }, nets: ['b:+ s:VCC n:14 i:14 o:14', 'b:− s:GND l:GND n:7 i:7 o:7', 's:S1 n:1 i:1', 's:S0 n:2 i:3', 'n:3 l:D1', 'i:2 o:1', 'i:4 o:2', 'o:3 l:D0'], show: ['truth'], truth: { in: [['A', 1], ['B', 0]], out: [['(A·B)′', 1, (a, b) => !(a && b)], ['A′+B′', 0, (a, b) => !a || !b]] },
    do: ['Go through all four rows. The two lights are never different.', 'Work out what (A + B)′ equals, then change the {n|7400} to a 7402 and rewire it to check. Its pins are in a different order.', 'Use the law to replace the OR and the two NOTs with one gate.'],
    why: 'To turn a whole expression upside down, flip each input and swap AND with OR. It is the most useful rule for making a circuit smaller.', eq: '(A · B)′ = A′ + B′     (A + B)′ = A′ · B′'
  },
  {
    id: 'fulladder', s: 'Logic', title: 'Full adder', about: 'Add three bits with five gates.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', x: ['ic', '7486'], a: ['ic', '7408'], o: ['ic', '7432'] }, nets: ['b:+ s:VCC x:14 a:14 o:14', 'b:− s:GND l:GND x:7 a:7 o:7', 's:S2 x:1 a:1', 's:S1 x:2 a:2', 'x:3 x:4 a:4', 's:S0 x:5 a:5', 'x:6 l:D0', 'a:3 o:1', 'a:6 o:2', 'o:3 l:D1'], show: ['truth'], truth: { in: [['A', 2], ['B', 1], ['Cin', 0]], out: [['Cout', 1, (a, b, c) => a + b + c > 1], ['Sum', 0, (a, b, c) => (a + b + c) % 2]] },
    do: ['Read the two lights as a number. It is how many switches are on.', 'Keep Cin at 0. What is left is a half adder.', 'Chain four of these on paper to add 4-bit numbers.'],
    why: 'The sum is 1 for an odd number of ones, which is what two XOR gates give. The carry is 1 when at least two inputs are 1.', eq: 'Sum = A ⊕ B ⊕ Cin,  Cout = A·B + Cin·(A ⊕ B)'
  },
  {
    id: 'majority', s: 'Logic', title: 'Majority vote', about: 'From a truth table to a circuit.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', n: ['ic', '7400'], t: ['ic', '7410'] }, nets: ['b:+ s:VCC n:14 t:14', 'b:− s:GND l:GND n:7 t:7', 's:S2 n:1 n:9', 's:S1 n:2 n:4', 's:S0 n:5 n:10', 'n:3 t:1', 'n:6 t:2', 'n:8 t:13', 't:12 l:D0'], show: ['truth'], truth: { in: [['A', 2], ['B', 1], ['C', 0]], out: [['Y', 0, (a, b, c) => a + b + c > 1]] },
    do: ['Three judges vote with the switches. The light follows the majority.', 'Draw the Karnaugh map for this table and circle the three pairs.', 'Why can NAND gates replace both the ANDs and the OR? Use De Morgan.'],
    why: 'A Karnaugh map groups the ones that sit next to each other. Each group of two drops one variable, which leaves three small products. Two layers of NAND make the same sum of products.', eq: 'Y = A·B + B·C + A·C'
  },
  {
    id: 'decoder', s: 'Logic', title: '3-to-8 decoder', about: 'Pick one line out of eight.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', u: 'hc138' }, nets: ['b:+ s:VCC u:VCC u:E3', 'b:− s:GND l:GND u:GND u:E1', 's:S0 u:A0', 's:S1 u:A1', 's:S2 u:A2', 's:S7 u:E2', ...range(8).map(i => `u:Y${i} l:D${i}`)], show: ['truth'], truth: { in: [['A2', 2], ['A1', 1], ['A0', 0]], out: DOWN8.map(k => ['Y' + k, k, (a, b, c) => a * 4 + b * 2 + c !== k]) },
    do: ['Count from 0 to 7 with the right three switches. The dark light moves along.', 'Turn S7 on. That disables the {u|chip}, and all outputs go to 1.', 'Join outputs with a NAND gate to make any function of three inputs.'],
    why: 'Each output is LOW for exactly one input number. Computers use decoders to choose which memory chip should answer. The outputs work upside down because chips are usually selected by a LOW.', eq: 'Yn = 0 when A2 A1 A0 = n'
  },
  {
    id: 'mux', s: 'Logic', title: 'Any function with a multiplexer', about: 'A chip that spots prime numbers.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', u: 'hc151' }, nets: ['b:+ s:VCC u:VCC u:I2 u:I3 u:I5 u:I7', 'b:− s:GND l:GND u:GND u:E u:I0 u:I1 u:I4 u:I6', 's:S0 u:S0', 's:S1 u:S1', 's:S2 u:S2', 'u:Y l:D0'], show: ['truth'], truth: { in: [['A', 2], ['B', 1], ['C', 0]], out: [['Prime', 0, (a, b, c) => [2, 3, 5, 7].includes(a * 4 + b * 2 + c)]] },
    do: ['Set the switches to 2, 3, 5 and 7. Those light up.', 'Move the wire of I2 from + to −. Now 2 no longer counts.', 'Rewire it to spot even numbers instead.'],
    why: 'The three select inputs choose which data input reaches the output. If you wire the data inputs like the output column of a truth table, the chip becomes that table.', eq: 'Y = I[A B C]'
  },
  {
    id: 'digit', s: 'Logic', title: 'Showing a number', about: 'From binary to a 7-segment digit.', parts: { b: ['bat', 5], s: 'lsw', u: 'cd4511', ...Object.fromEntries([...'abcdefg'].map(k => ['r' + k, ['res', 330]])), d: 'seg' }, nets: ['b:+ s:VCC u:VCC u:LT u:BL', 'b:− s:GND u:GND u:LE d:K1', 's:S0 u:A', 's:S1 u:B', 's:S2 u:C', 's:S3 u:D', ...[...'abcdefg'].flatMap(k => [`u:${k} r${k}:1`, `r${k}:2 d:${k}`])], at: { b: [30, 30], s: [44, 30] },
    do: ['Set the four right switches from 0000 to 1001 and read the digit.', 'Go on to 1010. The chip only knows 0 to 9, so the digit goes dark.', 'Write down which segments light for each number, then compare with the datasheet.'],
    reads: [['Number on the switches', m => m.num('s:S0 s:S1 s:S2 s:S3'), (v, c) => c('s').b & 15, '', 0], ['Current through segment b', m => m.mA('rb'), null, 'mA']],
    why: 'The CD4511 is a truth table with four inputs and seven outputs in one chip. Doing it with gates would take more than 30 of them.', eq: 'BCD: 4 bits for each digit, 0000 to 1001'
  },
  {
    id: 'compare4', s: 'Logic', title: 'Comparing numbers', about: 'Which of two numbers is bigger?', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x5A }], l: 'lled', u: 'hc85' }, nets: ['b:+ s:VCC u:VCC u:A=Bin', 'b:− s:GND l:GND u:GND u:A>Bin u:B>Ain', ...range(4).flatMap(i => [`s:S${i + 4} u:A${i}`, `s:S${i} u:B${i}`]), 'u:A>B l:D2', 'u:A=B l:D1', 'u:B>A l:D0'],
    do: ['The left four switches are A and the right four are B. Make them equal.', 'Change only the lowest bit of A. One light moves.', 'Look up how two of these compare 8-bit numbers.'],
    reads: [['A', m => m.num('s:S4 s:S5 s:S6 s:S7'), (v, c) => c('s').b >> 4, '', 0], ['B', m => m.num('s:S0 s:S1 s:S2 s:S3'), (v, c) => c('s').b & 15, '', 0], ['Verdict', m => ['?', 'B is greater', 'equal', '?', 'A is greater'][m.num('l:D0 l:D1 l:D2')], (v, c) => (a => a >> 4 > (a & 15) ? 'A is greater' : a >> 4 < (a & 15) ? 'B is greater' : 'equal')(c('s').b), '', 0]],
    why: 'The chip looks at the highest bit first. Only when those are equal does the next bit matter, just as you compare two long numbers by eye.', eq: 'A = B when every Ai ⊕ Bi = 0'
  },
  {
    id: 'srlatch', s: 'Logic', title: 'SR latch', about: 'Two gates that remember.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 3 }], l: 'lled', u: ['ic', '7400'] }, nets: ['b:+ s:VCC u:14', 'b:− s:GND l:GND u:7', 's:S1 u:1', 'u:3 u:4 l:D0', 'u:6 u:2 l:D1', 's:S0 u:5'], names: { 0: 'Q', 1: 'Q′' }, show: ['logic'],
    do: ['Flip S1 down and up again. Q turns on and stays on.', 'Flip S0 down and up. Q turns off and stays off.', 'Put both down. Both outputs are 1, which a latch should never do.'],
    reads: [['Q', m => m.num('l:D0'), (v, c) => ({ 1: 1, 2: 0, 0: 1 })[c('s').b & 3], '', 0], ['Q′', m => m.num('l:D1'), (v, c) => ({ 1: 0, 2: 1, 0: 1 })[c('s').b & 3], '', 0]],
    why: 'Each gate feeds the other, so whichever state they are in keeps itself going. This loop is one bit of memory, and static RAM is made of billions of them.', eq: 'S′ = 0 sets, R′ = 0 resets, both 1 keeps'
  },
  {
    id: 'dff', s: 'Logic', title: 'D flip-flop', about: 'Memory that listens to a clock.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', k: ['pulser', null, { f: 1 }], u: 'hc74' }, nets: ['b:+ s:VCC k:VCC u:VCC u:PRE1 u:CLR1 u:PRE2 u:CLR2', 'b:− s:GND l:GND k:GND u:GND', 's:S0 u:D1 l:D6', 'k:CLK u:CLK1 u:CLK2 l:D7', 'u:Q1 l:D1', 'u:/Q2 u:D2', 'u:Q2 l:D0'], names: { 7: 'Clock', 6: 'D', 1: 'Q1', 0: 'Q2' }, show: ['logic'],
    do: ['Flip S0 at different moments. Q1 only follows when the clock rises.', 'Look at Q2. Its own opposite is wired to its D, so it flips on every clock.', 'Set the {k|clock} to 10 Hz, then read how fast Q2 blinks.'],
    reads: [['Clock', m => m.beat(7), (v, c) => c('k').run ? c('k').f : null, 'Hz', 6], ['Q2', m => m.beat(0), (v, c) => c('k').run ? c('k').f / 2 : null, 'Hz', 6]],
    why: 'A flip-flop takes a snapshot of D at the rising edge and ignores it the rest of the time. That lets thousands of them move in step. Feeding back Q′ halves the frequency, which is how counters begin.', eq: 'Q(next) = D at the rising edge'
  },
  {
    id: 'jkff', s: 'Logic', title: 'JK flip-flop', about: 'Set, reset, hold or flip.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 3 }], l: 'lled', k: ['pulser', null, { f: 1 }], u: 'ls76' }, nets: ['b:+ s:VCC k:VCC u:VCC u:PRE1 u:CLR1', 'b:− s:GND l:GND k:GND u:GND', 's:S1 u:J1 l:D6', 's:S0 u:K1 l:D5', 'k:CLK u:CLK1 l:D7', 'u:Q1 l:D0'], names: { 7: 'Clock', 6: 'J', 5: 'K', 0: 'Q' }, show: ['logic'],
    do: ['With J and K both 1, Q flips at every falling edge.', 'Try the other three settings and write down what Q does.', 'Compare the edges. This {u|chip} reacts when the clock falls, the 7474 when it rises.'],
    reads: [['Q changes at', m => m.beat(0), (v, c) => c('k').run && (c('s').b & 3) === 3 ? c('k').f / 2 : null, 'Hz', 6]],
    why: 'J sets and K resets. The combination that was forbidden in the SR latch gets a use here: flip. That makes it the natural building block for counters.', eq: 'Q(next) = J·Q′ + K′·Q'
  },
  {
    id: 'ripple', s: 'Logic', title: 'Binary counter', about: 'Watch a chip count in binary.', parts: { b: ['bat', 5], l: 'lled', k: ['pulser', null, { f: 5 }], u: 'ls93' }, nets: ['b:+ k:VCC u:VCC', 'b:− l:GND k:GND u:GND u:R01 u:R02', 'k:CLK u:CKA l:D7', 'u:QA u:CKB l:D0', 'u:QB l:D1', 'u:QC l:D2', 'u:QD l:D3'], names: { 7: 'Clock', 0: 'QA', 1: 'QB', 2: 'QC', 3: 'QD' }, show: ['logic'],
    do: ['Compare the lines of the logic analyzer. Each is half as fast as the one above.', 'Set the {k|clock} to Step and count along with its button.', 'Move R01 and R02 from GND to QB and QD. It now counts from 0 to 9.'],
    reads: [['Clock', m => m.beat(7), (v, c) => c('k').run ? c('k').f : null, 'Hz', 6], ['QA', m => m.beat(0), (v, c) => c('k').run ? c('k').f / 2 : null, 'Hz', 6], ['QC', m => m.beat(2), (v, c) => c('k').run ? c('k').f / 8 : null, 'Hz', 12]],
    why: 'Four flip-flops stand in a row, and each one flips when the one before it falls from 1 to 0. Read together they form a number that goes up by one with every clock.', eq: 'f(QD) = f(clock) ÷ 16'
  },
  {
    id: 'decade', s: 'Logic', title: '0 to 9 counter', about: 'Clock, counter, decoder and digit.', parts: { b: ['bat', 5], k: ['pulser', null, { f: 2 }], u: 'ls90', c: 'cd4511', ...Object.fromEntries([...'abcdefg'].map(k => ['r' + k, ['res', 330]])), d: 'seg' }, boards: 2, nets: ['b:+ k:VCC u:VCC c:VCC c:LT c:BL', 'b:− k:GND u:GND c:GND c:LE d:K1 u:R01 u:R02 u:R91 u:R92', 'k:CLK u:CKA', 'u:QA u:CKB c:A', 'u:QB c:B', 'u:QC c:C', 'u:QD c:D', ...[...'abcdefg'].flatMap(k => [`c:${k} r${k}:1`, `r${k}:2 d:${k}`])],
    do: ['Watch it wrap from 9 back to 0.', 'Set the {k|clock} to 10 Hz, then to Step.', 'QD of the {u|7490} falls once every ten counts. Clock a second counter with it to get tens.'],
    reads: [['Digit', m => m.num('u:QA u:QB u:QC u:QD'), null, '']],
    why: 'This chain is inside every digital clock and scoreboard: something that ticks, something that counts the ticks, something that turns the count into segments.', eq: '7490: 0 → 9, then 0 again'
  },
  {
    id: 'modn', s: 'Logic', title: 'Count to any number', about: 'A counter that stops at 5.', parts: { b: ['bat', 5], l: 'lled', k: ['pulser', null, { f: 5 }], u: 'hc161', n: ['ic', '7400'] }, nets: ['b:+ k:VCC u:VCC n:14 u:CLR u:ENP u:ENT', 'b:− l:GND k:GND u:GND n:7 u:A u:B u:C u:D', 'k:CLK u:CLK l:D7', 'u:QA l:D0 n:1', 'u:QB l:D1', 'u:QC l:D2 n:2', 'u:QD l:D3', 'n:3 u:LOAD l:D6'], names: { 7: 'Clock', 6: 'LOAD', 0: 'QA', 1: 'QB', 2: 'QC' }, show: ['logic'],
    do: ['It counts 0, 1, 2, 3, 4, 5 and starts over. Watch LOAD dip at 5.', 'Move the wire from QA to QB. Where does it stop now?', 'Two of these, one stopping at 9 and one at 5, make the seconds of a clock.'],
    reads: [['Highest light number', m => m.top(63) & 7, () => 5, '', 0], ['Full round', m => m.beat(6), (v, c) => c('k').run ? c('k').f / 6 : null, 'Hz', 8]],
    why: 'The NAND gate spots the number 5 (0101) and pulls LOAD down. At the next clock the counter loads 0 from its data inputs instead of counting on.', eq: 'Modulus N: detect N − 1, then load 0'
  },
  {
    id: 'updown', s: 'Logic', title: 'Up and down counter', about: 'One switch sets the direction.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 1 }], l: 'lled', k: ['pulser', null, { f: 2 }], u: 'hc193', n: ['ic', '7400'] }, nets: ['b:+ s:VCC k:VCC u:VCC n:14 u:LOAD', 'b:− s:GND l:GND k:GND u:GND n:7 u:CLR u:A u:B u:C u:D', 'k:CLK n:1 n:4 l:D7', 's:S0 n:2 n:9 n:10', 'n:8 n:5', 'n:3 u:UP', 'n:6 u:DOWN', 'u:QA l:D0', 'u:QB l:D1', 'u:QC l:D2', 'u:QD l:D3'], names: { 7: 'Clock', 0: 'QA', 1: 'QB', 2: 'QC', 3: 'QD' }, show: ['logic'],
    do: ['Flip S0 to change direction while it runs.', 'Let it go below 0. It wraps to 15.', 'Change the {u|chip} to a 74HC192. Now it wraps between 9 and 0.'],
    reads: [['Count', m => m.num('l:D0 l:D1 l:D2 l:D3'), null, '']],
    why: 'The 74HC193 has one clock input for up and one for down. The NAND gates send the clock to only one of them and hold the other at 1.', eq: 'UP = (clock · dir)′,  DOWN = (clock · dir′)′'
  },
  {
    id: 'shiftreg', s: 'Logic', title: 'Shift register', about: 'Bits that walk in a row.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 1 }], l: 'lled', k: ['pulser', null, { f: 2 }], u: 'hc164' }, nets: ['b:+ s:VCC k:VCC u:VCC u:B u:CLR', 'b:− s:GND l:GND k:GND u:GND', 's:S0 u:A', 'k:CLK u:CLK', ...['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'].map((q, i) => `u:${q} l:D${i}`)], names: Object.fromEntries(range(8).map(i => [i, 'Q' + 'ABCDEFGH'[i]])), show: ['logic'],
    do: ['Turn S0 off after one clock. A single 1 walks through all eight places.', 'Set the {k|clock} to Step and send in 1, 0, 1, 1.', 'Wire QH back to A to keep the pattern going around.'],
    reads: [['In the register', m => m.num('l:D0 l:D1 l:D2 l:D3 l:D4 l:D5 l:D6 l:D7'), null, '']],
    why: 'Eight D flip-flops stand in line, each fed by the one before. One wire is enough to fill all of them. USB, SPI and LED strips send their data this way.', eq: 'Q[n](next) = Q[n−1]'
  },
  {
    id: 'chaser', s: 'Logic', title: 'Running lights', about: 'A 555 drives a 4017.', parts: { b: ['bat', 5], t: 'ne555', p: ['pot', 100000, { pos: 40 }], r1: ['res', 1000], c: ['cap', 1], u: 'cd4017', a: 'bar', r: ['res', 470] }, boards: 2, nets: ['b:+ t:VCC t:RST r1:1 u:VCC', 'r1:2 t:DIS p:1', 'p:W p:2 t:THR t:TRIG c:+', 'c:− t:GND b:− u:GND u:INH u:RST r:2', 't:OUT u:CLK', ...range(10).map(i => `u:Q${i} a:A${i + 1}`), range(10).map(i => `a:K${i + 1}`).join(' ') + ' r:1'], at: { b: [66, 8] }, pr: ['t:OUT', 't:GND'], td: 20, show: ['scope'],
    do: ['Turn the {p|knob} to change the speed.', 'One {r|resistor} is enough for all ten LEDs. Why? How many are on at a time?', 'Move RST from GND to Q6. The light turns back after six steps.'],
    reads: [['LED current', m => m.mA('r'), null, 'mA'], ['Clock', m => m.hz(), (v, c) => 1.44 / ((v('r1') + 2 * v('p') * (1 - c('p').pos / 100)) * v('c') * 1e-6), 'Hz', 9]],
    why: 'The 555 ticks, and the 4017 moves its single 1 to the next output with each tick. No code and no binary to decode.', eq: 'One output HIGH at a time, Q0 to Q9'
  },
  /* ---------- Computer organization ---------- */
  {
    id: 'addsub', s: 'Computer', title: 'Add and subtract', about: 'One adder that does both.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x53 }], m: ['sw', null, { on: 0 }], l: 'lled', x: ['ic', '7486'], u: 'hc283' }, nets: ['b:+ s:VCC x:14 u:VCC m:2', 'b:− s:GND l:GND x:7 u:GND m:1', 's:S4 u:A1', 's:S5 u:A2', 's:S6 u:A3', 's:S7 u:A4', 's:S0 x:1', 's:S1 x:4', 's:S2 x:9', 's:S3 x:12', 'm:C x:2 x:5 x:10 x:13 u:C0', 'x:3 u:B1', 'x:6 u:B2', 'x:8 u:B3', 'x:11 u:B4', 'u:S1 l:D0', 'u:S2 l:D1', 'u:S3 l:D2', 'u:S4 l:D3', 'u:C4 l:D4'],
    do: ['The left four switches are A, the right four are B. Add 5 and 3.', 'Flip the {m|slide switch}. Now it shows A − B.', 'Try 3 − 5. The answer 1110 is −2 in two’s complement.'],
    reads: [['A and B', m => m.num('s:S4 s:S5 s:S6 s:S7') + (m.num('m:C') ? ' − ' : ' + ') + m.num('s:S0 s:S1 s:S2 s:S3'), null, ''], ['Result', m => m.num('l:D0 l:D1 l:D2 l:D3'), (v, c) => { const a = c('s').b >> 4, b = c('s').b & 15; return (c('m').on ? a - b : a + b) & 15 }, '', 0], ['Carry', m => m.num('l:D4'), (v, c) => { const a = c('s').b >> 4, b = c('s').b & 15; return c('m').on ? a >= b ? 1 : 0 : a + b >> 4 }, '', 0]],
    why: 'To subtract, a computer flips every bit of B and adds 1. The XOR gates do the flipping when the switch is on, and the same switch feeds in the extra 1 as a carry.', eq: 'A − B = A + B′ + 1'
  },
  {
    id: 'alu', s: 'Computer', title: 'The 74181 ALU', about: 'The first processor core on a chip.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x53 }], t: ['lsw', null, { b: 0b011001 }], l: 'lled', u: 'ls181' }, nets: ['b:+ s:VCC t:VCC u:VCC', 'b:− s:GND t:GND l:GND u:GND', ...range(4).flatMap(i => [`s:S${i + 4} u:A${i}`, `s:S${i} u:B${i}`, `t:S${i} u:S${i}`, `u:F${i} l:D${i}`]), 't:S5 u:M', 't:S4 u:CN', 'u:CN4 l:D4', 'u:A=B l:D5'], at: { b: [20, 30], s: [29, 30], t: [43, 30], l: [57, 30] },
    do: ['The {t|second switch board} picks the operation. 01 1001 is A plus B.', 'Set it to 00 0110 for A minus B.', 'Turn S5 on for logic: 10 1011 is A AND B, 10 1110 is OR, 10 0110 is XOR.'],
    reads: [['Operation', m => { const c = m.num('t:S0 t:S1 t:S2 t:S3 t:S4 t:S5'); return c & 32 ? ['NOT A', 'A NOR B', '(NOT A) AND B', '0', 'A NAND B', 'NOT B', 'A XOR B', 'A AND (NOT B)', '(NOT A) OR B', 'A XNOR B', 'B', 'A AND B', '1', 'A OR (NOT B)', 'A OR B', 'A'][c & 15] : ({ 25: 'A + B', 9: 'A + B + 1', 6: 'A − B', 22: 'A − B − 1', 16: 'A', 0: 'A + 1', 28: 'A + A', 31: 'A − 1' })[c & 31] || 'a mixed one' }, null, ''], ['A, B', m => m.num('s:S4 s:S5 s:S6 s:S7') + ', ' + m.num('s:S0 s:S1 s:S2 s:S3'), null, ''], ['Result', m => m.num('l:D0 l:D1 l:D2 l:D3'), (v, c) => { const a = c('s').b >> 4, b = c('s').b & 15, k = c('t').b & 63; return ({ 25: a + b, 9: a + b + 1, 6: a - b, 22: a - b - 1, 43: a & b, 46: a | b, 38: a ^ b })[k & 32 ? k & 47 : k] & 15 || 0 }, '', 0]],
    why: 'An arithmetic logic unit takes two numbers and a code for what to do. Your processor has the same thing inside, only wider. Minicomputers of the 1970s were built around this very chip.', eq: 'F = operation[S3 S2 S1 S0, M, Cn](A, B)'
  },
  {
    id: 'register', s: 'Computer', title: 'A 4-bit register', about: 'Hold a number until you need it.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x0A }], l: 'lled', k: ['pulser', null, { f: 1 }], u: 'hc173' }, nets: ['b:+ s:VCC k:VCC u:VCC', 'b:− s:GND l:GND k:GND u:GND u:M u:N u:G2 u:CLR', ...range(4).flatMap(i => [`s:S${i} u:D${i}`, `u:Q${i} l:D${i}`]), 's:S7 u:G1 l:D6', 'k:CLK u:CLK l:D7'], names: { 7: 'Clock', 6: 'Hold', 0: 'Q0', 1: 'Q1', 2: 'Q2', 3: 'Q3' }, show: ['logic'],
    do: ['Change the right four switches. The lights follow at the next clock.', 'Turn S7 on. The register now ignores the switches.', 'Compare it with the flip-flop: it is four of them with one clock.'],
    reads: [['Switches', m => m.num('s:S0 s:S1 s:S2 s:S3'), (v, c) => c('s').b & 15, '', 0], ['Register', m => m.num('l:D0 l:D1 l:D2 l:D3'), (v, c) => c('s').b & 128 ? null : c('s').b & 15, '', 0]],
    why: 'A processor keeps the numbers it is working on in registers. The enable input matters as much as the clock: it decides who listens this time.', eq: 'Q(next) = enable ? D : Q'
  },
  {
    id: 'bus', s: 'Computer', title: 'Sharing a bus', about: 'Two registers, one set of wires.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x23 }], l: 'lled', k: ['pulser', null, { f: 2 }], x: 'hc173', y: 'hc173', n: ['ic', '7404'] }, boards: 2, nets: ['b:+ s:VCC k:VCC x:VCC y:VCC n:14', 'b:− s:GND l:GND k:GND x:GND y:GND n:7 x:CLR y:CLR x:G2 y:G2 x:N y:N', ...range(4).flatMap(i => [`s:S${i} x:D${i} y:D${i}`, `x:Q${i} y:Q${i} l:D${i}`]), 's:S4 x:G1', 's:S5 y:G1', 's:S6 x:M n:1', 'n:2 y:M', 'k:CLK x:CLK y:CLK l:D7'],
    do: ['S4 and S5 are “don’t load” for X and Y. Turn S5 off and S4 on, then set a number: only Y takes it.', 'Turn both on, so both hold. Flip S6 to choose which one shows.', 'Imagine both driving the wires at once. One pulls up, one pulls down, and that is a short.'],
    reads: [['On the bus', m => m.num('l:D0 l:D1 l:D2 l:D3'), null, ''], ['Driven by', m => m.num('s:S6') ? 'Y' : 'X', null, '']],
    why: 'Three-state outputs can let go of a wire completely. Many registers can then share the same few wires, as long as only one speaks at a time. A computer’s bus is exactly that.', eq: 'Output: 0, 1 or not connected (Z)'
  },
  {
    id: 'ram', s: 'Computer', title: 'Memory', about: 'Write a number, find it again.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0x25 }], l: 'lled', u: 'ls189', w: 'btn', r: ['res', 10000] }, nets: ['b:+ s:VCC u:VCC r:1', 'b:− s:GND l:GND u:GND u:CS w:R1', 'w:L1 r:2 u:WE', ...range(4).flatMap(i => [`s:S${i + 4} u:A${i}`, `s:S${i} u:D${i + 1}`, `u:O${i + 1} l:D${i}`])],
    do: ['The left four switches are the address, the right four the data. Press the {w|button} to write.', 'Write 1 at address 0, 2 at address 1 and 3 at address 2, then go back and read them.', 'Turn the power off and on. Everything is gone.'],
    reads: [['Address', m => m.num('s:S4 s:S5 s:S6 s:S7'), (v, c) => c('s').b >> 4, '', 0], ['Stored there', m => m.num('l:D0 l:D1 l:D2 l:D3'), null, '']],
    why: 'Inside are 16 rows of four latches and a decoder that opens one row. The address picks the row, and WE decides between writing and reading. This kind of memory forgets without power.', eq: '4 address bits = 2⁴ = 16 places'
  },
  {
    id: 'accumulator', s: 'Computer', title: 'Accumulator', about: 'A register that keeps adding.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 3 }], l: 'lled', k: ['pulser', null, { f: 1 }], u: 'hc283', a: 'hc173' }, nets: ['b:+ s:VCC k:VCC u:VCC a:VCC', 'b:− s:GND l:GND k:GND u:GND a:GND u:C0 a:M a:N a:G1 a:G2', 's:S7 a:CLR', ...range(4).flatMap(i => [`s:S${i} u:B${i + 1}`, `u:S${i + 1} a:D${i}`, `a:Q${i} u:A${i + 1} l:D${i}`]), 'k:CLK a:CLK l:D7', 'u:C4 l:D4'], names: { 7: 'Clock', 0: 'Q0', 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Carry' }, show: ['logic'],
    do: ['It adds the number on the switches at every clock: 3, 6, 9, 12, 15, 2…', 'Set the switches to 1. You have built a counter.', 'Set them to 15. Adding 15 is the same as taking away 1.'],
    reads: [['Adds each time', m => m.num('s:S0 s:S1 s:S2 s:S3'), (v, c) => c('s').b & 15, '', 0], ['Total', m => m.num('l:D0 l:D1 l:D2 l:D3'), null, '']],
    why: 'The adder’s answer goes into the register, and the register’s output goes back into the adder. That loop, with a clock to keep it orderly, is how a processor works through a sum.', eq: 'A(next) = A + B'
  },
  {
    id: 'fetch', s: 'Computer', title: 'Fetching instructions', about: 'A counter walks through a program.', parts: { b: ['bat', 5], k: ['pulser', null, { f: 2 }], p: 'hc161', u: ['rom', null, { data: '48454C4C4F2100000102040810204080' }], l: 'lled', c: 'lled' }, nets: ['b:+ k:VCC p:VCC u:VCC p:CLR p:LOAD p:ENP p:ENT u:WE', 'b:− k:GND p:GND u:GND l:GND c:GND p:A p:B p:C p:D u:CE u:OE u:A4 u:A5 u:A6 u:A7 u:A8 u:A9 u:A10', 'k:CLK p:CLK', ...['QA', 'QB', 'QC', 'QD'].map((q, i) => `p:${q} u:A${i} c:D${i}`), ...range(8).map(i => `u:IO${i} l:D${i}`)], at: { b: [20, 30], k: [29, 30], c: [38, 30], l: [51, 30] },
    do: ['The {c|second lights} show the address, the first ones the byte stored there.', 'Click the {u|ROM}, choose Edit memory, and write your own bytes.', 'The first bytes, 48 45 4C 4C 4F, are ASCII. Look up what they say.'],
    reads: [['Address', m => m.num('c:D0 c:D1 c:D2 c:D3'), null, ''], ['Byte', m => m.num('l:D0 l:D1 l:D2 l:D3 l:D4 l:D5 l:D6 l:D7').toString(16).toUpperCase().padStart(2, '0'), (v, c, m) => romByte(c('u'), m.num('c:D0 c:D1 c:D2 c:D3')).toString(16).toUpperCase().padStart(2, '0'), 'hex', 0], ['As a letter', m => { const n = m.num('l:D0 l:D1 l:D2 l:D3 l:D4 l:D5 l:D6 l:D7'); return n > 32 && n < 127 ? String.fromCharCode(n) : '–' }, null, '']],
    why: 'A program is a list of numbers in memory. The program counter holds the address of the next one and goes up by one each time. This step is called fetch, and every processor does it.', eq: 'instruction = memory[PC],  PC = PC + 1'
  },
  {
    id: 'computer', s: 'Computer', title: 'A 4-bit computer', about: 'Six chips that run your program.', boards: 2, parts: { b: ['bat', 5], k: ['pulser', null, { f: 2 }], l: 'lled', c: 'lled', p: 'hc161', u: ['rom', null, { data: '100321' }], n: ['ic', '7404'], g: ['ic', '7408'], d: 'hc283', a: 'hc173', r: 'btn', q: ['res', 10000] },
    nets: ['b:+ k:VCC p:VCC u:VCC n:14 g:14 d:VCC a:VCC p:ENP p:ENT u:WE r:L1', 'b:− k:GND l:GND c:GND p:GND u:GND n:7 g:7 d:GND a:GND u:CE u:OE u:A4 u:A5 u:A6 u:A7 u:A8 u:A9 u:A10 d:C0 a:M a:N a:G2 q:2', 'k:CLK p:CLK a:CLK', 'r:R1 q:1 a:CLR n:1', 'n:2 p:CLR', 'p:QA u:A0 c:D0', 'p:QB u:A1 c:D1', 'p:QC u:A2 c:D2', 'p:QD u:A3 c:D3', 'u:IO0 p:A d:B1', 'u:IO1 p:B d:B2', 'u:IO2 p:C d:B3', 'u:IO3 p:D d:B4', 'u:IO4 n:3 c:D4', 'n:4 g:2 g:5 g:10 g:13', 'u:IO5 n:5 a:G1 c:D5', 'n:6 p:LOAD', 'a:Q0 g:1 l:D0', 'a:Q1 g:4 l:D1', 'a:Q2 g:9 l:D2', 'a:Q3 g:12 l:D3', 'g:3 d:A1', 'g:6 d:A2', 'g:8 d:A3', 'g:11 d:A4', 'd:S1 a:D0', 'd:S2 a:D1', 'd:S3 a:D2', 'd:S4 a:D3'],
    do: ['The program is LOAD 0, ADD 3, JUMP 1. Watch A go 0, 3, 6, 9, 12, 15, 2…', 'Click the {u|ROM} and choose Edit memory. 0n adds n, 1n loads n, 2n jumps to address n.', 'Write a program that counts down: 1F, 0F, 21. Then press the {r|reset button}.'],
    reads: [['Address (PC)', m => m.num('c:D0 c:D1 c:D2 c:D3'), null, ''], ['Instruction', m => { const v = romByte(m.c('u'), m.num('c:D0 c:D1 c:D2 c:D3')), n = v & 15; return v & 32 ? 'JUMP ' + n : v & 16 ? 'LOAD ' + n : 'ADD ' + n }, null, ''], ['Register A', m => m.num('l:D0 l:D1 l:D2 l:D3'), null, '']],
    why: 'The counter fetches an instruction from the ROM. Its low half is a number, its high half two control bits. The adder adds the number to A, or to 0 for LOAD, and the register keeps the answer. JUMP loads the counter instead. Everything a big processor does grew out of this.', eq: 'fetch → decode → execute → repeat'
  },

  /* ---------- More electronics: sound and timing ---------- */
  {
    id: 'audioamp', s: 'Electronics', title: 'Audio amplifier', about: 'An LM386 drives a speaker.', parts: { b: ['bat', 9], g: ['gen', null, { f: 500, a: .05 }], u: 'lm386', c: ['cap', 220], ls: 'spk' }, nets: ['b:+ u:VS', 'b:− g:GND u:GND u:IN− ls:−', 'g:OUT u:IN+', 'u:OUT c:+', 'c:− ls:+'], pr: ['ls:+', 'ls:−', 'g:OUT'], show: ['scope'],
    do: ['Turn on the sound of your computer. The {ls|speaker} plays the tone of the {g|signal generator}.', 'Raise the generator’s peak to 500 mV. The tops are cut off, and the sound gets harsh.', 'Remove the {c|capacitor} and wire OUT straight to the speaker. 4.5 V of DC now runs through it all the time.'],
    reads: [['Speaker, peak', m => m.pp() / 2, (v, c) => Math.min(4.4, c('g').a * 20) * 8 / 9.4, 'V', 6], ['Tone', m => m.hz(), (v, c) => c('g').f, 'Hz', 2], ['DC at the output pin', m => m.V('u:OUT', 'b:−'), () => 4.5, 'V', 25]],
    why: 'The chip makes the input 20 times bigger and can push the current an 8 Ω speaker needs. Its output rests at half the supply so it can swing both ways. The capacitor blocks that half and passes only the sound.', eq: 'Vout = 20 × Vin'
  },
  {
    id: 'astable', s: 'Electronics', title: '555 oscillator', about: 'The chip in a million blinkers.', parts: { b: ['bat', 5], t: 'ne555', r1: ['res', 10000], r2: ['res', 10000], c: ['ccap', 100], k: ['ccap', 10] }, nets: ['b:+ t:VCC t:RST r1:1', 'b:− t:GND c:2 k:2', 'r1:2 t:DIS r2:1', 'r2:2 t:THR t:TRIG c:1', 't:CTL k:1'], pr: ['t:OUT', 'b:−', 'c:1'], td: 1, show: ['scope'],
    do: ['The second line is the {c|capacitor}. It moves between 1.67 V and 3.33 V, a third and two thirds of 5 V.', 'Change {r2|R2} to 47 kΩ. It gets slower.', 'Make {r1|R1} 1 kΩ. The HIGH and LOW times become almost equal.'],
    reads: [['Frequency', m => m.hz(), v => 1e9 / (LN(2) * (v('r1') + 2 * v('r2')) * v('c')), 'Hz', 4], ['Share of time HIGH', m => { const d = m.avg(), h = m.max(); return d / h * 100 }, v => (v('r1') + v('r2')) / (v('r1') + 2 * v('r2')) * 100, '%', 6]],
    why: 'The capacitor fills through both resistors until it reaches two thirds of the supply. Then the chip empties it through R2 alone, down to one third, and it starts again. Filling takes longer than emptying, so it is HIGH for more than half of the time.', eq: 'f = 1.44 ÷ ((R1 + 2 × R2) × C)'
  },
  {
    id: 'oneshot', s: 'Electronics', title: '555 one-shot', about: 'One press, one pulse of an exact length.', parts: { b: ['bat', 5], t: 'ne555', r1: ['res', 100000], c: ['cap', 10], r2: ['res', 10000], s: 'btn', r3: ['res', 330], d: ['led', 'green'] }, nets: ['b:+ t:VCC t:RST r1:1 r2:1', 'b:− t:GND c:− s:R1 d:−', 'r1:2 t:DIS t:THR c:+', 'r2:2 t:TRIG s:L1', 't:OUT r3:1', 'r3:2 d:+'], pr: ['c:+', 'b:−', 't:OUT'], td: 200, show: ['scope'],
    do: ['Tap the {s|button}. The light stays on for about a second, however short the tap was.', 'Change the {c|capacitor} to 100 µF. Now it is about 11 seconds.', 'Tap again while the light is on. Nothing changes, because the timer is already running.'],
    reads: [['Voltage on the capacitor', m => m.V('c:+', 'b:−'), null, 'V'], ['The light', m => m.V('t:OUT', 'b:−') > 2 ? 'on' : 'off', null, '']],
    why: 'A LOW on TRIG starts the pulse and lets the capacitor fill through R1. When it reaches two thirds of the supply, the chip ends the pulse and empties the capacitor. Only R1 and C set the time.', eq: 't = 1.1 × R1 × C'
  },

  /* ---------- Microcontrollers ---------- */
  {
    id: 'gpio', s: 'Micro', title: 'Digital pins', about: 'Count button presses in binary on four LEDs.', parts: { u: 'uno', s: 'btn', ...Object.fromEntries(range(4).flatMap(i => [['r' + i, ['res', 330]], ['d' + i, ['led', ['red', 'yellow', 'green', 'blue'][i]]]])) }, nets: ['u:D2 s:L1', 'u:GND1 s:R1 d0:− d1:− d2:− d3:−', ...range(4).flatMap(i => [`u:D${8 + i} r${i}:1`, `r${i}:2 d${i}:+`])], pr: ['u:D2', 'u:GND1'],
    code: `// Counts how often the button is pressed, and shows it in binary\nconst int button = 2;\nint count = 0;\nbool before = HIGH;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(button, INPUT_PULLUP);  // HIGH until it is pressed\n  for (int pin = 8; pin <= 11; pin++) pinMode(pin, OUTPUT);\n}\n\nvoid loop() {\n  bool now = digitalRead(button);\n  if (before == HIGH && now == LOW) {  // it was just pressed\n    count = (count + 1) % 16;\n    Serial.println(count);\n    for (int i = 0; i < 4; i++) digitalWrite(8 + i, bitRead(count, i));\n  }\n  before = now;\n  delay(20);  // a real button bounces for a few milliseconds\n}\n`,
    do: ['Press the {s|button} a few times and read the LEDs. {d0|Red} is worth 1, {d1|yellow} 2, {d2|green} 4 and {d3|blue} 8.', 'In the Code tab, change % 16 to % 10. Now it goes back to 0 after 9.', 'Remove the delay(20). Here it still works, but a real button would count some presses twice.'],
    reads: [['Voltage at the button pin', m => m.V('u:D2', 'u:GND1'), null, 'V'], ['Number on the LEDs', m => m.num('u:D8 u:D9 u:D10 u:D11'), (v, c, m) => m.said() ?? 0, '', 0, .1]],
    why: 'INPUT_PULLUP connects the pin to 5 V through a resistor inside the chip, so it reads HIGH until the button pulls it to GND. The sketch counts only the moment it changes. Otherwise it would count thousands of times during one press.', eq: 'pressed = LOW'
  },
  {
    id: 'adc', s: 'Micro', title: 'Reading a voltage', about: 'analogRead() turns volts into a number.', parts: { u: 'uno', p: ['pot', 10000, { pos: 40 }] }, nets: ['u:5V p:1', 'u:GND1 p:2', 'u:A0 p:W'], pr: ['u:A0', 'u:GND1'],
    code: `void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int reading = analogRead(A0);          // 0 to 1023\n  float volts = reading * 5.0 / 1023;\n  Serial.print(volts);\n  Serial.print(" V is the number ");\n  Serial.println(reading);\n  delay(200);\n}\n`,
    do: ['Turn the {p|potentiometer} and watch both readings.', 'Find the smallest change it can see. One step of the number is about 5 mV.', 'Open the Plot tab under the code, then turn the knob back and forth.'],
    reads: [['Voltage at A0', m => m.V('u:A0', 'u:GND1'), (v, c) => 5 * c('p').pos / 100, 'V', 1], ['Number in the sketch', m => m.said(), (v, c) => 1023 * c('p').pos / 100, '', 1, 2]],
    why: 'The Uno compares the pin with fractions of 5 V: first a half, then a quarter, and so on, ten times. That gives ten bits, so 1024 different numbers. It can’t see anything smaller than one step.', eq: 'number = V ÷ 5 × 1023'
  },
  {
    id: 'pwmfilter', s: 'Micro', title: 'PWM and a filter', about: 'Turn fast pulses into a steady voltage.', parts: { u: 'uno', p: ['pot', 10000, { pos: 60 }], r: ['res', 10000], c: ['ccap', 1000] }, nets: ['u:5V p:1', 'u:GND1 p:2 c:2', 'u:A0 p:W', 'u:D9 r:1', 'r:2 c:1'], pr: ['c:1', 'u:GND1', 'u:D9'], td: 1, show: ['scope'],
    code: `void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int knob = analogRead(A0);   // 0 to 1023\n  analogWrite(9, knob / 4);    // 0 to 255\n  delay(20);\n}\n`,
    do: ['Turn the {p|knob}. The pulses at pin 9 get wider, and the smooth voltage follows.', 'Change the {c|capacitor} to 100 nF. The ripple gets much bigger.', 'Change {r|R1} to 100 kΩ. It is very smooth now, but slow to follow the knob.'],
    reads: [['Smooth voltage', m => m.avg(), (v, c) => 5 * Math.floor(1023 * c('p').pos / 400) / 255, 'V', 2], ['Ripple, top to bottom', m => m.pp(), (v, c) => { const d = c('p').pos / 100, t = v('r') * v('c') * 1e-6, T = 2.04, a = Math.exp(-d * T / t), b = Math.exp(-(1 - d) * T / t); return 5 * (1 - a) * (1 - b) / (1 - a * b) }, 'V', 6]],
    why: 'The Uno can only make 0 V or 5 V, but it can switch 490 times a second. The capacitor can’t follow that fast, so it settles at the average: the share of time that the pin is HIGH.', eq: 'V = 5 × duty'
  },
  {
    id: 'r2rdac', s: 'Micro', title: 'Build a DAC', about: 'Four pins and eight resistors make 16 voltages.', parts: { u: 'uno', r1: ['res', 20000], r2: ['res', 20000], r3: ['res', 20000], r4: ['res', 20000], r5: ['res', 20000], a1: ['res', 10000], a2: ['res', 10000], a3: ['res', 10000] }, nets: ['u:GND1 r1:2', 'r1:1 r2:1 a1:1', 'u:D8 r2:2', 'a1:2 r3:1 a2:1', 'u:D9 r3:2', 'a2:2 r4:1 a3:1', 'u:D10 r4:2', 'a3:2 r5:1', 'u:D11 r5:2'], pr: ['r5:1', 'u:GND1'], td: 2, show: ['scope'],
    code: `// Counts from 0 to 15 on pins 8 to 11. The resistors turn the number into a voltage\nvoid setup() {\n  for (int pin = 8; pin <= 11; pin++) pinMode(pin, OUTPUT);\n}\n\nvoid output(int number) {\n  for (int i = 0; i < 4; i++) digitalWrite(8 + i, bitRead(number, i));\n}\n\nvoid loop() {\n  for (int n = 0; n < 16; n++) {\n    output(n);\n    delayMicroseconds(500);\n  }\n}\n`,
    do: ['Count the steps on the scope. There are 16, one for each number.', 'Change {r5|R5}, the resistor of the highest bit, to 22 kΩ. The steps are no longer equal.', 'In the code, use output(8 + 7 * sin(n * TWO_PI / 16)) to draw a sine wave.'],
    reads: [['Highest voltage', m => m.max(), () => 5 * 15 / 16, 'V', 2], ['Size of one step', m => m.pp() / 15 * 1e3, () => 5000 / 16, 'mV', 3]],
    why: 'Seen from any corner of this ladder, the resistance to each side is the same. So the voltage of each pin is halved at every corner it passes. The highest bit adds 2.5 V, the next 1.25 V, then 0.63 V and 0.31 V.', eq: 'V = 5 × number ÷ 16'
  },
  {
    id: 'interrupt', s: 'Micro', title: 'Interrupts', about: 'Count pulses while doing something else.', parts: { u: 'uno', k: ['pulser', null, { f: 50 }] }, nets: ['u:5V k:VCC', 'u:GND1 k:GND', 'u:D2 k:CLK'], pr: ['u:D2', 'u:GND1'], td: 10, show: ['scope'], warm: 2600,
    code: `volatile int pulses = 0;  // volatile: it can change at any moment\n\nvoid pulse() {\n  pulses++;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(2, INPUT);\n  attachInterrupt(digitalPinToInterrupt(2), pulse, RISING);\n}\n\nvoid loop() {\n  delay(1000);         // busy, but no pulse is missed\n  noInterrupts();\n  int count = pulses;\n  pulses = 0;\n  interrupts();\n  Serial.println(count);\n}\n`,
    do: ['The sketch waits a whole second, and still counts every pulse of the {k|clock}.', 'Set the clock to 100 Hz. After the next second the count follows.', 'Change RISING to CHANGE. Now it counts both edges, twice as many.'],
    reads: [['Pulses in one second', m => m.said(), (v, c) => c('k').f, '', 3, 1.1]],
    why: 'An interrupt makes the processor stop, run one short function and carry on where it was. It is how a keyboard, a wheel sensor or a network card gets attention. Without it, the sketch would have to look at the pin all the time.', eq: 'Pins 2 and 3 have interrupts on an Uno'
  },
  {
    id: 'freqmeter', s: 'Micro', title: 'Measuring time', about: 'pulseIn() makes a frequency meter.', parts: { u: 'uno', t: 'ne555', r1: ['res', 10000], r2: ['res', 47000], c: ['ccap', 10] }, nets: ['u:5V t:VCC t:RST r1:1', 'u:GND1 t:GND c:2', 'r1:2 t:DIS r2:1', 'r2:2 t:THR t:TRIG c:1', 't:OUT u:D7'], pr: ['u:D7', 'u:GND1', 'c:1'], td: .2, split: 1, show: ['scope'],
    code: `void setup() {\n  Serial.begin(9600);\n  pinMode(7, INPUT);\n}\n\nvoid loop() {\n  long high = pulseIn(7, HIGH);  // microseconds\n  long low = pulseIn(7, LOW);\n  if (high + low > 0) Serial.println(1000000.0 / (high + low));\n  delay(100);\n}\n`,
    do: ['The 555 is the signal, the Uno the meter. Compare its number with the scope.', 'Change {r2|R2} to 22 kΩ. It gets faster, and the sketch follows.', 'Change the {c|capacitor} to 1 nF. The pulses are now so short that a few microseconds of error matter.'],
    reads: [['Frequency on the scope', m => m.hz(), v => 1e9 / (LN(2) * (v('r1') + 2 * v('r2')) * v('c')), 'Hz', 4], ['Frequency in the sketch', m => m.said(), (v, c, m) => m.hz(), 'Hz', 4]],
    why: 'pulseIn() waits for a pulse to start and counts microseconds until it ends. One HIGH and one LOW together make a full wave, and one divided by that time is the frequency. The distance sensor works the same way.', eq: 'f = 1 ÷ (tHIGH + tLOW)'
  },
  {
    id: 'mux7', s: 'Micro', title: 'Two digits, seven wires', about: 'Show a number by switching faster than the eye.', boards: 2, parts: { u: 'uno', x: 'seg', y: 'seg', ...Object.fromEntries([...'abcdefg'].map((k, i) => ['r' + k, ['res', 330]])), q1: 'npn', q2: 'npn', b1: ['res', 1000], b2: ['res', 1000] }, nets: [...[...'abcdefg'].flatMap((k, i) => [`u:D${2 + i} r${k}:1`, `r${k}:2 x:${k} y:${k}`]), 'u:D10 b1:1', 'b1:2 q1:B', 'x:K1 q1:C', 'u:D11 b2:1', 'b2:2 q2:B', 'y:K1 q2:C', 'u:GND1 q1:E q2:E'], pr: ['u:D10', 'u:GND1', 'u:D11'], td: 5, split: 1, show: ['scope'],
    code: `// Counts seconds. Only one digit is on at a time, but they take turns so fast that you see both\nconst byte shape[] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};\nconst int tens = 10, ones = 11;\n\nvoid setup() {\n  for (int pin = 2; pin <= 8; pin++) pinMode(pin, OUTPUT);\n  pinMode(tens, OUTPUT);\n  pinMode(ones, OUTPUT);\n}\n\nvoid show(int digit, int number) {\n  digitalWrite(tens, LOW);  // both off while the segments change\n  digitalWrite(ones, LOW);\n  for (int i = 0; i < 7; i++) digitalWrite(2 + i, bitRead(shape[number], i));\n  digitalWrite(digit, HIGH);\n  delay(5);\n}\n\nvoid loop() {\n  int seconds = millis() / 1000 % 100;\n  show(tens, seconds / 10);\n  show(ones, seconds % 10);\n}\n`,
    do: ['The scope shows the turns: one pin is HIGH while the other is LOW.', 'Change delay(5) to delay(200). Now you can see how it really works.', 'Remove the line that turns both off. On a real display you would see a faint ghost of the other digit.'],
    reads: [['Each digit is on for', m => m.avg() / m.max() * 100, () => 50, '%', 4], ['Turns in a second', m => m.hz(), () => 1000 / 10.2, '', 4]],
    why: 'Both digits share the seven segment pins. A transistor connects only one of them to GND at a time. Above about 50 turns a second your eye sees a steady number. Clocks and calculators save a lot of wires this way.', eq: '2 digits: 9 pins instead of 14'
  },
  {
    id: 'uart', s: 'Micro', title: 'A letter on one wire', about: 'See the bits of serial communication.', parts: { u: 'uno', r: ['res', 330], d: ['led', 'yellow'] }, nets: ['u:D4 r:1', 'r:2 d:+', 'd:− u:GND1'], pr: ['u:D4', 'u:GND1'], td: 1, show: ['scope'], trig: { fall: 9 }, win: 60,
    code: `// Sends one letter by hand, the way Serial.print() does it\nconst int tx = 4;\nconst int baud = 1200;           // bits in a second\nconst int bitTime = 1000000 / baud;\nchar letter = 'A';\n\nvoid setup() {\n  digitalWrite(tx, HIGH);        // a quiet line is HIGH\n  pinMode(tx, OUTPUT);\n}\n\nvoid sendBit(bool b) {\n  digitalWrite(tx, b);\n  delayMicroseconds(bitTime - 6);\n}\n\nvoid loop() {\n  sendBit(LOW);                  // start bit\n  for (int i = 0; i < 8; i++) sendBit(bitRead(letter, i));\n  sendBit(HIGH);                 // stop bit\n  delay(20);\n}\n`,
    do: ['Read the scope from left to right: a LOW start bit, then eight bits. A is 65, or 01000001, sent with the last bit first.', 'Change the letter to U. Its bits take turns, 01010101.', 'Change baud to 2400. Everything is twice as fast.'],
    reads: [['Shortest pulse', m => m.narrow(), () => 1e6 / 1200, 'µs', 2], ['The letter on the wire', m => m.letter(1200) ?? '–', () => 'A', '']],
    why: 'There is no clock wire. The receiver knows the speed, waits for the start bit and then looks at the wire in the middle of each bit. That is why both sides need the same baud rate, and why the wrong one gives strange characters.', eq: 'bit time = 1 ÷ baud'
  },
  {
    id: 'spi', s: 'Micro', title: 'SPI', about: 'Read a voltage with an extra chip.', parts: { u: 'uno', c: 'mcp3008', p: ['pot', 10000, { pos: 30 }] }, nets: ['u:5V c:VDD c:VREF p:1', 'u:GND1 c:DGND c:AGND p:2', 'p:W c:CH0', 'u:D13 c:CLK', 'u:D11 c:DIN', 'u:D12 c:DOUT', 'u:D10 c:CS'], pr: ['c:CLK', 'u:GND1', 'c:DOUT'], td: .01, split: 1, show: ['scope'], trig: { rise: 1 },
    code: `#include <SPI.h>\n\nconst int select = 10;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(select, OUTPUT);\n  digitalWrite(select, HIGH);\n  SPI.begin();\n}\n\nint readChannel(int channel) {\n  digitalWrite(select, LOW);              // wake the chip\n  SPI.transfer(1);                        // start\n  int high = SPI.transfer((8 + channel) << 4);\n  int low = SPI.transfer(0);\n  digitalWrite(select, HIGH);\n  return (high & 3) << 8 | low;           // put the 10 bits together\n}\n\nvoid loop() {\n  Serial.println(readChannel(0));\n  delay(3);\n}\n`,
    do: ['Turn the {p|knob}. The answer on the second line changes, and so does the number.', 'Count the clock pulses. There are 24, which is three bytes.', 'Read channel 1 instead. Nothing is connected there, so it gives 0.'],
    reads: [['Voltage at CH0', m => m.V('c:CH0', 'u:GND1'), (v, c) => 5 * c('p').pos / 100, 'V', 1], ['Number in the sketch', m => m.said(), (v, c) => 1024 * c('p').pos / 100, '', 1, 2]],
    why: 'SPI has a clock wire. With each pulse one bit goes out and one comes in, so it can be very fast. Each chip needs its own select wire, and the chip with a LOW one listens.', eq: 'Clock, out, in, and a select wire for each chip'
  },
  {
    id: 'i2c', s: 'Micro', title: 'I2C', about: 'Two chips on the same two wires make a wave.', parts: { u: 'uno', e: 'eeprom', a: 'dac' }, nets: ['u:5V e:VCC a:VCC', 'u:GND1 e:VSS e:A0 e:A1 e:A2 e:WP a:GND', 'u:A4 e:SDA a:SDA', 'u:A5 e:SCL a:SCL'], pr: ['a:OUT', 'u:GND1'], td: 10, show: ['scope'], warm: 700, win: 100,
    code: `#include <Wire.h>\n\nconst int memory = 0x50, dac = 0x60;  // every chip has an address\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();\n  int found = 0;\n  for (int a = 1; a < 127; a++) {       // ask every address\n    Wire.beginTransmission(a);\n    if (Wire.endTransmission() == 0) found++;\n  }\n  Serial.print("Chips found: ");\n  Serial.println(found);\n\n  for (int i = 0; i < 32; i++) {        // write a sine wave into the memory\n    Wire.beginTransmission(memory);\n    Wire.write(0);\n    Wire.write(i);\n    Wire.write(int(128 + 120 * sin(i * TWO_PI / 32)));\n    Wire.endTransmission();\n    delay(6);                           // the memory needs 5 ms to save\n  }\n}\n\nvoid loop() {\n  for (int i = 0; i < 32; i++) {        // read it back and play it\n    Wire.beginTransmission(memory);\n    Wire.write(0);\n    Wire.write(i);\n    Wire.endTransmission();\n    Wire.requestFrom(memory, 1);\n    byte v = Wire.read();\n    Wire.beginTransmission(dac);\n    Wire.write(v >> 4);                 // 12 bits, in two bytes\n    Wire.write(v << 4);\n    Wire.endTransmission();\n  }\n}\n`,
    do: ['Look at the wiring. The {e|memory} and the {a|DAC} share SDA and SCL.', 'Move the wire from the memory’s SDA to another hole. The sketch finds only one chip after you run it again.', 'Change the formula to i * 7. The wave becomes a ramp.'],
    reads: [['Chips found', m => m.said(), () => 2, '', 0], ['Highest voltage', m => m.max(), () => 5 * 248 * 16 / 4096, 'V', 2], ['Lowest voltage', m => m.min(), () => 5 * 8 * 16 / 4096, 'V', 12]],
    why: 'Every message starts with an address, and only the chip with that address answers. So a hundred chips can share two wires. It is slower than SPI: one byte takes about 90 µs here.', eq: 'SDA for data, SCL for the clock'
  },
  {
    id: 'hbridge', s: 'Micro', title: 'Speed and direction', about: 'Drive a motor both ways with an L293D.', parts: { u: 'uno', d: 'l293d', p: ['pot', 10000, { pos: 80 }], b: ['bat', 9], m: 'motor' }, nets: ['u:5V d:VCC p:1', 'u:GND1 d:GND d:GND2 d:GND3 d:GND4 p:2 b:−', 'u:A0 p:W', 'u:D9 d:EN1', 'u:D7 d:IN1', 'u:D8 d:IN2', 'b:+ d:VS', 'd:OUT1 m:+', 'd:OUT2 m:−'], pr: ['m:+', 'm:−'], td: .5, show: ['scope'], warm: 300,
    code: `const int enable = 9, forward = 7, backward = 8;\n\nvoid setup() {\n  pinMode(enable, OUTPUT);\n  pinMode(forward, OUTPUT);\n  pinMode(backward, OUTPUT);\n}\n\nvoid loop() {\n  int speed = map(analogRead(A0), 0, 1023, -255, 255);\n  digitalWrite(forward, speed > 0);\n  digitalWrite(backward, speed < 0);\n  analogWrite(enable, abs(speed));\n  delay(20);\n}\n`,
    do: ['Slide the {p|knob} from one end to the other. The {m|motor} slows down, stops in the middle and turns the other way.', 'Look at the scope with the knob at 25%. The pulses point down.', 'Make both direction pins HIGH in the code. Both ends of the motor are now joined, which brakes it.'],
    reads: [['Average motor voltage', m => m.avg(), (v, c) => { const s = Math.trunc((c('p').pos / 100 * 1023) * 510 / 1023) - 255; return 5.75 * s / 255 }, 'V', 5, .06], ['Motor current', m => m.avg() / 25 * 1e3, null, 'mA']],
    why: 'Four switches in the shape of an H let current through the motor either way. The enable pin turns them on and off quickly, and the motor feels the average. Of the 9 V, about 2.5 V is lost in the chip.', eq: 'V = duty × (Vbattery − 2.5)'
  },
  {
    id: 'bigload', s: 'Micro', title: 'Driving a big load', about: 'Dim a 12 V lamp with a 5 V pin.', parts: { u: 'uno', d: 'uln2003', p: ['pot', 10000, { pos: 70 }], la: ['bulb', 12], r: ['res', 1000], b: ['bat', 12] }, nets: ['u:5V p:1', 'u:GND1 p:2 d:GND b:−', 'u:A0 p:W', 'u:D9 r:1', 'r:2 d:IN1', 'b:+ la:1 d:COM', 'la:2 d:OUT1'], pr: ['la:1', 'la:2'], td: .5, show: ['scope'],
    code: `void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(9, analogRead(A0) / 4);\n  delay(20);\n}\n`,
    do: ['Turn the {p|knob}. The {la|lamp} gets brighter.', 'Compare the two currents. The pin gives about 1 mA, and the lamp takes about 100 mA.', 'Use a second channel for another lamp: D10 to IN2, and OUT2 to the lamp.'],
    reads: [['Average lamp voltage', m => m.avg(), (v, c) => 11.57 * Math.floor(1023 * c('p').pos / 400) / 255, 'V', 3], ['Lamp current', m => m.mA('la'), (v, c) => 96.4 * Math.floor(1023 * c('p').pos / 400) / 255, 'mA', 4], ['Current from the pin', m => m.mA('r'), (v, c) => 1.0 * Math.floor(1023 * c('p').pos / 400) / 255, 'mA', 6]],
    why: 'An Uno pin can give 20 mA at 5 V. The chip’s transistor lets that small current switch a large one from another supply. The two supplies share GND, and nothing else.', eq: 'Never connect more than 20 mA to a pin'
  },
  {
    id: 'calculator', s: 'Micro', title: 'Keypad and screen', about: 'A small calculator.', parts: { u: 'uno', k: 'keypad', l: 'lcd' }, nets: [...['R1', 'R2', 'R3', 'R4', 'C1', 'C2', 'C3', 'C4'].map((n, i) => `u:D${9 - i} k:${n}`), 'u:5V l:VCC', 'u:GND1 l:GND', 'u:A4 l:SDA', 'u:A5 l:SCL'], at: { k: [32, 2], l: [32, 26] },
    code: `// Type 12 A 30 # to add. A is +, B is −, C is ×, D is ÷, * clears\n#include <Wire.h>\n#include <Keypad.h>\n#include <LiquidCrystal_I2C.h>\n\nchar keys[4][4] = {\n  {'1', '2', '3', 'A'},\n  {'4', '5', '6', 'B'},\n  {'7', '8', '9', 'C'},\n  {'*', '0', '#', 'D'}\n};\nbyte rows[4] = {9, 8, 7, 6}, cols[4] = {5, 4, 3, 2};\nKeypad pad = Keypad(makeKeymap(keys), rows, cols, 4, 4);\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nlong first = 0, number = 0;\nchar sign = 0;\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.print("Ready");\n}\n\nvoid loop() {\n  char key = pad.getKey();\n  if (!key) return;\n  if (key >= '0' && key <= '9') {\n    number = number * 10 + (key - '0');\n  } else if (key == '*') {\n    first = number = 0;\n    sign = 0;\n  } else if (key == '#') {\n    if (sign == 'A') number = first + number;\n    if (sign == 'B') number = first - number;\n    if (sign == 'C') number = first * number;\n    if (sign == 'D' && number != 0) number = first / number;\n    sign = 0;\n  } else {\n    first = number;\n    number = 0;\n    sign = key;\n  }\n  lcd.clear();\n  if (sign) lcd.print(first);\n  lcd.setCursor(0, 1);\n  lcd.print(number);\n}\n`,
    do: ['Click 1 2 A 3 0 # on the {k|keypad}. The {l|screen} shows 42.', 'Try 7 D 2 #. The answer is 3, because these numbers have no decimals.', 'Change long to float for first and number, and see what happens to 7 D 2 #.'],
    reads: [],
    why: 'Sixteen keys need only eight wires. The library pulls one row LOW at a time and looks at which column follows. It does this so often that it never misses a key.', eq: '4 rows + 4 columns = 16 keys'
  },

  /* ---------- Communications ---------- */
  {
    id: 'mixer', s: 'Comms', title: 'Mixing two tones', about: 'Multiply two waves and get two new ones.', parts: { v: ['lab', null, { v: 12 }], g1: ['gen', null, { f: 10000, a: 5 }], g2: ['gen', null, { f: 2000, a: 5 }], u: 'ad633', r: ['res', 10000] }, nets: ['v:+ u:V+', 'v:− u:V−', 'v:COM g1:GND g2:GND u:X2 u:Y2 u:Z r:2', 'g1:OUT u:X1', 'g2:OUT u:Y1', 'u:W r:1'], pr: ['r:1', 'r:2', 'g2:OUT'], td: .1, trig: 2, spec: [0, 20000], win: 10, show: ['scope', 'spectrum'],
    do: ['The spectrum has peaks at 8 kHz and 12 kHz, and none at 10 kHz or 2 kHz.', 'Change the {g2|second generator} to 5 kHz. The peaks move to 5 and 15 kHz.', 'Give both generators 10 kHz. One new tone is at 20 kHz, and the other at 0 Hz: a steady voltage.'],
    reads: [['Tone at the difference', m => m.tone(Math.abs(m.c('g1').f - m.c('g2').f)), (v, c) => c('g1').a * c('g2').a / 20, 'V', 4], ['Tone at the sum', m => m.tone(m.c('g1').f + m.c('g2').f), (v, c) => c('g1').a * c('g2').a / 20, 'V', 4], ['What is left of the first tone', m => m.tone(m.c('g1').f), () => 0, 'V', 0, .03]],
    why: 'Multiplying two waves gives the sum and the difference of their frequencies. Every radio does this to move a signal up to the frequency of the station, and back down again.', eq: 'cos a × cos b = ½ cos(a − b) + ½ cos(a + b)'
  },
  {
    id: 'am', s: 'Comms', title: 'Amplitude modulation', about: 'Put a message on a carrier wave.', parts: { v: ['lab', null, { v: 12 }], g1: ['gen', null, { f: 10000, a: 5 }], g2: ['gen', null, { f: 500, a: 2.5, o: 5 }], u: 'ad633', r: ['res', 10000] }, nets: ['v:+ u:V+', 'v:− u:V−', 'v:COM g1:GND g2:GND u:X2 u:Y2 u:Z r:2', 'g1:OUT u:X1', 'g2:OUT u:Y1', 'u:W r:1'], pr: ['r:1', 'r:2', 'g2:OUT'], td: .5, trig: 2, spec: [8000, 12000], win: 20, split: 1, show: ['scope', 'spectrum'],
    do: ['The {g2|message} shapes the top and the bottom of the {g1|carrier}. That outline is called the envelope.', 'Raise the message’s peak to 5 V. That is 100%, and the wave just touches zero.', 'Now make it 8 V. The envelope folds over, and a simple radio would sound awful.'],
    reads: [['Modulation', m => { const e = m.env(m.c('g1').f); return e && (e[1] - e[0]) / (e[1] + e[0]) * 100 }, (v, c) => Math.min(100, c('g2').a / c('g2').o * 100), '%', 4], ['Carrier', m => m.tone(m.c('g1').f), (v, c) => c('g1').a * c('g2').o / 10, 'V', 3], ['Each side tone', m => m.tone(m.c('g1').f + m.c('g2').f), (v, c) => c('g1').a * c('g2').a / 20, 'V', 4]],
    why: 'The message needs a steady part, here 5 V, so that the carrier never disappears. In the spectrum the carrier stands in the middle, and the message is in the two side tones, 500 Hz away on each side.', eq: 'v = Vc × (1 + m cos ωm t) × cos ωc t'
  },
  {
    id: 'envelope', s: 'Comms', title: 'AM receiver', about: 'A diode finds the message again.', parts: { v: ['lab', null, { v: 12 }], g1: ['gen', null, { f: 20000, a: 10 }], g2: ['gen', null, { f: 500, a: 2.5, o: 5 }], u: 'ad633', d: ['dio', '1N34A'], r: ['res', 10000], c: ['ccap', 47] }, nets: ['v:+ u:V+', 'v:− u:V−', 'v:COM g1:GND g2:GND u:X2 u:Y2 u:Z r:2 c:2', 'g1:OUT u:X1', 'g2:OUT u:Y1', 'u:W d:A', 'd:K r:1 c:1'], pr: ['c:1', 'c:2', 'd:A'], td: .5, split: 1, show: ['scope'], win: 20,
    do: ['The {d|diode} lets only the tops through, and the {c|capacitor} holds them until the next one.', 'Change the capacitor to 100 nF. It holds too long and can’t follow the message down.', 'Change it to 1 nF. Now the carrier shows through as ripple.'],
    reads: [['Message, peak', m => m.tone(m.c('g2').f), (v, c) => c('g1').a * c('g2').a / 10 * (1 - 5e8 / (c('g1').f * v('r') * v('c'))), 'V', 6], ['Message frequency', m => m.hz(), (v, c) => c('g2').f, 'Hz', 3]],
    why: 'This is the whole receiver of a crystal radio. The capacitor has to be slow for the carrier and fast for the message. A germanium diode is best because it loses the least voltage.', eq: '1/fc << R × C << 1/fm'
  },
  {
    id: 'dsb', s: 'Comms', title: 'Synchronous detector', about: 'Send no carrier, and still get the message.', parts: { v: ['lab', null, { v: 12 }], g1: ['gen', null, { f: 20000, a: 10 }], g2: ['gen', null, { f: 500, a: 5 }], u: 'ad633', w: 'ad633', r: ['res', 1000], c: ['ccap', 100] }, nets: ['v:+ u:V+ w:V+', 'v:− u:V− w:V−', 'v:COM g1:GND g2:GND u:X2 u:Y2 u:Z w:X2 w:Y2 w:Z c:2', 'g1:OUT u:X1 w:Y1', 'g2:OUT u:Y1', 'u:W w:X1', 'w:W r:1', 'r:2 c:1'], pr: ['c:1', 'c:2', 'u:W'], td: .5, split: 1, show: ['scope'], win: 20,
    do: ['The second line is what is sent. Where the message crosses zero, the carrier flips over.', 'Change the message to a triangle. The output follows its shape.', 'Remove the wire from the {g1|carrier} to the second {w|multiplier}. Without the same carrier, the message is gone.'],
    reads: [['Message, peak', m => m.tone(m.c('g2').f), (v, c) => c('g1').a ** 2 * c('g2').a / 200 / SQ(1 + (PI2 * c('g2').f * v('r') * v('c') * 1e-9) ** 2), 'V', 5], ['Message frequency', m => m.hz(), (v, c) => c('g2').f, 'Hz', 3]],
    why: 'A normal AM station spends most of its power on a carrier that says nothing. This one leaves it out. Multiplying by the same carrier again moves the message back down, and the filter removes the copy at twice the carrier.', eq: 'm × cos² ωt = ½ m + ½ m cos 2ωt'
  },
  {
    id: 'sampling', s: 'Comms', title: 'Sampling', about: 'Look at a wave only now and then.', parts: { b: ['bat', 5], g: ['gen', null, { f: 200, a: 1.5, o: 2.5 }], k: ['gen', null, { f: 20000, w: 1, a: 2.5, o: 2.5 }], d: 'cd4017', u: 'cd4066', c: ['ccap', 1], cd: ['ccap', .47], rd: ['res', 10000], dd: ['dio', '1N4148'] }, nets: ['b:+ d:VCC u:VDD', 'b:− g:GND k:GND d:GND d:INH d:RST u:VSS c:2 rd:2 dd:A', 'k:OUT d:CLK', 'd:Q0 cd:1', 'cd:2 u:C1 rd:1 dd:K', 'g:OUT u:1A', 'u:1B c:1'], pr: ['c:1', 'c:2', 'g:OUT'], td: 1, trig: 2, spec: [0, 5000], win: 50, show: ['scope', 'spectrum'],
    do: ['The {g|wave} is measured 2,000 times a second. In between, the {c|capacitor} keeps the last value.', 'Set the wave to 2 kHz, the same as the sampling. The output freezes.', 'Set the {k|clock} to 2 kHz, which gives 200 samples a second, and the wave to 200 Hz. It freezes again.'],
    reads: [['Highest voltage', m => m.max(), (v, c) => c('g').f <= c('k').f / 40 ? c('g').o + c('g').a : null, 'V', 3], ['Output frequency', m => { const d = m.pp(); return d < .1 ? 0 : m.hz() }, (v, c) => { const s = c('k').f / 10, f = c('g').f; return Math.abs(f - s * Math.round(f / s)) }, 'Hz', 5, 3]],
    why: 'The 4017 passes on one clock pulse in ten, and the small capacitor makes it only 3 µs long. That is how long the switch looks at the wave. If a wave goes up and down more often than half the sampling rate, the samples look like a slower wave that isn’t there. This is called aliasing. Music has 44,100 samples a second, for sounds up to 20 kHz.', eq: 'sampling rate > 2 × highest frequency'
  },
  {
    id: 'tdm', s: 'Comms', title: 'Sharing a wire', about: 'Two signals take turns.', parts: { b: ['bat', 5], g1: ['gen', null, { f: 100, a: 1.5, o: 2.5 }], g2: ['gen', null, { f: 200, w: 2, a: 1.5, o: 2.5 }], k: ['gen', null, { f: 20000, w: 1, a: 2.5, o: 2.5 }], d: 'cd4017', u: 'cd4066', c1: ['ccap', 1], c2: ['ccap', 1] }, nets: ['b:+ d:VCC u:VDD', 'b:− g1:GND g2:GND k:GND d:GND d:INH u:VSS c1:2 c2:2', 'k:OUT d:CLK', 'd:Q0 u:C1 u:C3', 'd:Q1 u:C2 u:C4', 'd:Q2 d:RST', 'g1:OUT u:1A', 'g2:OUT u:2A', 'u:1B u:2B u:3A u:4A', 'u:3B c1:1', 'u:4B c2:1'], pr: ['c1:1', 'b:−', 'c2:1'], td: 2, show: ['scope'], win: 40,
    do: ['Both signals travel over one wire, between pins 1B and 3A of the {u|switches}, and come out separated.', 'Move probe 2 to that shared wire, pin 1B. It jumps between the two signals.', 'Slow the {k|clock} down to 1 kHz. Each signal now gets only 500 turns a second, and you can see the steps.'],
    reads: [['Frequency of output 1', m => m.hz(), (v, c) => c('g1').f, 'Hz', 3], ['Output 1, highest', m => m.max(), (v, c) => c('g1').o + c('g1').a, 'V', 3]],
    why: 'Two switches at the sending side take turns to connect a signal to the wire. Two at the other side turn at exactly the same moments. Telephone networks put 24 or 30 calls on one cable like this.', eq: 'turns per signal = clock ÷ 2'
  },
  {
    id: 'pwmcomm', s: 'Comms', title: 'Pulse width modulation', about: 'A message in the width of pulses.', parts: { b: ['bat', 5], g1: ['gen', null, { f: 10000, w: 2, a: 2, o: 2.5 }], g2: ['gen', null, { f: 200, a: 1.5, o: 2.5 }], u: 'lm393', p: ['res', 1000], r: ['res', 10000], c: ['ccap', 22] }, nets: ['b:+ u:VCC p:1', 'b:− u:GND g1:GND g2:GND c:2', 'g2:OUT u:IN1+', 'g1:OUT u:IN1−', 'u:OUT1 p:2 r:1', 'r:2 c:1'], pr: ['c:1', 'c:2', 'u:OUT1'], td: .5, split: 1, show: ['scope'], win: 20,
    do: ['The {u|comparator} is HIGH while the message is above the {g1|triangle}. Set the time to 50 µs per square under Measure to see the pulses.', 'Raise the message to 2.5 V. It goes past the triangle, and the tops are cut flat.', 'Change the {c|capacitor} to 1 nF. The pulses show through.'],
    reads: [['Message, peak', m => m.tone(m.c('g2').f), (v, c) => Math.min(1, c('g2').a / c('g1').a) * 2.5 / SQ(1 + (PI2 * c('g2').f * v('r') * v('c') * 1e-9) ** 2), 'V', 6], ['Message frequency', m => m.hz(), (v, c) => c('g2').f, 'Hz', 3]],
    why: 'The pulses are only HIGH or LOW, so noise on the way hardly matters, and a transistor that passes them on wastes almost no power. A simple filter brings the message back. Class D amplifiers in phones and speakers work this way.', eq: 'duty = ½ + message ÷ (2 × triangle)'
  },
  {
    id: 'delta', s: 'Comms', title: 'Delta modulation', about: 'Send a wave as a stream of up and down.', parts: { b: ['bat', 5], g: ['gen', null, { f: 100, a: 1, o: 2.5 }], k: ['gen', null, { f: 20000, w: 1, a: 2.5, o: 2.5 }], u: 'lm393', p: ['res', 10000], d: 'hc74', r: ['res', 10000], c: ['ccap', 100] }, nets: ['b:+ u:VCC p:1 d:VCC d:PRE1 d:CLR1', 'b:− u:GND g:GND k:GND d:GND c:2', 'g:OUT u:IN1+', 'c:1 u:IN1− r:2', 'u:OUT1 p:2 d:D1', 'k:OUT d:CLK1', 'd:Q1 r:1'], pr: ['c:1', 'c:2', 'g:OUT'], td: 2, show: ['scope'], win: 40,
    do: ['The {c|capacitor} chases the wave in small steps, 20,000 times a second.', 'Move probe 2 to Q1 of the {d|flip-flop}. That single stream of bits is all that has to be sent.', 'Set the {g|wave} to 1 kHz. The capacitor can’t climb that fast, and the output becomes a small triangle.'],
    reads: [['Output, peak', m => m.tone(m.c('g').f), (v, c) => c('g').f <= 200 ? c('g').a : null, 'V', 8], ['Output frequency', m => m.hz(), (v, c) => c('g').f, 'Hz', 4]],
    why: 'Each bit only says whether the wave is now above or below the last guess. The receiver needs just the same resistor and capacitor to rebuild it. It is the simplest way to turn sound into bits.', eq: 'bit = 1 when the wave is above the guess'
  },
  {
    id: 'fm', s: 'Comms', title: 'Frequency modulation', about: 'A voltage changes the pitch.', parts: { b: ['bat', 5], g: ['gen', null, { f: 100, a: .5, o: 2.5 }], u: 'cd4046', r: ['res', 10000], c: ['ccap', 10] }, nets: ['b:+ u:VDD', 'b:− g:GND u:VSS u:INH r:2', 'g:OUT u:VCO', 'u:R1 r:1', 'u:C1A c:1', 'u:C1B c:2'], pr: ['u:OUT', 'b:−', 'g:OUT'], td: 1, trig: 2, spec: [0, 10000], win: 40, split: 1, show: ['scope', 'spectrum'],
    do: ['Where the {g|message} is high, the waves are closer together. Their height never changes.', 'Set the message to a square wave. The pitch jumps between two values.', 'Set its peak to 5 mV. Only one clean peak is left in the spectrum.'],
    reads: [['Lowest frequency', m => m.span()?.[0] ?? null, (v, c) => (c('g').o - c('g').a - .1) / (v('r') * v('c') * 6.15e-9), 'Hz', 6], ['Highest frequency', m => m.span()?.[1] ?? null, (v, c) => (c('g').o + c('g').a - .1) / (v('r') * v('c') * 6.15e-9), 'Hz', 6]],
    why: 'Inside the chip, the control voltage sets a current, and the current fills a capacitor over and over. More voltage fills it faster. Noise mostly changes the height of a wave, and FM doesn’t care about height. That is why it sounds cleaner than AM.', eq: 'f = f0 + k × message'
  },
  {
    id: 'fmpll', s: 'Comms', title: 'FM receiver with a PLL', about: 'A loop that follows the pitch.', parts: { b: ['bat', 5], g: ['gen', null, { f: 100, a: .5, o: 2.5 }], u: 'cd4046', r: ['res', 10000], c: ['ccap', 10], w: 'cd4046', r2: ['res', 10000], c2: ['ccap', 10], rf: ['res', 10000], rd: ['res', 10000], cf: ['ccap', 47] }, nets: ['b:+ u:VDD w:VDD', 'b:− g:GND u:VSS u:INH r:2 w:VSS w:INH r2:2 cf:2', 'g:OUT u:VCO', 'u:R1 r:1', 'u:C1A c:1', 'u:C1B c:2', 'u:OUT w:SIG', 'w:OUT w:COMP', 'w:PC2 rf:1', 'rf:2 rd:1 w:VCO', 'rd:2 cf:1', 'w:R1 r2:1', 'w:C1A c2:1', 'w:C1B c2:2'], pr: ['cf:1', 'b:−', 'g:OUT'], td: 2, trig: 2, show: ['scope'], win: 40,
    do: ['Compare the two lines. The second chip has no connection to the {g|message}, only to the FM signal.', 'Move probe 1 to OUT of the second {w|chip}, and probe 2 to OUT of the first. They run in step.', 'Set the message to 1 kHz. The loop is too slow to follow all of it.'],
    reads: [['Message, peak', m => m.tone(m.c('g').f), (v, c) => c('g').a, 'V', 12], ['Average voltage', m => m.avg(), (v, c) => c('g').o, 'V', 4]],
    why: 'The second chip compares the incoming wave with its own oscillator, and corrects it until both match. To follow the changing pitch it has to make the same control voltage as the sender, and that voltage is the message. Phones and processors use such loops to make their clocks.', eq: 'locked: both frequencies are equal'
  },
  {
    id: 'ask', s: 'Comms', title: 'Amplitude shift keying', about: 'Send bits by switching a tone on and off.', parts: { v: ['lab', null, { v: 5 }], g1: ['gen', null, { f: 10000, a: 3 }], g2: ['gen', null, { f: 200, w: 1, a: 5 }], u: 'cd4066', r: ['res', 10000], d: ['dio', '1N4148'], r2: ['res', 10000], c: ['ccap', 47] }, nets: ['v:+ u:VDD', 'v:− u:VSS', 'v:COM g1:GND g2:GND r:2 r2:2 c:2', 'g1:OUT u:1A', 'g2:OUT u:C1', 'u:1B r:1 d:A', 'd:K r2:1 c:1'], pr: ['c:1', 'c:2', 'd:A'], td: 1, split: 1, show: ['scope'], win: 20,
    do: ['The second line is the tone that is sent. The first is what the {d|diode} receiver makes of it.', 'Send faster: set the {g2|data} to 1 kHz. The capacitor has less time, and the bits blur.', 'Change the {c|capacitor} to 10 nF. The edges are sharper, but there is more ripple.'],
    reads: [['Received level for a 1', m => m.max(), (v, c) => c('g1').a - .75, 'V', 6], ['Data frequency', m => m.hz(), (v, c) => c('g2').f, 'Hz', 3]],
    why: 'A tone means 1 and silence means 0. It is Morse code for machines, and garage door remotes still use it. Light in a glass fiber is switched the same way.', eq: '1 = tone,  0 = no tone'
  },
  {
    id: 'fsk', s: 'Comms', title: 'Frequency shift keying', about: 'One pitch for 0, another for 1.', parts: { b: ['bat', 5], g: ['gen', null, { f: 200, w: 1, a: .5, o: 2.5 }], u: 'cd4046', r: ['res', 10000], c: ['ccap', 10] }, nets: ['b:+ u:VDD', 'b:− g:GND u:VSS u:INH r:2', 'g:OUT u:VCO', 'u:R1 r:1', 'u:C1A c:1', 'u:C1B c:2'], pr: ['u:OUT', 'b:−', 'g:OUT'], td: 1, trig: 2, spec: [0, 8000], win: 50, split: 1, show: ['scope', 'spectrum'],
    do: ['Count the waves in a 0 and in a 1. The 1 has more.', 'Find the two groups of peaks in the spectrum, one for each pitch.', 'Make {r|R1} 22 kΩ. Both tones move down.'],
    reads: [['Pitch of a 0', m => m.span()?.[0] ?? null, (v, c) => (c('g').o - c('g').a - .1) / (v('r') * v('c') * 6.15e-9), 'Hz', 6], ['Pitch of a 1', m => m.span()?.[1] ?? null, (v, c) => (c('g').o + c('g').a - .1) / (v('r') * v('c') * 6.15e-9), 'Hz', 6]],
    why: 'The strength of the signal never changes, so a weak line or a bad connection does less harm than with ASK. The first telephone modems sang like this, at 1,070 and 1,270 Hz.', eq: '0 = f1,  1 = f2'
  },
  {
    id: 'manchester', s: 'Comms', title: 'Line codes', about: 'Send eight bits together with their clock.', parts: { b: ['bat', 5], s: ['lsw', null, { b: 0xB2 }], l: 'lled', k: ['pulser', null, { f: 5 }], n: 'ls93', m: 'hc151', x: ['ic', '7486'] }, nets: ['b:+ s:VCC k:VCC n:VCC m:VCC x:14', 'b:− s:GND l:GND k:GND n:GND n:R01 n:R02 m:GND m:E x:7', 'k:CLK n:CKA x:2 x:5 l:D0', 'n:QA n:CKB m:S0', 'n:QB m:S1', 'n:QC m:S2', ...range(8).map(i => `s:S${i} m:I${i}`), 'm:Y x:1 l:D1', 'x:3 x:4 l:D2', 'x:6 l:D3'], show: ['logic'], names: ['Clock', 'Data', 'Line', 'Received'],
    do: ['Set the {s|switches} to the byte you want to send, and follow it on the Data line. S0 goes first.', 'Find a place with several 0s in a row. Data stays flat, but Line still changes in the middle of every bit.', 'Compare Received with Data. They are the same.'],
    reads: [['Changes on the line in a second', m => m.beat(2), null, 'Hz']],
    why: 'With plain data, a long row of 0s gives the receiver nothing to keep time with. Manchester code combines each bit with the clock, so there is always a change in the middle. Old Ethernet cables and many RFID cards use it.', eq: 'line = data XOR clock'
  },
  {
    id: 'twoserial', s: 'Comms', title: 'Two boards on one wire', about: 'One Uno sends a number, the other uses it.', parts: { u: 'uno', w: 'uno', p: ['pot', 10000, { pos: 40 }], r: ['res', 220], d: ['led', 'green'] }, nets: ['u:5V p:1', 'u:GND1 w:GND1 p:2 d:−', 'p:W u:A0', 'u:D1 w:D0', 'w:D9 r:1', 'r:2 d:+'], gnd: 'u:GND1', pr: ['w:D9', 'u:GND1'], td: .5, show: ['scope'], warm: 500,
    code: `// Sender: reads the knob and sends it as text\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int level = map(analogRead(A0), 0, 1023, 0, 255);\n  Serial.print(level);          // goes out on D1 (TX)\n  Serial.print('\\n');           // marks the end of the number\n  delay(50);\n}\n`,
    codes: { w: `// Receiver: waits for a number and sets the LED\nconst int led = 9;\n\nvoid setup() {\n  Serial.begin(9600);           // the same speed as the sender\n  pinMode(led, OUTPUT);\n}\n\nvoid loop() {\n  if (Serial.available()) {     // something came in on D0 (RX)\n    int level = Serial.parseInt();\n    if (Serial.read() == '\\n') {\n      analogWrite(led, level);\n      Serial.println(level);\n    }\n  }\n}\n` },
    do: ['Turn the {p|knob}. The {d|LED} on the other board gets brighter.', 'Click each {w|board} and read its code. Each one runs its own sketch.', 'Change the speed of the receiver to 4800 and run it again. The bytes turn into nonsense.'],
    reads: [['Number received', m => m.said('w'), (v, c) => 255 * c('p').pos / 100, '', 2, 2], ['Average volts at D9', m => m.avg(), (v, c) => 5 * c('p').pos / 100, 'V', 12]],
    why: 'TX of one board goes to RX of the other. Both have to use the same speed, and their grounds have to be joined, because a voltage only means something between two points.', eq: 'TX → RX, GND → GND, same baud rate'
  },
  {
    id: 'twoi2c', s: 'Comms', title: 'Asking another board', about: 'One Uno reads a sensor for the other, over I2C.', parts: { u: 'uno', w: 'uno', t: ['tmp', null, { temp: 28 }] }, nets: ['w:5V t:V+', 'w:GND1 u:GND1 t:GND', 'w:A0 t:OUT', 'u:A4 w:A4', 'u:A5 w:A5'], gnd: 'w:GND1', warm: 600, td: 10,
    code: `// Controller: asks board 8 for two bytes\n#include <Wire.h>\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();                 // no address: this one asks\n}\n\nvoid loop() {\n  Wire.requestFrom(8, 2);\n  if (Wire.available() == 2) {\n    int high = Wire.read();\n    int low = Wire.read();\n    float celsius = (high * 256 + low) / 10.0;\n    Serial.println(celsius);\n  }\n  delay(200);\n}\n`,
    codes: { w: `// Helper: measures, and answers when it is asked\n#include <Wire.h>\n\nvolatile int tenths = 0;\n\nvoid answer() {                 // runs when the controller asks\n  Wire.write(tenths / 256);\n  Wire.write(tenths % 256);\n}\n\nvoid setup() {\n  Wire.begin(8);                // this board has address 8\n  Wire.onRequest(answer);\n}\n\nvoid loop() {\n  float volts = analogRead(A0) * 5.0 / 1023;\n  tenths = (volts - 0.5) * 1000;\n  delay(20);\n}\n` },
    do: ['Change the temperature of the {t|sensor}. The first board prints it, although the sensor is wired to the second.', 'Change the address in the helper to 9. The controller gets no answer.', 'Send three bytes instead of two, with a count of how often it was asked.'],
    reads: [['Temperature received', m => m.said('u'), (v, c) => c('t').temp, '°C', 3, 1]],
    why: 'A helper board can do slow or steady work, like reading sensors, while the controller does something else. A byte only holds 0 to 255, so the temperature is sent in tenths of a degree and split over two bytes.', eq: 'number = high byte × 256 + low byte'
  },
  {
    id: 'tworadio', s: 'Comms', title: 'A wireless knob', about: 'A knob on one Uno turns a servo on another.', parts: { u: 'uno', w: 'uno', p: ['pot', 10000, { pos: 70 }], a: 'nrf', b: 'nrf', s: 'servo' }, nets: ['u:5V p:1', 'u:GND1 p:2 a:GND', 'p:W u:A0', 'u:3V3 a:3.3V', 'u:D9 a:CE', 'u:D10 a:CSN', 'u:D13 a:SCK', 'u:D11 a:MOSI', 'u:D12 a:MISO', 'w:3V3 b:3.3V', 'w:GND1 b:GND s:GND', 'w:D9 b:CE', 'w:D10 b:CSN', 'w:D13 b:SCK', 'w:D11 b:MOSI', 'w:D12 b:MISO', 'w:5V s:V+', 'w:D6 s:SIG'], gnd: 'u:GND1', at: { a: [30, 28], b: [30, 43], s: [54, 28] }, warm: 900, td: 10,
    code: `// Sender: the knob\n#include <SPI.h>\n#include <RF24.h>\n\nRF24 radio(9, 10);              // CE, CSN\nconst byte address[6] = "KNOB1";\n\nvoid setup() {\n  Serial.begin(9600);\n  radio.begin();\n  radio.openWritingPipe(address);\n  radio.stopListening();        // this one talks\n}\n\nvoid loop() {\n  int angle = map(analogRead(A0), 0, 1023, 0, 180);\n  bool heard = radio.write(&angle, sizeof(angle));\n  Serial.println(heard ? angle : -1);\n  delay(50);\n}\n`,
    codes: { w: `// Receiver: the servo\n#include <SPI.h>\n#include <RF24.h>\n#include <Servo.h>\n\nRF24 radio(9, 10);\nServo arm;\nconst byte address[6] = "KNOB1";\n\nvoid setup() {\n  Serial.begin(9600);\n  arm.attach(6);\n  radio.begin();\n  radio.openReadingPipe(0, address);\n  radio.startListening();       // this one listens\n}\n\nvoid loop() {\n  if (radio.available()) {\n    int angle;\n    radio.read(&angle, sizeof(angle));\n    arm.write(angle);\n    Serial.println(angle);\n  }\n}\n` },
    do: ['Turn the {p|knob}. The {s|servo} follows, with no wire between the two boards.', 'Change the address in one sketch only. The sender prints −1, because nobody answered.', 'Unplug the 3.3 V wire of the {b|second radio} and look at what the sender prints.'],
    reads: [['Angle received', m => m.said('w'), (v, c) => 180 * c('p').pos / 100, '°', 2, 2]],
    why: 'Both radios have to use the same address and channel. The receiver answers each message by itself, so the sender knows whether it arrived.', eq: 'same address + same channel = connected'
  }
];
/* ---------- Working with a recorded signal: d is { T, Y } in µs and volts ---------- */
/* How strong one frequency is in it, in volts. A smooth window keeps the ends from adding noise */
function toneOf(d, f) { const { T, Y } = d, a = T[0], W = T[T.length - 1] - a, k = PI2 * f / 1e6; let c = 0, s = 0, n = 0; for (let i = 1; i < T.length; i++) { const h = T[i] - T[i - 1], t = (T[i] + T[i - 1]) / 2, w = h * (1 - Math.cos(PI2 * (t - a) / W)), y = (Y[i] + Y[i - 1]) / 2 * w; c += y * Math.cos(k * t); s += y * Math.sin(k * t); n += w } return f ? 2 * Math.hypot(c, s) / n : Math.abs(c / n) }
/* All frequencies at once: [[Hz, volts] …] up to top */
function spectrumOf(d, top) {
  const { T, Y } = d, N = 4096, a = T[0], W = T[T.length - 1] - a, re = new Float64Array(N), im = new Float64Array(N); let j = 1, m = 0; for (let i = 0; i < N; i++) { const t = a + W * i / N; while (j < T.length - 1 && T[j] < t) j++; re[i] = Y[j - 1] + (Y[j] - Y[j - 1]) * Math.min(1, Math.max(0, (t - T[j - 1]) / (T[j] - T[j - 1] || 1))); m += re[i] / N } for (let i = 0; i < N; i++) re[i] = (re[i] - m) * (1 - Math.cos(PI2 * i / N));
  for (let i = 1, k = 0; i < N; i++) { let b = N >> 1; for (; k & b; b >>= 1) k ^= b; k ^= b; if (i < k) [re[i], re[k]] = [re[k], re[i]] } for (let n = 2; n <= N; n *= 2) for (let h = n / 2, w = -PI2 / n, i = 0; i < h; i++) { const c = Math.cos(w * i), s = Math.sin(w * i); for (let k = i; k < N; k += n) { const q = k + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[k] - x; im[q] = im[k] - y; re[k] += x; im[k] += y } }
  const out = [], hz = 1e6 / W; for (let i = 0; i < N / 2 && i * hz <= top; i++) out.push([i * hz, i ? 2 * Math.hypot(re[i], im[i]) / N : 0]); return out;
}
/* Times at which it crosses its middle going up, and what happens between two of them */
function risesOf(d) { const { T, Y } = d; let hi = -1e9, lo = 1e9; for (const y of Y) { if (y > hi) hi = y; if (y < lo) lo = y } const m = (hi + lo) / 2, g = (hi - lo) * .08, x = []; let armed = false; if (hi - lo < .01) return x; for (let i = 1; i < Y.length; i++) { if (Y[i] < m - g) armed = true; if (armed && Y[i] >= m) { armed = false; x.push(T[i] === T[i - 1] || Y[i] === Y[i - 1] ? T[i] : T[i - 1] + (T[i] - T[i - 1]) * Math.max(0, Math.min(1, (m - Y[i - 1]) / (Y[i] - Y[i - 1])))) } } return x }
/* The highest point in every wave of a carrier, which draws its envelope */
const peaksOf = (d, f) => { const { T, Y } = d, W = 1e6 / f, out = []; let t = T[0], p = -1e9; for (let i = 0; i < T.length; i++) { if (T[i] >= t + W) { out.push(p); p = -1e9; t += W } p = Math.max(p, Y[i]) } return out };
/* What the readings use. src gives V(a, b), mA(id), wave() and raw(), and the rest is worked out here so the app and the tests agree */
function labMeter(lab, src) {
  const [r, k] = lab.pr || [], gen = Object.keys(lab.parts).find(id => [].concat(lab.parts[id])[0] === 'gen'); let sw, cv; const w = f => { const d = src.wave(); return d ? f(d) : null };
  const sweep = () => sw || (sw = gen && bode(gen, r, k, range(241).map(i => 10 ** (i / 40))) || []), cuts = () => { const d = sweep(), top = Math.max(...d.map(q => q.db)) - 3.0103, o = []; for (let i = 1; i < d.length; i++) if ((d[i - 1].db - top) * (d[i].db - top) < 0) o.push(10 ** (Math.log10(d[i - 1].f) + (top - d[i - 1].db) / (d[i].db - d[i - 1].db) * Math.log10(d[i].f / d[i - 1].f))); return o };
  return {
    V: src.V, mA: id => Math.abs(src.mA(id)), max: () => w(d => d.max), min: () => w(d => d.min), avg: () => w(d => d.avg), pp: () => w(d => d.max - d.min), hz: () => w(d => d.hz), gain: () => w(d => d.z ? (d.max - d.min) / (d.z.max - d.z.min) : null),
    /* The second probe's voltage where the first one flips */
    flip: () => w(d => { const m = (d.max + d.min) / 2; let s = 0, n = 0; for (let i = 1; i < d.length; i++) if ((d[i - 1][1] - m) * (d[i][1] - m) < 0) { s += Math.abs(d.z[i][1]); n++ } return n ? s / n : null }),
    /* Milliseconds from a jump of the second probe until the first has gone 63% of its way */
    tau: () => w(d => { const m = (d.z.max + d.z.min) / 2, L = d.min + .632 * (d.max - d.min); for (let i = 1; i < d.length; i++) if (d.z[i - 1][1] < m && d.z[i][1] >= m) for (let j = i; j < d.length; j++) if (d[j][1] >= L) { const a = d[j - 1], b = d[j]; return (a[0] + (b[0] - a[0]) * (L - a[1]) / (b[1] - a[1] || 1) - d.z[i][0]) * d.td } return null }),
    cut: i => cuts()[i] ?? null, peak: () => { const d = sweep(); return d.length ? d.reduce((a, b) => b.db > a.db ? b : a).f : null }, db: f => { const d = gen && bode(gen, r, k, [f]); return d ? d[0].db : null },
    /* The number on a list of pins, lowest bit first */
    num: l => l.split(' ').reduce((a, k, i) => a + (src.high(k) ? 1 << i : 0), 0), c: src.c, beat: i => src.beat(i), top: mask => src.top(mask),
    /* Signals: the strength of a frequency, the lowest and highest frequency, the envelope of a carrier, the shortest pulse in µs, and what the sketch last printed */
    tone: f => { const d = src.raw(lab.win || 10); return d ? toneOf(d, f) : null }, span: () => { const d = src.raw(lab.win || 10), x = d ? risesOf(d) : []; if (x.length < 4) return null; const f = x.slice(1).map((t, i) => 1e6 / (t - x[i])).sort((a, b) => a - b); return [f[0], f[f.length - 1]] }, env: f => { const d = src.raw(lab.win || 10), p = d ? peaksOf(d, f) : []; return p.length > 3 ? [Math.min(...p), Math.max(...p)] : null },
    narrow: () => { const d = src.raw(lab.win || 10); if (!d) return null; const { T, Y } = d, [lo, hi] = Y.reduce(([a, b], y) => [Math.min(a, y), Math.max(b, y)], [1e9, -1e9]), m = (lo + hi) / 2; let last = null, best = Infinity; for (let i = 1; i < Y.length; i++) if ((Y[i - 1] < m) !== (Y[i] < m)) { if (last !== null) best = Math.min(best, T[i] - last); last = T[i] } return best < Infinity ? best : null },
    /* Reads a letter from a serial wire: a LOW start bit, then eight bits, the lowest first */
    letter: baud => { const d = src.raw(lab.win || 10); if (!d) return null; const { T, Y } = d, b = 1e6 / baud, at = t => { let i = T.findIndex(x => x >= t); return i < 0 ? null : Y[i] > 2.5 ? 1 : 0 }; let quiet = T[0]; for (let i = 1; i < Y.length; i++) if (Y[i - 1] > 2.5 && Y[i] <= 2.5) { if (T[i] - quiet > 9 * b && T[i] + 9.6 * b < T[T.length - 1]) { let v = 0; for (let k = 0; k < 8; k++) v |= at(T[i] + (k + 1.5) * b) << k; return String.fromCharCode(v) } } else if (Y[i - 1] <= 2.5 && Y[i] > 2.5) quiet = T[i]; return null },
    said: id => { const l = (src.said?.(id) || '').trimEnd().split('\n').pop().match(/-?\d+(\.\d+)?/g); return l ? +l[l.length - 1] : null },
    /* Volts across the traced part at a current in mA */
    at: i => { cv = cv || curve(lab.curve.src, lab.curve.id, lab.curve.lo, lab.curve.hi, 161); if (!cv) return null; const j = cv.findIndex(q => q[1] >= i); return j > 0 ? cv[j - 1][0] + (cv[j][0] - cv[j - 1][0]) * (i - cv[j - 1][1]) / (cv[j][1] - cv[j - 1][1]) : null }
  };
}
/* The circuit of an experiment: parts and wires, ready to open. Parts keep the ids used in its texts */
function buildLab(lab) {
  const L = LAYOUTS[lab.id], parts = Object.entries(L.at).map(([id, [x, y, r]]) => { const [t, v, c] = /^B2?$/.test(id) ? ['bb'] : [].concat(lab.parts[id]), p = newPart(t, x, y, id); p.r = r; if (v !== undefined && v !== null) p.v = v; Object.assign(p.c, c); return p });
  return { parts, wires: L.wires.map((w, i) => { const [a, b] = w.split(/-(?=\w+:)/); return { id: 'w' + i, a, b, s: i } }), n: 100, sig: L.wires.length, pr: lab.pr && { r: lab.pr[0], k: lab.pr[1], ...(lab.pr[2] ? { r2: lab.pr[2] } : {}) }, ...(lab.code ? { code: lab.code } : {}), ...(lab.codes ? { codes: { ...lab.codes }, board: 'u' } : {}) };
}
