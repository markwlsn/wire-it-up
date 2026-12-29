"""Speaker, light, distance and radio boards, relays, a lock, a pump and other loads."""
from kit import *
import parts_basic as B
from parts_mods import board, trim, terminal, led, smd, soic, pads, Z
from parts_mods import pcb
MATS |= {'cone': ('#2b2d30', .85, 0, {}), 'surround': ('#17181a', .6, 0, {}), 'dustcap': ('#3a3d41', .5, 0, {}), 'dhtwhite': ('#eceeef', .45, 0, {}), 'pumpwhite': ('#e4e8ea', .4, 0, {}), 'pumpblue': ('#1f6fb8', .4, 0, {}), 'zinc': ('#b9bec3', .34, 1, {}), 'zincdark': ('#8f959b', .4, 1, {}), 'vlens': ('#0b0b10', .05, 0, {})}
def _pair(M, x, y1, z=.45):
    """A red and a black lead from the pins at x and x + 1 into the part at y1"""
    for a, m in ((x, 'wred'), (x + 1, 'wblack')): M.wire([(a, -.1, z), (a, y1, z)], .19, m, .4); M.cyl(.13, -.12, .25, 'tin', (a, z), axis='y', bev=.03, segs=14)
def spk(M):
    c = (4, 5.0); _pair(M, 3, 1.6); M.lathe([(0, 0), (1.9, 0), (1.95, .1), (1.95, 1.3), (3.2, 1.9), (3.95, 2.0), (4.0, 2.06), (4.0, 2.4), (3.94, 2.46), (3.5, 2.46)], 'black', (*c, 0), segs=96, smooth=30)
    M.lathe([(3.52, 2.42), (3.3, 2.62), (3.02, 2.42)], 'surround', (*c, 0), segs=96, smooth=60); M.lathe([(3.04, 2.42), (1.2, 1.75), (1.0, 1.72)], 'cone', (*c, 0), segs=96, smooth=60)
    M.lathe([(1.22, 1.76)] + [(1.2 * math.cos(math.radians(t)), 1.72 + .62 * math.sin(math.radians(t))) for t in range(10, 91, 10)], 'dustcap', (*c, 0), segs=64, smooth=70)
    for i in range(4): t = math.radians(45 + 90 * i); M.cyl(.18, 2.44, 2.5, 'zinc', (c[0] + 3.74 * math.cos(t), c[1] + 3.74 * math.sin(t)), bev=.02, segs=20)
def dht22(M):
    board(M, 5, 9.4, 'pcbblack', [1, 2, 3], ()); T = Z + 2.3; M.box(.45, 4.55, 2.2, 9.1, Z, T, 'dhtwhite', .16)
    for r in range(7):
        y = 2.95 + r * .62
        for a, b in ((.85, 1.75), (2.0, 3.0), (3.25, 4.15)): M.box(a, b, y - .13, y + .13, T - .02, T + .012, 'hole', .008, seg=1)
    M.cyl(.28, T - .02, T + .014, 'hole', (2.5, 8.35), bev=.006, segs=28)
def bh1750(M):
    board(M, 6, 6.4, 'pcbblue', range(1, 6), ((.8, 5.6), (5.2, 5.6))); M.box(2.4, 3.6, 3.7, 4.9, Z, Z + .4, 'epoxy', .04); M.box(2.72, 3.28, 4.02, 4.58, Z + .39, Z + .412, 'vlens', .01)
    for x, y, m in ((1.4, 3.6, 'black'), (1.4, 4.4, 'tan'), (4.6, 3.6, 'tan'), (4.6, 4.4, 'black')): smd(M, x, y, .55, .3, Z, m)
def vl53(M):
    board(M, 7, 6.2, 'pcbblue', range(1, 7), ((.8, 5.4), (6.2, 5.4))); M.box(2.3, 4.7, 3.7, 4.95, Z, Z + .45, 'epoxy', .05)
    for x, r in ((2.85, .22), (4.05, .3)): M.cyl(r, Z + .44, Z + .458, 'vlens', (x, 4.32), bev=.004, segs=32)
    for x, y, m in ((1.3, 3.6, 'black'), (1.3, 4.4, 'tan'), (5.7, 3.6, 'tan'), (5.7, 4.4, 'black')): smd(M, x, y, .5, .28, Z, m)
def dac(M):
    board(M, 6, 6.4, 'pcbred', range(1, 6), ((.8, 5.6), (5.2, 5.6))); soic(M, 3.0, 3.9, 1.1, .8, 3, Z, .34)
    for x, y, m in ((1.3, 3.5, 'black'), (1.3, 4.3, 'tan'), (4.7, 3.5, 'tan'), (4.7, 4.3, 'black')): smd(M, x, y, .55, .3, Z, m)
def nrf(M):
    board(M, 9, 13.4, 'pcbblack', range(1, 9)); M.box(3.2, 5.8, 4.6, 7.2, Z, Z + .5, 'epoxy', .05); M.cyl(.12, Z + .49, Z + .505, 'grey', (3.55, 4.95), bev=.002, segs=16); M.box(6.3, 8.2, 5.2, 6.2, Z, Z + .9, 'crystal', .3, seg=5)
    for x, y, m in ((1.4, 3.6, 'tan'), (1.4, 4.6, 'black'), (1.4, 5.6, 'tan'), (2.4, 5.6, 'black'), (6.8, 3.8, 'tan'), (7.8, 3.8, 'black'), (3.2, 8.2, 'tan'), (4.4, 8.2, 'tan')): smd(M, x, y, .5, .28, Z, m)
    pts = [(1.0, 9.6), (1.0, 12.8)]
    for i in range(6): x = 1.0 + i * 1.15; pts += [(x + 1.15, 12.8 if i % 2 == 0 else 10.4), (x + 1.15, 10.4 if i % 2 == 0 else 12.8)]
    for j, ((a, b), (c, d)) in enumerate(zip(pts, pts[1:])): M.box(min(a, c) - .15, max(a, c) + .15, min(b, d) - .15, max(b, d) + .15, Z - .01, Z + .016 + .005 * (j % 2), 'gold', .002, seg=1)
    M.box(11, 19, .6, 13.4, 0, .9, 'case', .3, seg=5); M.box(11.2, 18.4, 2.0, 12.8, .85, 1.02, 'screen', .05); M.cyl(.34, .85, 6.4, 'black', (18.2, 1.3), bev=.12, segs=28); M.cyl(.45, .85, 1.7, 'gold', (18.2, 1.3), bev=.08, segs=28)
def relay4(M):
    board(M, 26, 14.2, 'pcbblue', range(10, 16), ((.75, 1.4), (25.25, 1.4)))
    for k in range(4): x = 2 + k * 6; led(M, x + 2.0, 3.1); smd(M, x + .6, 3.1, .55, .3, Z); M.box(x + 2.8, x + 3.6, 2.8, 3.4, Z, Z + .4, 'epoxy', .04); M.box(x - .7, x + 4.7, 3.9, 10.4, Z, Z + 5.8, 'servo', .12); terminal(M, x - .95, [x, x + 2, x + 4], 11.0, 15)
def abuz(M):
    board(M, 4, 7.6, 'pcbblack', [1, 2, 3]); smd(M, .9, 2.7, .55, .3, Z); M.box(2.5, 3.3, 2.5, 3.0, Z, Z + .4, 'epoxy', .04); c = (2, 5.3)
    M.lathe([(0, Z), (1.85, Z), (1.9, Z + .08), (1.9, Z + 3.0), (1.82, Z + 3.1), (.5, Z + 3.1)], 'black', (*c, 0), segs=72, smooth=30); M.lathe([(.52, Z + 3.1), (.48, Z + 3.0), (0, Z + 3.0)], 'hole', (*c, 0), segs=40); M.lathe([(.62, Z + 3.09), (.7, Z + 3.14), (.78, Z + 3.09)], 'dustcap', (*c, 0), segs=48)
def ring(M):
    c = (6, 8.1); M.lathe([(2.75, Z - .32), (5.35, Z - .32), (5.38, Z - .28), (5.38, Z - .04), (5.35, Z), (2.75, Z), (2.72, Z - .04), (2.72, Z - .28), (2.75, Z - .32)], 'pcbblack', (*c, 0), segs=120, smooth=30); M.box(4.3, 7.7, .6, 3.6, Z - .325, Z - .006, 'pcbblack', .05); M.header([5, 6, 7], .8, Z + .55)
    for i in range(12):
        t = 2 * math.pi * (i / 12 - .25); x, y = c[0] + 4.05 * math.cos(t), c[1] + 4.05 * math.sin(t); w = .8; k = math.cos(t), math.sin(t)
        M.prism([(x + a * k[0] - b * k[1], y + a * k[1] + b * k[0]) for a, b in ((-w, -w), (w, -w), (w, w), (-w, w))], Z, Z + .52, 'gluewhite', bev=.05); M.lathe([(0, Z + .5), (.58, Z + .5), (.64, Z + .528)], 'phosphor', (x, y, 0), segs=36)
def solbolt(M): M.prism([(8.9, 3.1), (10.3, 3.1), (11, 3.9), (11, 6.1), (8.9, 6.1)], 1.2, 2.9, 'zinc', bev=.06, node='bolt')
def sol(M, bolt=True):
    _pair(M, 3, 1.8); M.box(0, 9.2, 1.4, 8.4, 0, .35, 'zinc', .06); M.box(0, .35, 1.4, 8.4, 0, 4.0, 'zinc', .06); M.box(8.85, 9.2, 1.4, 8.4, 0, 4.0, 'zinc', .06); M.box(.3, 8.9, 1.4, 1.75, 0, 1.4, 'zinc', .05); M.box(.3, 8.9, 8.05, 8.4, 0, 1.4, 'zinc', .05)
    M.box(1.2, 7.2, 2.4, 7.4, .5, 4.3, 'tape', .3, seg=4); M.box(.8, 1.25, 2.2, 7.6, .4, 4.45, 'white', .06); M.box(7.15, 7.6, 2.2, 7.6, .4, 4.45, 'white', .06); M.cyl(.75, 7.5, 9.0, 'zincdark', (4.6, 2.05), axis='x', bev=.06, segs=40)
    if bolt: solbolt(M)
def pump(M):
    _pair(M, 3, 2.0); M.lathe([(0, 0), (3.7, 0), (3.85, .15), (3.85, 3.6), (3.65, 3.85), (0, 3.85)], 'pumpwhite', (3.95, 5.9, 0), segs=96, smooth=30); M.lathe([(0, 3.8), (2.5, 3.8), (2.6, 3.9), (2.6, 4.7), (2.45, 4.85), (0, 4.85)], 'pumpblue', (3.95, 5.9, 0), segs=72, smooth=30)
    for i in range(8): t = math.pi * i / 4; M.box(3.95 + 1.6 * math.cos(t) - .13, 3.95 + 1.6 * math.cos(t) + .13, 5.9 + 1.6 * math.sin(t) - .13, 5.9 + 1.6 * math.sin(t) + .13, 4.83, 4.87, 'hole', .01, seg=1)
    M.lathe([(0, 6.6), (.85, 6.6), (.9, 6.7), (.9, 8.8), (.8, 9.0), (.55, 9.0), (.5, 8.8), (0, 8.8)], 'pumpwhite', (0, 3.3, 1.9), 'x', segs=48, smooth=30)
def vibm(M):
    for x, m in ((1, 'wred'), (2, 'wblack')): M.wire([(x, -.1, .3), (x, .9, .3), (1.35 + (x - 1) * .7, 1.7, .35)], .14, m, .3); M.cyl(.1, -.12, .25, 'tin', (x, .3), axis='y', bev=.03, segs=14)
    M.lathe([(0, 0), (1.62, 0), (1.7, .08), (1.7, .92), (1.6, 1.02), (0, 1.02)], 'zinc', (1.7, 2.9, 0), segs=80, smooth=30); M.lathe([(.35, 1.02), (.4, 1.05), (.45, 1.02)], 'zincdark', (1.7, 2.9, 0), segs=40)
_bx = lambda w, h, t=.5, **k: ((-.6, -.8, w + .8, h + .9), dict(tilt=t, **k))
_ = {'spk': (spk, 8, 9), 'dht22': (dht22, 5, 9.4), 'bh1750': (bh1750, 6, 6.4), 'vl53': (vl53, 7, 6.2), 'dac': (dac, 6, 6.4), 'nrf': (nrf, 19, 13.4), 'relay4': (relay4, 26, 14.9), 'abuz': (abuz, 4, 7.6), 'ring': (ring, 11.4, 13.5), 'pump': (pump, 9.2, 10), 'vibm': (vibm, 3.5, 4.7)}
PICS = {n: (f, (), *_bx(w, h, .35 if n == 'relay4' else .55, ppp=44 if w < 12 else 38)) for n, (f, w, h) in _.items()} | {'sol': (sol, (False,), *_bx(11, 8.6, .5, ppp=44)), 'sol-bolt': (solbolt, (), (8.6, 2.8, 11.3, 6.4), dict(shadow=False))}
MODELS = {n: (f, ()) for n, (f, w, h) in _.items()} | {'sol': (sol, ())}
