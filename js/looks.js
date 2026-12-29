/* WireItUp — how the parts look. Each part is a picture rendered in Blender (img/, made by models/build.py)
   with crisp markings and live details drawn on top: LED light, knob angle, display text and so on.
   mark(p, l) returns only the markings, so the 3D view can print them on its models too. */
'use strict';
const HI = '#0fa968', SILK = 'font-family="IBM Plex Sans Condensed,IBM Plex Sans,Arial Narrow,sans-serif"', INK = '#1d1f22';
/* The pictures live once in the page. Parts point at them, so redrawing never loads them again */
document.body.insertAdjacentHTML('afterbegin', `<svg id="bank" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${Object.entries(PICS).map(([n, b]) => `<image id="pic-${n}" href="img/${n}.webp" x="${b[0] * P}" y="${b[1] * P}" width="${b[2] * P}" height="${b[3] * P}" preserveAspectRatio="none"/>`).join('')}
  <linearGradient id="round" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".26" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
  <radialGradient id="core"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  ${Object.entries({ ...LEDS, amber: ['#ff9d2e'] }).map(([n, [c]]) => `<radialGradient id="glow-${n}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".4" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs></svg>`);
const pic = (n, more = '') => `<use href="#pic-${n}" ${more}/>`;
const label = (x, y, s, size = 8, fill = '#fff', more = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="600" ${SILK} fill="${fill}" ${more}>${s}</text>`;
/* A small marking beside a leg, readable on the breadboard and on the mat */
const legName = (x, y, s) => label(x, y, s, 7.5, INK, 'stroke="#fff" stroke-width="2" stroke-opacity=".85" paint-order="stroke"');
const plus = `<text x="-8.5" y="3.5" text-anchor="middle" font-size="12" font-weight="700" ${FONT} fill="${INK}" stroke="#fff" stroke-width="3" stroke-opacity=".9" paint-order="stroke">+</text>`;
/* A sign on a broken part, kept upright when the part is turned */
const tag = (p, x, y, s) => { const w = s.length * 4.6 + 10; return `<g transform="translate(${x},${y}) rotate(${-90 * p.r})"><rect x="${-w / 2}" y="-7" width="${w}" height="14" rx="3" fill="#b3261e"/>${label(0, 3.2, s, 9)}</g>` };
const names = (t, y) => DEF[t].pins.map(([n, x]) => label(x * P, y, n, 6.3)).join('');
const flip = (p, x, y) => p.r === 2 ? `transform="rotate(180 ${x} ${y})"` : '';
const lamp = (x, y, r, glow, b) => b > .02 ? `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#glow-${glow})" opacity="${b.toFixed(2)}"/>` : '';
/* 5 × 7 dot characters for the LCD, five columns each, from a space to ~ */
const DOTS = (h => range(95).map(i => range(5).map(k => parseInt(h.substr((i * 5 + k) * 2, 2), 16))))('000000000000005f00000007000700147f147f14242a7f2a12231308646236495522500005030000001c2241000041221c00082a1c2a0808083e080800503000000808080808006060000020100804023e5149453e00427f400042615149462141454b311814127f1027454545393c4a49493001710905033649494936064949291e003636000000563600000008142241141414141441221408000201510906324979413e7e1111117e7f494949363e414141227f4141221c7f494949417f090901013e414151327f0808087f00417f41002040413f017f081422417f404040407f0204027f7f0408107f3e4141413e7f090909063e4151215e7f09192946464949493101017f01013f4040403f1f2040201f7f2018207f63140814630304780403615149454300007f4141020408102041417f000004020102044040404040000102040020545454787f484444383844444420384444487f3854545418087e090102081454543c7f0804047800447d40002040443d00007f10284400417f40007c041804787c0804047838444444387c14141408081414187c7c080404084854545420043f4440203c4040207c1c2040201c3c4030403c44281028440c5050503c4464544c44000836410000007f0000004136080008082a1c08');
const dots = (ch, x, y, dx, dy) => { const c = DOTS[ch.charCodeAt(0) - 32]; if (!c) return ch.charCodeAt(0) === 223 ? dots('*', x, y, dx, dy) : ch === '\u00ff' ? `M${x} ${y}h${dx * 5}v${dy * 7}h${-dx * 5}z` : ''; let d = ''; for (let i = 0; i < 5; i++)for (let j = 0; j < 7; j++)if (c[i] >> j & 1) d += `M${(x + i * dx).toFixed(1)} ${(y + j * dy).toFixed(1)}h${(dx * .86).toFixed(2)}v${(dy * .88).toFixed(2)}h${(-dx * .86).toFixed(2)}z`; return d };
const SEG = (() => { const t = 3.3, h = (x1, x2, y) => `M${x1} ${y}l${t} ${-t}H${x2 - t}l${t} ${t}l${-t} ${t}H${x1 + t}z`, v = (x, y1, y2) => `M${x} ${y1}l${t} ${t}V${y2 - t}l${-t} ${t}l${-t} ${-t}V${y1 + t}z`; return [h(17, 47, 21), v(47.7, 21.8, 47.3), v(47.7, 48.7, 74.2), h(17, 47, 75), v(16.3, 48.7, 74.2), v(16.3, 21.8, 47.3), h(17, 47, 48)] })();

const LOOK = {
  uno: {
    mark(p, l) {
      const pwm = n => /^D(3|5|6|9|10|11)$/.test(n) ? `<tspan ${FONT} font-size="10" dy=".8">~</tspan><tspan dy="-.8"></tspan>` : '', pin = unoPins.map(([n, x, y]) => `<text transform="translate(${x * P + 2.4},${(y === 1 ? 1.72 : 14.32) * P}) rotate(-90)" text-anchor="${y === 1 ? 'end' : 'start'}" font-size="7.8" font-weight="600" ${SILK} fill="#fff">${pwm(n)}${n.replace(/^GND\d/, 'GND').replace(/^D/, '')}</text>`).join('');
      const led = (x, y, n, c, on, side) => (on ? `<circle cx="${x}" cy="${y}" r="13" fill="url(#glow-${c})"/><rect x="${x - 3}" y="${y - 2}" width="6" height="4" rx="1" fill="#fff" opacity=".9"/>` : '') + `<text x="${x + side * 8}" y="${y + 2.4}" text-anchor="${side > 0 ? 'start' : 'end'}" font-size="7" font-weight="600" ${SILK} fill="#fff">${n}</text>`;
      return pin + `<text x="205" y="118" text-anchor="middle" font-size="36" font-weight="700" letter-spacing="1" ${FONT} fill="#fff">UNO</text>${label(205, 131, 'WireItUp trainer board', 8.5)}${label(264, 57, 'DIGITAL (PWM ~)', 6.8)}
        ${led(257.6, 67.2, 'L', 'amber', l.led, 1)}${led(257.6, 79.2, 'TX', 'amber', 0, 1)}${led(257.6, 91.2, 'RX', 'amber', 0, 1)}${led(314.7, 57, 'ON', 'green', l.on, -1)}${label(212, 183, 'ATMEGA328P', 9, '#aeb3b8')}${label(14, 59.5, 'RESET', 5.4)}`;
    }
  },
  bb: {
    mark() {
      const t = (x, y, s, c = '#8b8f94', z = 7.5) => label(x * P, y * P, s, z, c), blue = '#2c62b8', red = '#c9302b';
      const nums = [1, 5, 10, 15, 20, 25, 30].map(c => t(c, 3.38, c) + t(c, 15.98, c)).join(''), rows = [...'abcdefghij'].map((r, i) => { const y = (i < 5 ? 4 + i : 6 + i) + .15; return t(.36, y, r) + t(30.64, y, r) }).join('');
      const rail = (y, c) => `<path d="M10 ${y * P}H486" stroke="${c}" stroke-width="1.1"/>`;
      return `<path d="M2 44.6H494M2 259.4H494" stroke="#000" stroke-opacity=".16" stroke-width="1.6"/><path d="M2 45.9H494M2 260.7H494" stroke="#fff" stroke-opacity=".7"/>${rail(.42, blue)}${rail(2.56, red)}${rail(16.44, blue)}${rail(18.58, red)}` + [[1, '−', blue], [2, '+', red], [17, '−', blue], [18, '+', red]].map(([y, s, c]) => t(.36, y + .2, s, c, 10) + t(30.64, y + .2, s, c, 10)).join('') + nums + rows;
    }
  },
  led: {
    draw(p, l) { const v = p.v, b = bright(l.mA); return l.dead ? pic('led-dead') + tag(p, 8, -56, 'Burned out') + plus : lamp(8, -28, 58, v, b) + pic('led-' + v) + (b > .02 ? pic(`led-${v}-on`, `opacity="${Math.min(1, b * 1.15).toFixed(2)}"`) + `<ellipse cx="8" cy="-27" rx="11" ry="14" fill="url(#core)" opacity="${b.toFixed(2)}"/>` : '') + plus }
  },
  rgb: {
    draw(p, l) {
      const m = (l.all || []).map(bright), b = Math.max(0, ...m), k = Math.max(...m, .001), c = `rgb(${[0, 1, 2].map(i => Math.round(255 * Math.pow((m[i] || 0) / k, .7)))})`, on = b > .02 && !l.dead;
      return (on ? `<circle cx="24" cy="-30" r="56" fill="${c}" opacity="${(.13 * b).toFixed(2)}"/><circle cx="24" cy="-30" r="36" fill="${c}" opacity="${(.2 * b).toFixed(2)}"/>` : '') + pic('rgb') + (on ? `<path d="M7.7 -13V-31.4a16.3 16.3 0 0 1 32.6 0V-13z" fill="${c}" opacity="${(.35 + .55 * b).toFixed(2)}"/><ellipse cx="24" cy="-28" rx="12" ry="14" fill="url(#core)" opacity="${(.8 * b).toFixed(2)}"/>` : '') + (l.dead ? tag(p, 24, -60, 'Burned out') : '') + legName(0, 14, 'R') + legName(16, 14, '−') + legName(32, 14, 'G') + legName(48, 14, 'B');
    }
  },
  res: {
    draw(p) { const s = String(p.v), b = [+s[0], +s[1], s.length - 2].map(k => k < 0 ? '#b8923a' : BAND[k]); return pic('res') + [[15.5, 3.3, 7.2, b[0]], [25.3, 3, 5.85, b[1]], [30.9, 3, 5.85, b[2]], [45.2, 3.3, 7.2, '#b8923a']].map(([x, w, h, c]) => `<rect x="${x}" y="${-h}" width="${w}" height="${h * 2}" rx=".6" fill="${c}"/><rect x="${x}" y="${-h}" width="${w}" height="${h * 2}" rx=".6" fill="url(#round)"/>`).join('') }
  },
  btn: { draw(p, l) { return pic('btn') + `<g transform="translate(16 24) scale(${l.down ? .92 : 1}) translate(-16 -24)">${pic('btn-cap')}</g>` + (l.down ? '<circle cx="16" cy="24" r="11" fill="#000" opacity=".35"/>' : '') } },
  sw: { draw(p) { return `<g transform="translate(${p.c.on ? 14.4 : 0} 0)">${pic('sw-lever')}</g>` + pic('sw') } },
  pot: { draw(p) { return pic('pot') + `<g transform="rotate(${p.c.pos * 2.7 - 135} 16 -31.7)">${pic('pot-knob')}</g>` } },
  cap: {
    draw(p, l) { return pic(l.dead ? 'cap-dead' : 'cap') + (l.dead ? tag(p, 8, -64, 'Blown') : `<g transform="translate(3.4,-14.5) rotate(-90)"><text font-size="8.6" font-weight="600" fill="#e8edf6" ${SILK}>${DEF.cap.vals.fmt(p.v)}</text><text y="7.4" font-size="6" font-weight="500" fill="#c3cde0" ${SILK}>25 V</text></g><path d="M20.4 -23h3.4M20.4 -33h3.4M20.4 -43h3.4" stroke="#1c2f5e" stroke-width="1.5"/>`) + plus }
  },
  dio: { mark: p => label(26, 2, '1N4007', 5.6, '#b4b9be', flip(p, 26, 0)), draw(p) { return pic('dio') + LOOK.dio.mark(p) } },
  npn: { draw(p) { const up = flip(p, 16, -26); return pic('to92') + `<g ${up}>${label(16, -27, '2N', 7.5, '#b4b9be')}${label(16, -19, '2222', 7.5, '#b4b9be')}</g>` + legName(0, 14, 'E') + legName(16, 14, 'B') + legName(32, 14, 'C') } },
  tmp: { draw(p) { return pic('to92') + `<g ${flip(p, 16, -26)}>${label(16, -27, 'TMP', 7.5, '#b4b9be')}${label(16, -19, '36', 7.5, '#b4b9be')}</g>` } },
  bat: { mark: p => `<path d="M8 75h80M8 128h80" stroke="#1d1f22" stroke-opacity=".5"/>` + label(48, 108, p.v + ' V', 26, INK) + label(48, 121, 'Battery', 8.5, INK) + label(26, 50, '+', 15) + label(69, 50, '−', 15) },
  tr: { mark: () => label(68, 16, '220 V~ in', 9, INK) + label(134, 16, '9 V~ out', 9, INK) + label(100, 183, 'Transformer 60 Hz', 8.5, INK) + label(210, 90, 'AC1', 8, INK) + label(210, 154, 'AC2', 8, INK) },
  reg: { mark: p => `<g ${flip(p, 16, -19.5)}>${label(16, -17.5, 'L7805', 9.5, '#c3c7cb')}${label(16, -11, '5 V 1.5 A', 5.4, '#9ba0a5')}</g>`, draw(p) { return pic('reg') + LOOK.reg.mark(p) } },
  load: { mark: p => label(32, 3.2, p.v + ' Ω 5 W', 9.5, '#2a2c2f', flip(p, 32, 0)), draw(p) { return pic('load') + LOOK.load.mark(p) } },
  ldr: { draw(p) { const k = p.c.light / 100; return lamp(8, -21, 40, 'yellow', Math.max(0, k - .4) * .9) + pic('ldr') + `<circle cx="8" cy="-21.1" r="15.4" fill="${k > .5 ? '#fff6c9' : '#0b0d12'}" opacity="${(k > .5 ? (k - .5) * .6 : (.5 - k) * 1.1).toFixed(2)}"/>` } },
  sonar: { mark: p => names('sonar', 38) + label(136, 74, 'HC-SR04', 9) + `<rect x="113" y="84" width="46" height="16" rx="3" fill="#0d1a2c" opacity=".85"/>` + label(136, 95.5, Math.round(p.c.cm) + ' cm', 10) },
  dht: { mark: () => names('dht', 34.5) },
  pir: { mark: p => names('pir', 34) + (p.c.move ? '<circle cx="64" cy="80" r="46" fill="url(#glow-amber)"/><circle cx="64" cy="80" r="42" fill="none" stroke="#ff9d2e" stroke-width="2"/>' : '') },
  buz: { draw(p, l) { return pic('buz') + (l.hz ? `<path d="M59 -52a22 22 0 0 1 0 28M66 -59a32 32 0 0 1 0 42M-11 -52a22 22 0 0 0 0 28M-18 -59a32 32 0 0 0 0 42" fill="none" stroke="${HI}" stroke-width="2" stroke-linecap="round"/>` : '') + label(9, -20, '+', 9, '#b4b9be') + plus } },
  servo: { draw(p, l) { const a = l.ang ?? 90; return pic('servo') + `<g transform="rotate(${-a} 92 83.2)">${pic('servo-horn')}</g>` + label(40, 118, Math.round(a) + '°', 11) } },
  motor: { draw(p, l) { return pic('motor') + `<g transform="rotate(${(((l.spin || 0) * 57.3) % 360).toFixed(1)} 64 80)">${pic('motor-fan')}</g>` } },
  lcd: {
    screen(p, l) {
      const s = l.lcd, on = s && s.bl; let d = '', cells = ''; const w = 23.7, dx = 3.95, dy = 4.7; range(2).forEach(r => range(16).forEach(c => { const x = 58.6 + c * w, y = 75 + r * 47; cells += `M${x} ${y}h${dx * 4.86}v${dy * 7.9}h${-dx * 4.86}z`; const ch = s ? s.buf[r][c] : ' '; if (ch && ch !== ' ') d += dots(ch, x, y, dx, dy) }));
      return `<rect x="49.6" y="63.2" width="396.8" height="105.6" fill="${on ? '#2457d8' : l.on ? '#1b3789' : '#182a5c'}"/><path d="${cells}" fill="#fff" opacity="${on ? .07 : .035}"/><path d="${d}" fill="${on ? '#eef4ff' : '#5f7bc4'}"/><path d="M49.6 63.2H300l-60 105.6H49.6z" fill="#fff" opacity=".035"/>`;
    },
    mark: (p, l) => names('lcd', 34) + label(426, 35, '16 × 2 I2C, address 0x27', 7) + LOOK.lcd.screen(p, l)
  },
  seg: { face(p, l) { const m = (l.all || []).map(bright); return `<g transform="translate(4.2 0) skewX(-5)">${SEG.map((d, i) => m[i] > .02 ? `<path d="${d}" fill="#ff2e22" stroke="#ff2e22" stroke-width="5" stroke-opacity="${(.3 * m[i]).toFixed(2)}"/><path d="${d}" fill="#ff6a5c" opacity="${(.45 + m[i] * .55).toFixed(2)}"/>` : `<path d="${d}" fill="#6b6664"/>`).join('')}<circle cx="59" cy="76" r="3.4" fill="${m[7] > .02 ? '#ff5a4c' : '#6b6664'}"/></g>` }, draw: (p, l) => pic('seg') + LOOK.seg.face(p, l) },
  ic: { mark: p => `<g ${flip(p, 49, 24)}>${label(50, 24, '74HC' + p.v.slice(2), 10.5, '#c3c7cb')}${label(50, 33.5, GATES[p.v][0], 7.5, '#9ba0a5')}</g>`, draw(p) { return pic('dip14') + LOOK.ic.mark(p) } },
  ne555: { mark: p => `<g ${flip(p, 25, 24)}>${label(26, 24, 'NE555P', 9.5, '#c3c7cb')}${label(26, 33.5, 'TIMER', 7, '#9ba0a5')}</g>`, draw(p) { return pic('dip8') + LOOK.ne555.mark(p) } }
};
for (const t in DEF) { const k = LOOK[t]; DEF[t].draw = k?.draw || ((p, l) => pic(t) + (k?.mark ? k.mark(p, l || {}) : '')) }
