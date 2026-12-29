"""Electrical parts: glass diodes, capacitors, coils, protection, bigger chips, and the bench instruments."""
from kit import *
import parts_basic as B
MATS |= {
    'glassamber': ('#c4541c', .1, 0, {'glass': .35}), 'disc': ('#cf8a2c', .5, 0, {}), 'coilgreen': ('#3f9a63', .4, 0, {}), 'bulbglass': ('#f6efe0', .06, 0, {'glass': .85}), 'brass': ('#d3a24b', .3, 1, {}), 'filament': ('#6a4a2a', .5, .4, {}), 'fuseglass': ('#e4edf0', .06, 0, {'glass': .85}),
    'casegrey': ('#3a4148', .5, 0, {}), 'casefront': ('#2a3037', .55, 0, {}), 'postred': ('#c9302b', .3, 0, {}), 'postblack': ('#17181a', .35, 0, {}), 'postblue': ('#2b56b5', .3, 0, {}), 'cell': ('#14264f', .22, 0, {}), 'cellgap': ('#dfe5ee', .5, 0, {}), 'ntcgreen': ('#26463a', .5, 0, {}), 'pdlens': ('#241a24', .1, 0, {'glass': .3}), 'relayblue': ('#123f86', .5, 0, {}),
}
def _legs(M, a, b, z=.5, r=.09, end=(0, 4)):
    for x, i in zip(end, (a, b)): M.wire([(x, 0, -.06), (x, 0, z), (i, 0, z)], r, 'tin', .28); M.cyl(r, -1.2, -.06, 'tin', (x, 0), bev=.02, segs=10, hide='pic')
def _bead(r, a, b, z): k = r * .55; return [(0, a), (r * .55, a + .02), (r * .87, a + k * .35), (r, a + k), (r, b - k), (r * .87, b - k * .35), (r * .55, b - .02), (0, b)]
def glass(M):
    _legs(M, 1.2, 2.8); M.lathe(_bead(.36, 1.15, 2.85, .5), 'glassamber', (0, 0, .5), 'x', 40, smooth=60); M.lathe([(.355, 2.36), (.368, 2.37), (.368, 2.6), (.355, 2.61)], 'black', (0, 0, .5), 'x', 40); M.cyl(.2, 1.35, 2.65, 'steel', (0, .5), axis='x', bev=.05, segs=24)
def ccap(M):
    M.leads([0, 1], .7); M.lathe([(0, -.24), (.5, -.23), (.84, -.17), (.95, -.05), (.95, .05), (.84, .17), (.5, .23), (0, .24)], 'disc', (.5, 0, 1.5), 'y', 56, smooth=70)
    for x in (0, 1): M.sphere(.2, (x, 0, .72), 'disc', squash=1.5, segs=20)
def ntc(M):
    M.leads([0, 1], .75); M.lathe([(0, -.22), (.4, -.21), (.68, -.14), (.76, 0), (.68, .14), (.4, .21), (0, .22)], 'ntcgreen', (.5, 0, 1.3), 'y', 48, smooth=70)
    for x in (0, 1): M.sphere(.17, (x, 0, .72), 'ntcgreen', squash=1.5, segs=20)
def ind(M):
    _legs(M, .8, 3.2, .52); half = [(.2, .66), (.42, .7), (.55, .82), (.58, 1.0)]; M.lathe([(0, .65)] + half + [(.52, 1.15), (.52, 2.85)] + [(r, 4 - x) for r, x in reversed(half)] + [(0, 3.35)], 'coilgreen', (0, 0, .52), 'x', 56, smooth=50)
def fuse(M):
    for x in (0, 4): M.box(x - .1, x + .1, -.1, .1, -1.2, .3, 'tin', .02, hide='pic')
    for a, b in ((-.05, .85), (3.15, 4.05)): M.cyl(.5, a, b, 'tin', (0, .55), axis='x', bev=.07)
    M.lathe([(.44, .8), (.46, .82), (.46, 3.18), (.44, 3.2)], 'fuseglass', (0, 0, .55), 'x', 48); M.wire([(.8, 0, .55), (1.6, 0, .6), (2.4, 0, .5), (3.2, 0, .55)], .045, 'silver', .3, 8)
def bulb(M):
    M.leads([0, 1], .7); c = .5; M.lathe([(0, .62), (.62, .64), (.7, .72), (.7, 1.3), (.64, 1.38), (0, 1.4)], 'brass', (c, 0, 0), segs=56)
    for i in range(3): M.lathe([(.69, .8 + i * .19), (.75, .85 + i * .19), (.69, .9 + i * .19)], 'brass', (c, 0, 0), segs=48)
    R = .98; M.lathe([(.62, 1.38), (.64, 1.5)] + [(R * math.sin(math.radians(t)), 2.36 - R * math.cos(math.radians(t))) for t in range(46, 181, 9)], 'bulbglass', (c, 0, 0), segs=64, smooth=70)
    for x in (.22, .78): M.wire([(x, 0, 1.38), (x, 0, 2.2)], .035, 'tin')
    pts = [(.22 + .56 * i / 16, .06 * math.sin(i * 1.57), 2.2 + .1 * math.cos(i * 1.57) + .16 * math.sin(math.pi * i / 16)) for i in range(17)]; M.wire(pts, .03, 'filament', .02, 8)
def bridge(M):
    for x in range(4): M.wire([(x, 0, -.06), (x, 0, .8)], .11, 'tin'); M.cyl(.1, -1.2, -.06, 'tin', (x, 0), bev=.02, segs=10, hide='pic')
    M.prism([(-.7, .6), (3.7, .6), (3.7, 2.4), (3.3, 2.8), (-.7, 2.8)], -.42, .42, 'epoxy', axis='y', bev=.06); M.cyl(.09, .415, .43, 'rubber', (-.4, 2.5), axis='y', bev=.004, segs=20)
def pdiode(M):
    M.leads([0, 1], .8); B.dome(M, .5, .8, .72, .92, 'pdlens', top=2.6)
def bar(M):
    for x in range(10):
        for y in (0, 3): M.box(x - .12, x + .12, y - .1, y + .1, -1.1, .4, 'tin', .02)
    M.box(-.5, 9.5, .32, 2.68, .12, 1.9, 'white', .05); M.box(-.5, 9.5, .32, 2.68, 1.85, 2.0, 'segface', .05)
    for x in range(10): M.box(x - .32, x + .32, .78, 2.22, 1.98, 2.015, 'leddead', .02)
def rly(M):
    for x, y in ((0, 0), (0, 3), (3, 3), (6, 3), (6, 0)): M.box(x - .16, x + .16, y - .06, y + .06, -1.1, .3, 'tin', .02)
    M.box(-.8, 6.8, -1.4, 4.4, .12, 5.9, 'relayblue', .14); M.box(-.55, 6.55, -1.15, 4.15, 5.86, 5.905, 'relayblue', .04)
def _case(M, posts):
    M.box(0, 16, .6, 10.6, 0, 1.0, 'casefront', .22); M.box(.7, 12.7, 2.7, 9.5, .95, 1.6, 'casegrey', .12); M.box(1.0, 12.4, 3.0, 9.2, 1.56, 1.615, 'hole', .02)
    for x, m in posts: M.box(x - .14, x + .14, -.42, 1.0, .5, .62, 'gold', .03, seg=2); M.cyl(.42, .98, 1.5, m, (x, 1.35), bev=.08, segs=32); M.cyl(.2, 1.45, 1.6, 'gold', (x, 1.35), bev=.04, segs=24)
    for x in (.6, 15.4):
        for y in (1.2, 10.0): M.cyl(.18, .97, 1.03, 'steel', (x, y), bev=.03, segs=20)
def _knob(M, x, y, r):
    pts = [(x + (r if i % 4 < 2 else r * .94) * math.sin(math.pi * i / 36), y + (r if i % 4 < 2 else r * .94) * math.cos(math.pi * i / 36)) for i in range(72)]; M.prism(pts, .98, 1.9, 'black', bev=.05, smooth=50); M.cyl(r * .8, 1.86, 2.0, 'grey', (x, y), bev=.06); M.box(x - .05, x + .05, y - r * .75, y - r * .2, 1.99, 2.015, 'print', .01)
def lab(M): _case(M, ((5, 'postred'), (8, 'postblack'), (11, 'postblue'))); _knob(M, 14.3, 5.9, .95); _knob(M, 14.3, 8.7, .95)
def gen(M): _case(M, ((5, 'postred'), (9, 'postblack'))); _knob(M, 14.3, 4.2, .85); _knob(M, 14.3, 6.5, .85); _knob(M, 14.3, 8.8, .85)
def trct(M):
    M.wire([(1.4, 9.2, .9), (-.6, 9.8, .6), (-1.6, 11.4, .35), (-2.2, 13.4, .35), (-3.3, 14.1, .35)], .36, 'wblack', 1.4, 16); M.box(0, 14.4, 0, 12, 0, .8, 'tan', .1)
    for x in (.9, 13.5):
        for y in (.9, 11.1): M.cyl(.36, .75, 1.0, 'steel', (x, y), bev=.1); M.box(x - .28, x + .28, y - .05, y + .05, .98, 1.004, 'hole', .003)
    n = 22
    for i in range(n): z = .95 + i * .22; g = .03 * (i % 2); M.box(1.6 + g, 11 - g, 1.5 + g, 10.5 - g, z, z + .205, 'iron', .02, seg=1)
    for x, m in ((4.25, 'enamel'), (8.35, 'enamel2')):
        M.box(x - 1.45, x + 1.45, 2.4, 9.6, 1.4, 7.2, 'bobbin', .12); M.box(x - 1.2, x + 1.2, 2.55, 9.45, 1.6, 7.3, m, .3, seg=4)
        for i in range(17): y = 2.95 + i * .38; M.cyl(.2, x - 1.16, x + 1.16, m, (y, 7.32), axis='x', bev=.1, segs=14)
        M.box(x - 1.24, x + 1.24, 5.1, 6.9, 7.3, 7.56, 'tape', .1)
    for y, m in ((3, 'wred'), (6, 'wblack'), (9, 'wblue')):
        M.box(12.0, 14.1, y - .95, y + .95, .8, 3.2, 'term', .09); M.cyl(.5, 3.15, 3.25, 'steel', (12.85, y), bev=.05); M.box(12.42, 13.28, y - .06, y + .06, 3.24, 3.256, 'hole', .003); M.box(14.0, 15.2, y - .14, y + .14, 2.1, 2.36, 'tin', .05); M.wire([(9.4, y + .5, 6.6), (11.2, y + .3, 6), (12.1, y, 2.4)], .15, m, .8)
def solar(M):
    M.box(0, 12, .6, 15, 0, 1.0, 'shell', .12); M.box(.5, 11.5, 2.6, 14.5, .9, 1.02, 'cellgap', .02)
    for i in range(4):
        for j in range(6): x = .62 + i * 2.72; y = 2.72 + j * 1.95; M.box(x, x + 2.6, y, y + 1.85, .98, 1.05, 'cell', .03, seg=1); [M.box(x + .85 * k + .42, x + .85 * k + .46, y + .05, y + 1.8, 1.045, 1.056, 'silver', .004, seg=1) for k in range(3)]
    for x, m in ((5, 'postred'), (7, 'postblack')): M.box(x - .14, x + .14, -.42, .9, .5, .62, 'gold', .03, seg=2)
_L = dict(lay=1, floor=-.95)
PICS = {'glass': (glass, (), (-.4, -.9, 4.4, .9), {}), 'ccap': (ccap, (), (-.9, -2.9, 1.9, .5), dict(lay=1, floor=-.35)), 'ntc': (ntc, (), (-.8, -2.5, 1.8, .5), dict(lay=1, floor=-.35)), 'ind': (ind, (), (-.4, -1, 4.4, 1), {}), 'fuse': (fuse, (), (-.4, -.9, 4.4, .9), {}), 'bulb': (bulb, (), (-1, -3.8, 2, .5), dict(lay=1, floor=-1.05)),
        'bridge': (bridge, (), (-1.1, -3.2, 4.1, .5), dict(lay=1, floor=-.5)), 'pdiode': (pdiode, (), (-.9, -3.1, 1.9, .5), _L), 'bar': (bar, (), (-.9, -.5, 9.9, 3.5), {}), 'rly': (rly, (), (-1.3, -1.9, 7.4, 5.2), dict(tilt=.3)), 'dip6': (B.dip, (6,), (-.8, -.4, 2.8, 3.4), {}), 'dip20': (B.dip, (20,), (-.8, -.4, 9.8, 3.4), {}),
        'lab': (lab, (), (-.6, -.9, 16.7, 11.5), dict(ppp=38, tilt=.6)), 'gen': (gen, (), (-.6, -.9, 16.7, 11.5), dict(ppp=38, tilt=.6)), 'trct': (trct, (), (-3.6, -.6, 15.6, 14.7), dict(ppp=40, tilt=.35)), 'solar': (solar, (), (-.6, -.9, 12.7, 15.9), dict(ppp=38, tilt=.6))}
MODELS = {n: (f, a) for n, (f, a, b, o) in PICS.items()}
# ---------- Logic trainer boards ----------
from parts_mods import board, led as smdled, smd, soic, Z
def lsw(M):
    board(M, 11, 7.4, 'pcbblack', range(1, 11), ((.6, 1.5), (10.4, 1.5)))
    for i in range(8):
        x = 3 + i; M.box(x - .42, x + .42, 2.75, 5.85, Z, Z + .55, 'black', .06); M.box(x - .3, x + .3, 2.9, 5.7, Z + .5, Z + .56, 'hole', .02)
    for i in range(8): x = 10 - i; M.box(x - .26, x + .26, 4.35, 5.65, Z + .5, Z + 1.05, 'white', .08, node=f't{i}')
def lled(M):
    board(M, 10, 7.4, 'pcbblack', range(1, 10), ((.5, 6.8), (9.5, 6.8)))
    for i in range(8): x = 2 + i; M.lathe([(0, Z), (.36, Z), (.36, Z + .3)] + [(.34 * math.cos(math.radians(t)), Z + .3 + .34 * math.sin(math.radians(t))) for t in range(0, 91, 15)], 'ledred', (x, 3.75, 0), segs=28); smd(M, x, 5.0, .3, .55, Z)
def pulser(M):
    board(M, 6, 7.4, 'pcbblack', [2, 3, 4], ((.6, 6.8), (5.4, 6.8))); smdled(M, 1.1, 3.2); M.box(2.3, 4.5, 3.65, 5.85, Z, Z + 1.0, 'black', .1); M.cyl(.72, Z + .9, Z + 1.55, 'red', (3.4, 4.75), bev=.1); soic(M, 1.2, 4.6, 1.2, 1.1, 4, Z, .28)
def dsw(M):
    for x in range(8):
        for y in (0, 3): M.box(x - .12, x + .12, y - .1, y + .1, -1.1, .5, 'tin', .02); M.box(x - .12, x + .12, *((0, .6) if y == 0 else (2.4, 3)), .42, .52, 'tin', .02)
    M.box(-.5, 7.5, .4, 2.6, .15, 1.3, 'red', .06)
    for x in range(8): M.box(x - .28, x + .28, .78, 2.22, 1.27, 1.305, 'hole', .02)
def _b(w, h, **k): return (-.55, -.9, w + .7, h + .85), dict(ppp=44, **k)
for _n, _f, _w in (('lsw', lsw, 11), ('lled', lled, 10), ('pulser', pulser, 6)): PICS[_n] = (_f, (), *_b(_w, 7.4)); MODELS[_n] = (_f, ())
PICS['lsw'] = (lambda M: [lsw(M), None][1], (), *_b(11, 7.4)); PICS |= {'dsw': (dsw, (), (-.9, -.5, 7.9, 3.5), {}), 'dip24': (B.dip, (24,), (-.8, -.4, 11.8, 3.4), {})}; MODELS |= {'dsw': (dsw, ()), 'dip24': (B.dip, (24,))}
