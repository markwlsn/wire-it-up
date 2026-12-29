"""Plug-in modules: sensors, displays, drivers. Every board is x: 0 to w and y: .6 to h, with its top at z = 1."""
from kit import *
from parts_big import pcb, smd, soic, hole, pads, ecap
Z = 1
MATS.update({'pcbred': ('#8c1f1f', .62, 0, {}), 'oled': ('#07090c', .12, 0, {}), 'keylight': ('#d5d9dc', .5, 0, {}), 'keyred': ('#b8322b', .5, 0, {}), 'keyblue': ('#2a62ad', .5, 0, {}), 'dot': ('#b9b4ac', .5, 0, {}), 'lensblack': ('#0c0c0f', .08, 0, {}), 'brass': ('#c9a24a', .3, 1, {}), 'phosphor': ('#efe6b8', .35, 0, {}), 'gluewhite': ('#f1f1ee', .4, 0, {})})
def trim(M, x, y, z=Z):
    M.box(x - .95, x + .95, y - .95, y + .95, z, z + 1.7, 'blue', .07); M.cyl(.44, z + 1.62, z + 1.8, 'brass', (x + .2, y - .15), bev=.05, segs=28); M.box(x - .12, x + .52, y - .21, y - .09, z + 1.78, z + 1.806, 'hole', .003)
def board(M, w, h, col, pins, holes=()): pcb(M, w, h - .6, Z, col, holes); M.header(pins, .8, Z + .55)
def led(M, x, y): smd(M, x, y, .6, .34, Z, 'smdled', .22)
def bulb(M, x, y0, m, r=.95):
    """A 5 mm LED lying on the edge of the board, looking outwards"""
    z = Z + r + .05; M.lathe([(0, y0), (r + .16, y0), (r + .16, y0 + .35), (r, y0 + .38), (r, y0 + 2.0)] + [(r * math.cos(math.radians(t)), y0 + 2.0 + r * math.sin(math.radians(t))) for t in range(10, 91, 10)], m, (x, 0, z), 'y', segs=40)
    for d in (-.35, .35): M.wire([(x + d, y0 + .05, z), (x + d, y0 - .5, z), (x + d, y0 - .5, Z)], .1, 'tin', .2, 8)
def small(M, w, h, col, pins, tx, cx):
    board(M, w, h, col, pins); trim(M, tx, 4.1); soic(M, cx, 4.2, 1.5, 1.2, 4, Z, .36); led(M, 1.0, 2.75); led(M, w - 1.0, 2.75); smd(M, cx, 5.75, .55, .3, Z); smd(M, cx + .75, 5.75, .55, .3, Z, 'tan', .24)
def terminal(M, x0, xs, y0, pin, m='term', h=3.2):
    """Screw terminals along the bottom edge, with a stub where the wire goes in"""
    M.box(x0, x0 + 2 * len(xs) - .1, y0, y0 + 3.0, Z, Z + h, m, .08)
    for x in xs: M.cyl(.6, Z + h - .1, Z + h + .06, 'steel', (x, y0 + 1.4), bev=.06, segs=28); M.box(x - .5, x + .5, y0 + 1.33, y0 + 1.47, Z + h + .05, Z + h + .068, 'hole', .003); M.box(x - .55, x + .55, y0 + 2.98, y0 + 3.012, Z + .2, Z + 1.3, 'hole', .02); M.box(x - .16, x + .16, y0 + 2.4, pin + .1, Z + .42, Z + .68, 'tin', .04)

def soil(M):
    M.prism([(.25, .6), (3.75, .6), (4, .85), (4, 13.9), (2.25, 15.75), (1.75, 15.75), (0, 13.9), (0, .85)], Z - .32, Z, 'pcbblack', bev=.05); M.header([1, 2, 3], .8, Z + .55); soic(M, 1.3, 3.6, 1.2, 1.0, 4, Z, .3); smd(M, 2.9, 3.3, .3, .55, Z); smd(M, 2.9, 4.2, .3, .55, Z, 'tan', .24); smd(M, 1.3, 4.9, .55, .3, Z, 'tan', .24)
def water(M):
    board(M, 4, 13.4, 'pcbred', [1, 2, 3]); led(M, 3.2, 2.9); smd(M, 1.0, 2.9, .55, .3, Z); smd(M, 2.1, 3.7, .7, .5, Z, 'epoxy', .3)
    for i in range(10): x = .53 + i * .327; M.box(x - .085, x + .085, 5.1 + (.35 if i % 2 else 0), 12.9 - (0 if i % 2 else .35), Z - .01, Z + .014, 'tin', .006, seg=1)
    for y, a in ((5.15, 0), (12.85, 1)): M.box(.45 + a * .327, 3.22 + a * .327, y - .07, y + .07, Z - .01, Z + .013, 'tin', .005, seg=1)
def gas(M):
    board(M, 8, 11, 'pcbblue', [2, 3, 4, 5], ((.8, 1.4), (7.2, 1.4))); led(M, 1.2, 3.1); led(M, 6.8, 3.1); trim(M, 1.5, 9.75); soic(M, 5.9, 9.8, 1.9, 1.4, 4, Z, .42); smd(M, 3.5, 9.6, .3, .55, Z); smd(M, 4.1, 9.6, .3, .55, Z, 'tan', .24)
    c = (4, 6.0); M.lathe([(0, Z), (2.5, Z), (2.5, Z + .5), (2.3, Z + .6), (2.3, Z + 3.4), (2.1, Z + 3.75), (1.75, Z + 3.85), (1.7, Z + 3.75), (1.7, Z + 3.5), (0, Z + 3.5)], 'can', (*c, 0), segs=64, smooth=30); M.cyl(1.7, Z + 3.3, Z + 3.52, 'rubber', c, bev=0)
    for i in range(-6, 7): d = i * .26; w = math.sqrt(max(0, 1.7 ** 2 - d * d)); M.box(c[0] - w, c[0] + w, c[1] + d - .05, c[1] + d + .05, Z + 3.66, Z + 3.73, 'steel', .02, seg=1); M.box(c[0] + d - .05, c[0] + d + .05, c[1] - w, c[1] + w, Z + 3.69, Z + 3.76, 'steel', .02, seg=1)
def flame(M): small(M, 5, 7.6, 'pcbblue', [1, 2, 3, 4], 3.6, 1.5); bulb(M, 2.5, 7.3, 'lensblack')
def sound(M):
    small(M, 5, 9.6, 'pcbred', [1, 2, 3, 4], 3.6, 1.5); M.lathe([(0, Z), (1.3, Z), (1.36, Z + .06), (1.36, Z + 1.5), (1.28, Z + 1.6), (1.0, Z + 1.6), (.96, Z + 1.5), (0, Z + 1.5)], 'can', (2.5, 7.9, 0), segs=48); M.cyl(.96, Z + 1.4, Z + 1.56, 'rubber', (2.5, 7.9), bev=.04)
def irs(M): board(M, 4, 7.6, 'pcbblue', [1, 2, 3]); trim(M, 2.7, 4.1); soic(M, 1.0, 4.2, 1.3, 1.1, 4, Z, .3); led(M, .9, 2.75); led(M, 3.1, 2.75); smd(M, 1.0, 5.6, .55, .3, Z); bulb(M, 1.0, 7.3, 'ledwhite', .84); bulb(M, 3.0, 7.3, 'lensblack', .84)
def touch(M): board(M, 4, 6.4, 'pcbblue', [1, 2, 3]); M.lathe([(1.18, Z + .003), (1.3, Z + .012), (1.42, Z + .003)], 'print', (2, 4.5, 0), segs=48); M.lathe([(0, Z + .008), (1.0, Z + .008), (1.02, Z)], 'gold', (2, 4.5, 0), segs=48)
def joy(M, cap=True):
    board(M, 8, 10.4, 'pcbblack', [2, 3, 4, 5, 6], ((.8, 1.5), (7.2, 1.5), (.8, 9.6), (7.2, 9.6))); c = (4, 6.1); M.box(1.7, 6.3, 3.8, 8.4, Z, Z + 2.3, 'epoxy', .14); M.box(.75, 1.75, 4.5, 7.7, Z, Z + 1.9, 'black', .1); M.box(2.4, 5.6, 8.35, 9.3, Z, Z + 1.9, 'black', .1); M.box(6.3, 6.6, 5.2, 7.0, Z, Z + 1.2, 'tin', .05)
    M.lathe([(2.05, Z + 2.25), (2.0, Z + 2.5), (1.6, Z + 3.0), (.9, Z + 3.3), (0, Z + 3.35)], 'rubber', (*c, 0), segs=56)
    if cap: joycap(M)
def joycap(M):
    c = (4, 6.1); M.cyl(.6, Z + 2.9, Z + 4.4, 'black', c, bev=.05, node='cap'); M.lathe([(0, Z + 4.3), (1.5, Z + 4.35), (1.85, Z + 4.6), (1.9, Z + 4.85), (1.75, Z + 5.1), (1.55, Z + 5.18), (1.35, Z + 5.1), (.8, Z + 4.98), (0, Z + 4.95)], 'black', (*c, 0), node='cap', segs=64)
    for i in range(24): t = 2 * math.pi * i / 24; M.cyl(.09, Z + 4.55, Z + 4.98, 'epoxy', (c[0] + 1.88 * math.cos(t), c[1] + 1.88 * math.sin(t)), bev=.04, segs=8, node='cap')
def keypad(M):
    pcb(M, 13, 13.9, Z, 'pcbblack'); M.header(range(3, 11), .8, Z + .55)
    for r in range(4):
        for c in range(4): x, y = .95 + c * 2.87, 2.75 + r * 2.9; M.box(x, x + 2.5, y, y + 2.5, Z, Z + .62, 'keyred' if c == 3 else 'keyblue' if r == 3 and c != 1 else 'keylight', .16, seg=4)
def oled(M):
    board(M, 11, 11.4, 'pcbblue', [4, 5, 6, 7], ((.85, 1.45), (10.15, 1.45), (.85, 10.6), (10.15, 10.6))); M.box(.35, 10.65, 2.6, 9.7, Z, Z + .5, 'oled', .05); M.box(3.4, 7.6, 9.6, 10.7, Z, Z + .12, 'tan', .03)
def tm(M): board(M, 13, 8, 'pcbblue', [5, 6, 7, 8]); M.box(.4, 12.6, 2.45, 7.6, Z, Z + 2.5, 'black', .07); M.box(.5, 12.5, 2.55, 7.5, Z + 2.4, Z + 2.515, 'segface', .03)
def matrix(M):
    board(M, 12, 14.6, 'pcbgreen', [4, 5, 6, 7, 8]); M.box(.05, 11.95, 2.6, 14.5, Z, Z + 2.4, 'black', .06)
    for r in range(8):
        for c in range(8): M.cyl(.56, Z + 2.35, Z + 2.43, 'dot', (.81 + c * 1.483, 3.36 + r * 1.483), bev=.03, segs=24, hide='3d')
def traffic(M):
    board(M, 5, 14.2, 'pcbblack', [1, 2, 3, 4])
    for y, m in ((4.4, 'ledred'), (8.0, 'ledyellow'), (11.6, 'ledgreen')): M.lathe([(0, Z), (1.6, Z), (1.6, Z + .4), (1.42, Z + .45), (1.42, Z + 1.3)] + [(1.42 * math.cos(math.radians(t)), Z + 1.3 + 1.2 * math.sin(math.radians(t))) for t in range(10, 91, 10)], m, (2.5, y, 0), segs=56); smd(M, .5, y + 1.7, .3, .55, Z)
def neo(M):
    board(M, 18, 5.6, 'pcbblack', [1, 2, 3], ((9, 1.5), (17.2, 1.5)))
    for i in range(8):
        x = 1.85 + i * 2.04; M.box(x - .85, x + .85, 2.75, 4.45, Z, Z + .52, 'gluewhite', .06); M.lathe([(0, Z + .5), (.62, Z + .5), (.68, Z + .528)], 'phosphor', (x, 3.6, 0), segs=36); smd(M, x + 1.02, 5.05, .3, .5, Z, 'tan', .2) if i < 7 else None
def relay(M):
    board(M, 8, 14.2, 'pcbblue', [3, 4, 5], ((.75, 1.4), (7.25, 1.4))); led(M, 1.0, 3.0); led(M, 7.0, 3.0); smd(M, 2.4, 3.0, .55, .3, Z); M.box(5.0, 5.9, 2.75, 3.25, Z, Z + .4, 'epoxy', .04); M.box(1.1, 6.9, 3.8, 10.5, Z, Z + 5.8, 'servo', .12); terminal(M, 1.05, [2, 4, 6], 11.0, 15)
def step(M, rotor=True):
    for i, m in enumerate(('wblue', 'wpink', 'wyellow', 'worange', 'wred')): x = 8.1 + i * .42; M.wire([(x, 5.0, Z + 1.3), (x, 6.6, Z + 1.5), (4.9 + i * .3, 7.4, Z + 1.5), (4.9 + i * .3, 8.6, Z + 1.2)], .16, m, .5, 10)
    board(M, 11, 6.6, 'pcbgreen', range(3, 9), ((.7, 5.9), (10.35, 5.9))); M.box(1.0, 6.6, 3.7, 5.5, Z + .25, Z + 1.2, 'epoxy', .06); M.box(7.6, 10.4, 3.5, 5.4, Z, Z + 1.7, 'white', .08)
    for i in range(8): x = 1.35 + i * .7; M.box(x - .14, x + .14, 3.45, 5.75, Z, Z + .6, 'tin', .03, seg=1)
    for i in range(4): led(M, 1.4 + i * 1.1, 2.85)
    c = (5.5, 13.1); M.box(-.6, 11.6, 12.4, 13.8, 5.0, 5.35, 'shell', .1); M.lathe([(0, 0), (4.5, 0), (4.62, .12), (4.62, 5.5), (4.5, 5.65), (0, 5.65)], 'shell', (*c, 0), segs=80, smooth=30); M.box(3.7, 7.3, 8.1, 9.2, 1.2, 4.8, 'keyblue', .12); M.cyl(1.55, 5.6, 6.0, 'steel', (5.5, 11.3), bev=.08)
    for x in (.1, 10.9): M.cyl(.34, 5.34, 5.37, 'hole', (x, 13.1), bev=.005, segs=24)
    if rotor: steprotor(M)
def steprotor(M): c = (5.5, 11.3); M.cyl(.82, 5.9, 8.6, 'brass', c, bev=.06, segs=36, node='rotor'); M.prism([(5.1, 11.6), (5.42, 7.9), (5.58, 7.9), (5.9, 11.6)], 8.55, 8.8, 'white', bev=.05, node='rotor'); M.cyl(.62, 8.5, 8.95, 'white', c, bev=.06, segs=32, node='rotor')
MATS.update({'wblue': ('#2867c7', .42, 0, {}), 'wpink': ('#d9709b', .42, 0, {}), 'wyellow': ('#e3bd22', .42, 0, {})})
def l298(M):
    board(M, 14.6, 15.4, 'pcbred', range(5, 11), ((.8, 1.5), (13.8, 1.5))); M.box(4.1, 10.9, 3.1, 4.2, Z, Z + 6.4, 'black', .06)
    for i in range(9): x = 4.3 + i * .8; M.box(x - .13, x + .13, 4.1, 6.4, Z, Z + 6.4, 'black', .04, seg=2)
    M.box(3.6, 11.4, 6.4, 7.6, Z + .6, Z + 6.2, 'epoxy', .06); M.box(5.0, 10.0, 7.55, 7.7, Z + 1.2, Z + 5.4, 'steel', .02)
    for i in range(15): x = 4.2 + i * .47; M.box(x - .1, x + .1, 7.5, 8.2 + (.6 if i % 2 else 0), Z, Z + .9, 'tin', .03, seg=1)
    ecap(M, 2.0, 9.9, 1.15, Z, 3.2); ecap(M, 12.4, 9.9, 1.15, Z, 3.2); led(M, 12.6, 3.2)
    for i in range(4): M.cyl(.36, 4.9 + i * 1.6, 5.9 + i * 1.6, 'black', (10.3, Z + .4), axis='x', bev=.05, segs=20)
    terminal(M, .05, [1, 3], 12.2, 16); terminal(M, 4.05, [5, 7, 9], 12.2, 16, 'blue'); terminal(M, 10.05, [11, 13], 12.2, 16)
def rtc(M):
    board(M, 7, 13.6, 'pcbblue', [2, 3, 4, 5], ((.75, 1.4), (6.25, 1.4))); soic(M, 3.3, 4.2, 3.2, 1.9, 8, Z, .38); smd(M, 5.9, 3.8, .3, .55, Z); smd(M, 5.9, 4.7, .3, .55, Z, 'tan', .24); c = (3.5, 9.7); M.lathe([(0, Z), (3.3, Z), (3.3, Z + .9), (3.12, Z + .95), (3.12, Z + .5), (0, Z + .5)], 'black', (*c, 0), segs=64); M.cyl(3.0, Z + .5, Z + 1.25, 'steel', c, bev=.12, segs=72); M.box(3.0, 4.0, 6.2, 8.2, Z + 1.2, Z + 1.34, 'tin', .04); M.box(3.0, 4.0, 6.1, 6.35, Z, Z + 1.3, 'tin', .04)
def tilt(M): M.leads([0, 1], .55); M.lathe([(0, .5), (.82, .5), (.86, .56), (.86, .75), (.8, .8), (.8, 2.75), (.68, 2.9), (0, 2.92)], 'brass', (.5, 0, 0), segs=48)
def fsr(M):
    M.leads([0, 1], .5); M.box(-.35, 1.35, -.09, .09, .4, 1.0, 'black', .06); M.box(-.2, 1.2, -.05, .05, .9, 2.4, 'phosphor', .03); c = (.5, 0, 3.9); M.lathe([(0, -.05), (1.75, -.05), (1.78, 0), (1.75, .05), (0, .05)], 'phosphor', c, 'y', segs=64); M.lathe([(0, .052), (1.42, .052), (1.42, .068), (0, .068)], 'epoxy', c, 'y', segs=64)
    for x in (.15, .85): M.box(x - .07, x + .07, .045, .058, .95, 2.5, 'tin', .004, seg=1)
    for i in range(-4, 5): d = i * .28; w = math.sqrt(1.3 ** 2 - d * d); M.box(.5 - w, .5 + w, .06, .076, 3.9 + d - .05, 3.9 + d + .05, 'silver', .004, seg=1)

B = lambda w, h, t=.5, **k: ((-.6, -.8, w + .8, h + .9), dict(tilt=t, **k))
_ = {'soil': (soil, 4, 15.8), 'water': (water, 4, 13.4), 'gas': (gas, 8, 11), 'flame': (flame, 5, 10.4), 'sound': (sound, 5, 9.6), 'irs': (irs, 4, 10.2), 'touch': (touch, 4, 6.4), 'keypad': (keypad, 13, 14.5), 'oled': (oled, 11, 11.4), 'tm': (tm, 13, 8), 'matrix': (matrix, 12, 14.6), 'traffic': (traffic, 5, 14.2), 'neo': (neo, 18, 5.6), 'relay': (relay, 8, 14.9), 'l298': (l298, 14.6, 15.9), 'rtc': (rtc, 7, 13.6)}
PICS = {n: (f, (), *B(w, h, .35 if n in ('relay', 'l298') else .55, ppp=44 if w < 12 else 38)) for n, (f, w, h) in _.items()}
PICS |= {'joy': (joy, (False,), *B(8, 10.4, .5)), 'joy-cap': (joycap, (), (1.9, 4.0, 6.1, 8.2), dict(shadow=False)), 'step': (step, (False,), (-1.1, -.8, 12.4, 18.7), dict(tilt=.4, ppp=40)), 'step-rotor': (steprotor, (), (4.5, 7.7, 6.5, 12.3), dict(shadow=False)),
    'tilt': (tilt, (), (-.9, -3.2, 1.9, .5), dict(lay=1, floor=-.9)), 'fsr': (fsr, (), (-1.6, -6.0, 2.6, .5), dict(lay=1, floor=-.3))}
MODELS = {n: (f, ()) for n, (f, w, h) in _.items()} | {'joy': (joy, ()), 'step': (step, ()), 'tilt': (tilt, ()), 'fsr': (fsr, ())}
