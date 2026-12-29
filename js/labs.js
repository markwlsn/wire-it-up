/* WireItUp — experiments by subject. Each one opens wired and running, and compares what the student measures with what theory predicts.
   To add one, write it here and run: node tools/layout.js your-id
     s        subject, from SUBJECTS                     parts   { id: [type, value, controls] }
     nets     pins that are joined, one string per net   pr      probes: [+, −, second +]
     td, ac   time per square (0 = automatic), AC coupling, xy for X-Y mode
     show     'scope', 'sweep' and 'curve', in order     curve   what the I-V tool sweeps: { src, id, lo, hi, step }
     do       things to try. {r1|the text} selects a part
     reads    [name, measured(m), theory(v, c), unit, how close it should be in %]. m is explained at labMeter, v(id) is a part's value, c(id) its controls
     why      the idea behind it                         eq      the formula to remember
     code     a sketch, for circuits with an Uno */
'use strict';
const SUBJECTS = [['Circuits', 'Circuits', 'Resistors, capacitors and coils'], ['Electronics', 'Electronics', 'Diodes, transistors and op-amps']];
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
  }
];
/* What the readings use. src gives V(a, b), mA(id) and wave(), and the rest is worked out here so the app and the tests agree */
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
    /* Volts across the traced part at a current in mA */
    at: i => { cv = cv || curve(lab.curve.src, lab.curve.id, lab.curve.lo, lab.curve.hi, 161); if (!cv) return null; const j = cv.findIndex(q => q[1] >= i); return j > 0 ? cv[j - 1][0] + (cv[j][0] - cv[j - 1][0]) * (i - cv[j - 1][1]) / (cv[j][1] - cv[j - 1][1]) : null }
  };
}
/* The circuit of an experiment: parts and wires, ready to open. Parts keep the ids used in its texts */
function buildLab(lab) {
  const L = LAYOUTS[lab.id], parts = Object.entries(L.at).map(([id, [x, y, r]]) => { const [t, v, c] = id === 'B' ? ['bb'] : [].concat(lab.parts[id]), p = newPart(t, x, y, id); p.r = r; if (v !== undefined && v !== null) p.v = v; Object.assign(p.c, c); return p });
  return { parts, wires: L.wires.map((w, i) => { const [a, b] = w.split(/-(?=\w+:)/); return { id: 'w' + i, a, b, s: i } }), n: 100, sig: L.wires.length, pr: lab.pr && { r: lab.pr[0], k: lab.pr[1], ...(lab.pr[2] ? { r2: lab.pr[2] } : {}) }, ...(lab.code ? { code: lab.code } : {}) };
}
