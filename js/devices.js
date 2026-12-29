/* WireItUp — how real semiconductors behave, as plain maths.
   Diodes follow the Shockley equation with series resistance, bipolar transistors the Ebers-Moll model with the Early effect,
   and MOSFETs and JFETs the square law. Volts, amps and ohms throughout. */
'use strict';
const VT = .02585;                       // thermal voltage at 27 °C
/* is: saturation current, n: ideality × VT, rs: series resistance */
const JUNCTION = {
  '1N4007': { is: 7e-9, n: 1.8 * VT, rs: .04 }, '1N4148': { is: 4e-9, n: 1.9 * VT, rs: .6 }, '1N5819': { is: 3e-6, n: 1.1 * VT, rs: .05 }, '1N34A': { is: 2e-6, n: 1.6 * VT, rs: 7 },
  body: { is: 1e-9, n: 1.5 * VT, rs: .05 }, gate: { is: 1e-14, n: VT, rs: 20 }
};
/* An LED or other light source that drops vf + 0.1 V at 10 mA */
const lightDiode = (vf, rs = 8) => ({ is: .01 / Math.exp((vf + .1 - .01 * rs) / (2 * VT)), n: 2 * VT, rs });
/* A Zener conducts forwards like a diode and backwards from vz, which is given at 5 mA */
const zenerDiode = vz => ({ is: 1e-12, n: 1.2 * VT, rs: 1, vz: vz - .03 * Math.log(5e6) - .005 * (vz < 4 ? 20 : 6), rz: vz < 4 ? 20 : 6 });
const BJT = { npn: { is: 1.4e-14, bf: 200, br: 4, va: 100, s: 1 }, pnp: { is: 1.4e-14, bf: 200, br: 4, va: 100, s: -1 } };
const FET = { '2N7000': { vt: 2.1, k: .1, lam: .01, s: 1 }, 'IRLZ44N': { vt: 1.8, k: 12, lam: .005, s: 1 }, 'IRF9540': { vt: 3.2, k: 3, lam: .005, s: -1 }, 'FQP27P06': { vt: 2.8, k: 6, lam: .005, s: -1 }, '2N5457': { vt: -2, k: 2e-3, lam: .004, s: 1, jfet: 1 } };

/* Current and slope at one voltage. The answers are left in `DEV`, so nothing is allocated while the circuit runs */
const DEV = { i: 0, g: 0, ic: 0, ib: 0, cbe: 0, cbc: 0, bbe: 0, bbc: 0, gm: 0, gds: 0 };
function curveOf(v, is, n, rs) {
  let u = v; if (v > 0) { u = Math.min(v, n * Math.log(v / (rs * is) + 1)); for (let k = 0; k < 25; k++) { const e = is * Math.exp(u / n), f = u + rs * (e - is) - v; u -= f / (1 + rs * e / n); if (Math.abs(f) < 1e-9) break } }
  const e = u < -40 * n ? 0 : is * Math.exp(u / n), g = e / n; DEV.i = e - is; DEV.g = g / (1 + rs * g);
}
function junctionAt(v, d) {
  if (d.both) { curveOf(v - d.vz, 1e-9, .03, d.rz); const i = DEV.i, g = DEV.g; curveOf(-v - d.vz, 1e-9, .03, d.rz); DEV.i = i - DEV.i; DEV.g += g; return }
  curveOf(v, d.is, d.n, d.rs); if (d.vz) { const i = DEV.i, g = DEV.g; curveOf(-v - d.vz, 1e-9, .03, d.rz); DEV.i = i - DEV.i; DEV.g += g }
}
function bjtAt(vbe, vbc, m) {
  const ef = m.is * Math.exp(vbe / VT), er = m.is * Math.exp(vbc / VT), k = 1 - Math.min(vbc, .5) / m.va, d = ef - er, gf = ef / VT, gr = er / VT;
  DEV.ic = d * k - (er - m.is) / m.br; DEV.ib = (ef - m.is) / m.bf + (er - m.is) / m.br; DEV.cbe = gf * k; DEV.cbc = -gr * k - (vbc < .5 ? d / m.va : 0) - gr / m.br; DEV.bbe = gf / m.bf; DEV.bbc = gr / m.br;
}
/* vds has to be positive here. The solver swaps drain and source when it isn't */
function fetAt(vgs, vds, m) {
  const o = vgs - m.vt; if (o <= 0) { DEV.i = DEV.gm = DEV.gds = 0; return } const l = 1 + m.lam * vds;
  if (vds < o) { const q = o * vds - vds * vds / 2; DEV.i = m.k * q * l; DEV.gm = m.k * vds * l; DEV.gds = m.k * ((o - vds) * l + q * m.lam) } else { const q = o * o / 2; DEV.i = m.k * q * l; DEV.gm = m.k * o * l; DEV.gds = m.k * q * m.lam }
}
/* Keeps an exponential from running away between two guesses, the way SPICE does */
const calmStep = (v, was, crit) => { if (v <= crit || Math.abs(v - was) <= 2 * VT) return v; if (was > 0) { const a = 1 + (v - was) / VT; return a > 0 ? was + VT * Math.log(a) : crit } return VT * Math.log(v / VT) };
