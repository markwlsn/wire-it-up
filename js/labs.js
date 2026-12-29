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
     boards   2 for a second breadboard      code   a sketch, for circuits with an Uno */
'use strict';
const SUBJECTS = [['Circuits', 'Circuits', 'Resistors, capacitors and coils'], ['Electronics', 'Electronics', 'Diodes, transistors and op-amps'], ['Logic', 'Logic design', 'Gates, decoders, flip-flops and counters'], ['Computer', 'Computer organization', 'Adders, an ALU, memory and a small computer']];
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
    id: 'gates1', s: 'Logic', title: 'Logic gates', about: 'Try all the basic gates with two switches.', parts: { b: ['bat', 5], s: 'lsw', l: 'lled', u: ['ic', '7408'] }, nets: ['b:+ s:VCC u:14', 'b:− s:GND l:GND u:7', 's:S1 u:1', 's:S0 u:2', 'u:3 l:D0'], show: ['truth'], truth: { in: [['A', 1], ['B', 0]], out: [['Y', 0, (a, b) => GATES[part('u') ? part('u').v : '7408'][1](a, b)]] },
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
    /* The number on a list of pins, lowest bit first */
    num: l => l.split(' ').reduce((a, k, i) => a + (src.high(k) ? 1 << i : 0), 0), c: src.c, beat: i => src.beat(i), top: mask => src.top(mask),
    /* Volts across the traced part at a current in mA */
    at: i => { cv = cv || curve(lab.curve.src, lab.curve.id, lab.curve.lo, lab.curve.hi, 161); if (!cv) return null; const j = cv.findIndex(q => q[1] >= i); return j > 0 ? cv[j - 1][0] + (cv[j][0] - cv[j - 1][0]) * (i - cv[j - 1][1]) / (cv[j][1] - cv[j - 1][1]) : null }
  };
}
/* The circuit of an experiment: parts and wires, ready to open. Parts keep the ids used in its texts */
function buildLab(lab) {
  const L = LAYOUTS[lab.id], parts = Object.entries(L.at).map(([id, [x, y, r]]) => { const [t, v, c] = /^B2?$/.test(id) ? ['bb'] : [].concat(lab.parts[id]), p = newPart(t, x, y, id); p.r = r; if (v !== undefined && v !== null) p.v = v; Object.assign(p.c, c); return p });
  return { parts, wires: L.wires.map((w, i) => { const [a, b] = w.split(/-(?=\w+:)/); return { id: 'w' + i, a, b, s: i } }), n: 100, sig: L.wires.length, pr: lab.pr && { r: lab.pr[0], k: lab.pr[1], ...(lab.pr[2] ? { r2: lab.pr[2] } : {}) }, ...(lab.code ? { code: lab.code } : {}) };
}
