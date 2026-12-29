"""More plug-in modules, in the same format as parts_mods.py: wireless, motion, weight, storage, power, and the Nano board."""
from kit import *
from parts_big import pcb, smd, soic, qfp, hole, pads, ecap, trace
from parts_mods import Z, trim, board, led, bulb, terminal, B
MATS.update({'alu': ('#8d949b', .5, .55, {}), 'glass': ('#dfeef2', .06, 0, {'glass': .8}), 'patch': ('#d3d3cc', .35, .8, {}), 'screen': ('#0a0d12', .1, 0, {}), 'case': ('#26282c', .42, 0, {}), 'wwhite': ('#dcdcd8', .45, 0, {}), 'wgreen': ('#2f8f4c', .42, 0, {}), 'nano': ('#0b5a78', .6, 0, {})})

def ds18(M):
    board(M, 4, 4.9, 'pcbblue', [1, 2, 3]); M.box(.5, 3.5, 2.5, 4.4, Z, Z + 1.7, 'term', .08); led(M, 3.2, 2.2)
    for x in (1.2, 2, 2.8): M.cyl(.3, Z + 1.66, Z + 1.76, 'steel', (x, 3.4), bev=.04, segs=20)
    for x, m in ((1.2, 'wred'), (2, 'wyellow'), (2.8, 'wblack')): M.wire([(x, 4.1, Z + .8), (x, 5.2, Z + .8), (2 + (x - 2) * .3, 6.2, Z + .3), (2, 6.9, Z + .1)], .17, m, .4, 10)
    M.lathe([(0, 6.4), (.42, 6.4), (.45, 6.5), (.45, 9.4), (0, 9.4)], 'rubber', (2, 0, Z), 'y', segs=28); M.lathe([(0, 9.2), (.8, 9.2), (.86, 9.3), (.86, 14.4), (.78, 14.85), (.5, 15.1), (0, 15.2)], 'steel', (2, 0, Z), 'y', segs=44)
def mpu(M):
    board(M, 9, 7.2, 'pcbblue', range(1, 9), ((.9, 6.3), (8.1, 6.3))); M.box(3.7, 5.3, 3.4, 5.0, Z, Z + .4, 'epoxy', .04); M.cyl(.1, Z + .395, Z + .404, 'grey', (3.95, 3.65), bev=.002, segs=16); led(M, 7.6, 3.2)
    for x, y in ((2.6, 3.4), (2.6, 4.2), (2.6, 5.0), (6.2, 3.8), (6.2, 4.6)): smd(M, x, y, .55, .3, Z, 'tan' if y > 4.4 else 'black')
    soic(M, 4.5, 6.35, 1.0, .5, 3, Z, .3)
def bmp(M): board(M, 7, 5.8, 'pcbblack', range(1, 7), ((.75, 5.0), (6.25, 5.0))); M.box(3.0, 4.1, 3.2, 4.2, Z, Z + .45, 'alu', .05); M.cyl(.09, Z + .44, Z + .456, 'hole', (3.8, 3.45), bev=.002, segs=16); [smd(M, x, y, .5, .28, Z, m) for x, y, m in ((1.8, 3.3, 'black'), (1.8, 4.0, 'tan'), (5.2, 3.3, 'tan'), (5.2, 4.0, 'black'), (3.5, 5.0, 'black'))]
def hx711(M):
    M.box(2.5, 8.5, .6, 6.8, Z - .32, Z, 'pcbgreen', .05); M.header([4, 5, 6, 7], .8, Z + .55); soic(M, 5.5, 4.0, 3.2, 1.4, 8, Z, .38); smd(M, 3.2, 3.6, .3, .55, Z, 'tan', .24); smd(M, 3.2, 4.5, .3, .55, Z); pads(M, [(3.6 + i * 1.25, 6.2) for i in range(4)], Z, .24, 'tin')
    for i, m in enumerate(('wred', 'wblack', 'wwhite', 'wgreen')): x = 3.6 + i * 1.25; M.wire([(x, 6.2, Z + .1), (x, 7.4, Z + .6), (5.2 + i * .4, 8.4, 1.9), (5.2 + i * .4, 9.6, 3.0)], .15, m, .5, 10)
    M.box(0, 12, 9.0, 12.4, .1, 3.1, 'alu', .1); M.box(4.3, 7.7, 9.35, 12.05, 3.08, 3.3, 'gluewhite', .1, seg=4)
    for x in (1.0, 2.8, 9.2, 11.0): M.cyl(.44, 3.09, 3.115, 'steel', (x, 10.7), bev=.01, segs=28); M.cyl(.32, 3.1, 3.13, 'hole', (x, 10.7), bev=.004, segs=28)
def pulse(M):
    c = (3, 5.1); M.cyl(2.65, Z - .32, Z, 'pcbblack', c, bev=.05, segs=80); M.box(1.4, 4.6, .6, 3.4, Z - .325, Z - .006, 'pcbblack', .05); M.header([2, 3, 4], .8, Z + .55); M.lathe([(.5, Z + .004), (.72, Z + .03), (.95, Z + .004)], 'print', (*c, 0), segs=40); M.box(2.55, 3.45, 4.65, 5.55, Z, Z + .24, 'keylight', .06); M.cyl(.24, Z + .22, Z + .3, 'ledgreen', c, bev=.03, segs=24); smd(M, 1.5, 6.4, .5, .28, Z); smd(M, 4.5, 6.4, .5, .28, Z, 'tan', .24)
def hall(M): board(M, 4, 6.4, 'pcbblack', [1, 2, 3]); led(M, 3.2, 2.7); smd(M, .9, 2.7, .55, .3, Z); M.prism([(1.05, 4.2), (2.95, 4.2), (2.95, 5.2), (2.5, 5.9), (1.5, 5.9), (1.05, 5.2)], Z + .1, Z + .85, 'epoxy', bev=.05); [M.box(x - .09, x + .09, 3.3, 4.3, Z + .2, Z + .34, 'tin', .02) for x in (1.4, 2, 2.6)]
def reed(M):
    for a, b in ((0, 1), (4, -1)): M.wire([(a, 0, -1.2), (a, 0, .5), (a + b * 1.2, 0, .5)], .09, 'tin', .22, 10)
    M.lathe([(0, .8), (.2, .82), (.4, 1.05), (.42, 1.25), (.42, 2.75), (.4, 2.95), (.2, 3.18), (0, 3.2)], 'glass', (0, 0, .5), 'x', segs=40); M.box(1.0, 2.2, -.13, .13, .5, .56, 'alu', .02); M.box(1.8, 3.0, -.13, .13, .4, .46, 'alu', .02)
def color(M):
    board(M, 9, 10.6, 'pcbblack', range(1, 9), ((.8, 9.8), (8.2, 9.8)))
    for x, y in ((1.7, 4.2), (7.3, 4.2), (1.7, 8.0), (7.3, 8.0)): M.lathe([(0, Z), (1.05, Z), (1.05, Z + .3), (.92, Z + .34), (.92, Z + 1.2)] + [(.92 * math.cos(math.radians(t)), Z + 1.2 + .8 * math.sin(math.radians(t))) for t in range(12, 91, 13)], 'ledwhite', (x, y, 0), segs=40); M.cyl(.4, Z, Z + .4, 'phosphor', (x, y), bev=.08, segs=20)
    M.box(3.1, 5.9, 4.7, 7.5, Z, Z + .5, 'epoxy', .05); M.lathe([(.8, Z + .5), (1.3, Z + .5), (1.3, Z + 1.7), (1.15, Z + 1.8), (.95, Z + 1.7), (.9, Z + .55)], 'black', (4.5, 6.1, 0), segs=48); M.box(4.0, 5.0, 5.6, 6.6, Z + .45, Z + .53, 'glassblue', .02)
def line(M): board(M, 5, 9.0, 'pcbblue', [1, 2, 3, 4]); trim(M, 3.6, 4.1); soic(M, 1.5, 4.2, 1.5, 1.2, 4, Z, .36); led(M, 1.0, 2.75); led(M, 4.0, 2.75); smd(M, 1.5, 5.75, .55, .3, Z); M.box(1.0, 4.0, 6.5, 8.6, Z, Z + 2.2, 'black', .1); M.cyl(.62, Z + 2.1, Z + 2.34, 'glassblue', (1.75, 7.55), bev=.1, segs=32); M.cyl(.62, Z + 2.1, Z + 2.34, 'lensblack', (3.25, 7.55), bev=.1, segs=32)
def vib(M): board(M, 4, 8.8, 'pcbblue', [1, 2, 3]); trim(M, 2.7, 4.1); soic(M, 1.0, 4.2, 1.3, 1.1, 4, Z, .3); led(M, .9, 2.75); led(M, 3.1, 2.75); smd(M, .9, 5.7, .55, .3, Z); M.cyl(1.05, Z, Z + 2.8, 'alu', (2, 7.3), bev=.12, segs=48); M.cyl(.7, Z + 2.76, Z + 2.84, 'black', (2, 7.3), bev=.03, segs=36)
def rfid(M):
    board(M, 11, 15.6, 'pcbblue', range(2, 10), ((.8, 1.5), (10.2, 1.5), (1.6, 14.7), (9.4, 14.7))); qfp(M, 5.5, 4.2, 1.5, 7, Z, .19); M.box(7.6, 8.6, 3.5, 4.7, Z, Z + .4, 'crystal', .1); led(M, 2.0, 3.4)
    for x, y in ((3.6, 3.6), (3.6, 4.4), (3.6, 5.2), (7.0, 5.5), (5.5, 5.8)): smd(M, x, y, .5, .28, Z, 'tan')
    for k in range(4):  # the antenna
        a = .7 + k * .38; q = [(a, 6.7 + k * .38), (11 - a, 6.7 + k * .38), (11 - a, 14.0 - k * .38), (a, 14.0 - k * .38), (a, 6.7 + k * .38)]
        for j, ((x0, y0), (x1, y1)) in enumerate(zip(q, q[1:])): M.box(min(x0, x1) - .08, max(x0, x1) + .08, min(y0, y1) - .08, max(y0, y1) + .08, Z - .01, Z + .014 + .004 * j, 'tin', .002, seg=1)
KX = lambda c: 7.2 + c * 2.1
KY = lambda r: 2.7 + r * 1.95
def ir(M):
    board(M, 4, 6.2, 'pcbblack', [1, 2, 3]); led(M, 3.2, 2.7); smd(M, .9, 2.7, .55, .3, Z); M.box(1.0, 3.0, 3.7, 5.7, Z, Z + 1.1, 'lensblack', .1); M.sphere(.8, (2, 4.7, Z + 1.0), 'lensblack', .8)
    M.box(5.6, 13, .8, 16.4, .05, 1.3, 'case', .5, seg=6)
    for r in range(7):
        for c in range(3): M.cyl(.72, 1.25, 1.62, 'keyred' if (r, c) == (0, 0) else 'keyblue' if (r, c) == (0, 2) else 'keylight', (KX(c), KY(r)), bev=.14, segs=32)
def enc(M, knob=True):
    board(M, 6, 8.6, 'pcbblack', range(1, 6), ((.6, 7.9), (5.4, 7.9))); M.box(1.0, 5.0, 3.0, 7.0, Z, Z + 1.8, 'alu', .08); M.box(.7, 1.1, 4.2, 5.8, Z, Z + 1.0, 'tin', .04); M.box(4.9, 5.3, 4.2, 5.8, Z, Z + 1.0, 'tin', .04); M.cyl(1.15, Z + 1.7, Z + 3.0, 'steel', (3, 5), bev=.08, segs=40)
    if knob: encknob(M)
def encknob(M):
    c = (3, 5); M.lathe([(0, Z + 5.6), (1.6, Z + 5.6), (1.78, Z + 5.45), (1.85, Z + 5.2), (1.95, Z + 2.9), (0, Z + 2.9)], 'black', (*c, 0), node='knob', segs=72); M.box(2.88, 3.12, 3.35, 4.7, Z + 5.58, Z + 5.63, 'white', .02, node='knob')
    for i in range(20): t = 2 * math.pi * i / 20; M.cyl(.12, Z + 3.0, Z + 5.3, 'black', (c[0] + 1.86 * math.cos(t), c[1] + 1.86 * math.sin(t)), bev=.05, segs=8, node='knob')
def gps(M):
    board(M, 9, 8, 'pcbblue', [3, 4, 5, 6], ((.8, 1.5), (8.2, 1.5))); M.box(1.4, 6.0, 3.2, 7.4, Z, Z + .8, 'alu', .06); led(M, 7.6, 3.4); smd(M, 7.6, 4.3, .55, .3, Z); M.cyl(.45, Z, Z + .5, 'brass', (7.5, 6.2), bev=.05, segs=28); M.wire([(7.5, 6.2, Z + .6), (8.1, 7.4, Z + .7), (8.1, 8.6, Z + .7), (6.8, 9.6, Z + .6)], .16, 'wblack', .6, 10)
    M.box(1, 8, 9.2, 16.2, .1, 1.6, 'tan', .08); M.box(1.7, 7.3, 9.9, 15.5, 1.58, 1.64, 'patch', .02); M.cyl(.24, 1.62, 1.72, 'tin', (4.9, 12.2), bev=.04, segs=20)
def bt(M):
    board(M, 8, 15.4, 'pcbblue', range(1, 7)); M.box(1.0, 7.0, 3.4, 14.8, Z, Z + .35, 'pcbgreen', .04); z = Z + .35; M.box(2.6, 5.4, 6.4, 9.0, z, z + .45, 'epoxy', .05); soic(M, 4.0, 5.0, 2.0, 1.0, 4, z, .42); M.box(5.7, 6.5, 6.2, 7.2, z, z + .35, 'crystal', .08); smd(M, 1.8, 7.0, .3, .55, z, 'tan', .24); smd(M, 1.8, 8.2, .3, .55, z)
    pts = [(1.5, 10.4), (1.5, 14.2)]
    for i in range(5): x = 1.5 + i; pts += [(x + 1, 14.2 if i % 2 == 0 else 11.4), (x + 1, 11.4 if i % 2 == 0 else 14.2)]
    for j, ((a, b), (c, d)) in enumerate(zip(pts, pts[1:])): M.box(min(a, c) - .13, max(a, c) + .13, min(b, d) - .13, max(b, d) + .13, z - .01, z + .016 + .005 * (j % 2), 'gold', .002, seg=1)
    M.box(10, 18, .7, 16.6, .05, 1.0, 'case', .42, seg=6); M.box(10.35, 17.65, 1.5, 15.9, .9, 1.02, 'screen', .05); M.box(13.3, 14.7, 1.0, 1.14, .98, 1.02, 'hole', .01)
def sd(M):
    board(M, 8, 10.8, 'pcbblue', range(1, 7), ((.7, 10.1),)); soic(M, 2.2, 3.7, 2.2, 1.2, 6, Z, .32); M.box(4.6, 6.2, 3.2, 4.4, Z, Z + .55, 'epoxy', .05); smd(M, 7.1, 3.7, .3, .55, Z, 'tan', .24); M.box(1.2, 6.8, 5.4, 10.4, Z, Z + .75, 'alu', .06); M.box(1.7, 6.0, 10.0, 11.9, Z + .15, Z + .5, 'black', .08); M.box(2.4, 5.6, 6.2, 6.7, Z + .73, Z + .77, 'hole', .01)
def laser(M): board(M, 4, 5.4, 'pcbblack', [1, 2, 3]); smd(M, 2.9, 3.0, .55, .3, Z); M.lathe([(0, 4.4), (.95, 4.4), (1.0, 4.5), (1.0, 8.9), (.9, 9.0), (.5, 9.0), (.42, 8.8), (0, 8.8)], 'brass', (2, 0, Z + 1.0), 'y', segs=48); M.wire([(1.6, 4.5, Z + 1), (1.6, 3.8, Z + .6), (1.6, 3.4, Z)], .1, 'wred', .2, 8); M.wire([(2.4, 4.5, Z + 1), (2.4, 3.8, Z + .6), (2.4, 3.4, Z)], .1, 'wblack', .2, 8)
def mosfet(M):
    board(M, 8, 14.2, 'pcbblack', [3, 4, 5], ((.75, 1.4), (7.25, 1.4))); led(M, 1.2, 3.0); smd(M, 6.8, 3.0, .55, .3, Z); M.cut(M.box(2.0, 6.0, 3.2, 6.6, Z, Z + .4, 'alu', .04), M.cyl(.75, Z - 1, Z + 2, 'alu', (4, 4.5), bev=0)); M.box(2.0, 6.0, 5.8, 9.2, Z, Z + 1.5, 'epoxy', .08)
    for x in (2.8, 4, 5.2): M.box(x - .16, x + .16, 9.1, 10.6, Z + .3, Z + .5, 'tin', .03)
    terminal(M, .05, [1, 3], 11.0, 15); terminal(M, 4.05, [5, 7], 11.0, 15, 'blue')
def nema(M, rotor=True):
    for i, m in enumerate(('wblack', 'wgreen', 'wred', 'wblue')): x = 4.7 + i * .85; M.wire([(x, 5.8, Z + .8), (x, 7.0, Z + 1.2), (x, 8.2, Z + 2.2)], .17, m, .5, 10)
    board(M, 12, 6.8, 'pcbgreen', range(2, 11)); M.box(2.9, 9.1, 2.7, 6.0, Z, Z + .5, 'black', .05); M.box(3.0, 9.0, 2.8, 5.9, Z + .5, Z + .8, 'pcbred', .04); z = Z + .8; M.cyl(.45, z, z + .4, 'steel', (8.2, 3.5), bev=.05, segs=24); [M.box(4.9 + i * .42, 5.15 + i * .42, 3.4, 5.3, z, z + 1.5, 'alu', .03, seg=1) for i in range(6)]; M.box(4.8, 7.4, 3.3, 5.4, z, z + .5, 'alu', .03)
    ecap(M, 1.4, 4.5, .85, Z, 2.4); a, b, y0, y1, k = .5, 11.5, 7.7, 18.7, 1.1; o = [(a + k, y0), (b - k, y0), (b, y0 + k), (b, y1 - k), (b - k, y1), (a + k, y1), (a, y1 - k), (a, y0 + k)]; M.prism(o, .05, 1.6, 'alu', bev=.08); M.prism([(6 + (x - 6) * .985, 13.2 + (y - 13.2) * .985) for x, y in o], 1.55, 5.4, 'epoxy', bev=.05); M.prism(o, 5.35, 7.0, 'alu', bev=.08); M.cyl(2.9, 6.95, 7.45, 'steel', (6, 13.2), bev=.08, segs=64)
    for x in (2.2, 9.8):
        for y in (9.4, 17.0): M.cyl(.4, 6.98, 7.02, 'hole', (x, y), bev=.005, segs=24)
    if rotor: nemarotor(M)
def nemarotor(M): c = (6, 13.2); M.cyl(.62, 7.3, 10.2, 'steel', c, bev=.06, segs=36, node='rotor'); M.prism([(5.55, 13.5), (5.9, 8.8), (6.1, 8.8), (6.45, 13.5)], 10.1, 10.4, 'keyred', bev=.05, node='rotor'); M.cyl(.95, 9.9, 10.6, 'keyred', c, bev=.08, segs=36, node='rotor')
def lcd16(M):
    z = 1.6; pcb(M, 31, 12.4, z, 'pcbgreen', ((.9, 1.5), (30.1, 1.5), (.9, 12.1), (30.1, 12.1))); M.header(range(8, 24), .75, z + .5); x0, x1, y0, y1 = 2.3, 28.7, 2.9, 11.7; T = z + 1.9
    M.cut(M.box(x0, x1, y0, y1, z, T, 'black', .12), M.box(3.1, 27.9, 3.95, 10.55, z - 1, T + 1, 'black', 0)); M.box(2.6, 28.4, 3.2, 11.2, z, T - .42, 'glassblue', .02)
def amp(M): board(M, 6, 11.4, 'pcbblue', [2, 3, 4]); soic(M, 3, 4.6, 1.5, 1.7, 4, Z, .4); led(M, 1.0, 2.9); smd(M, 4.9, 3.6, .3, .55, Z, 'tan', .24); smd(M, 4.9, 4.6, .3, .55, Z); M.box(1.0, 5.0, 6.2, 7.6, Z - .01, Z + .02, 'tin', .005, seg=1); terminal(M, 1.05, [2, 4], 8.2, 12)
def volt(M): board(M, 6, 9.4, 'pcbred', [2, 3, 4]); smd(M, 2.0, 4.0, .9, .5, Z, 'black', .24); smd(M, 4.0, 4.0, .9, .5, Z, 'black', .24); terminal(M, 1.05, [2, 4], 6.2, 10)
def nano(M):
    t = 1.25; M.box(-.75, 14.75, -.55, 6.55, t - .32, t, 'nano', .05)
    for y in (0, 6):
        M.box(-.5, 14.5, y - .45, y + .45, .05, t - .33, 'black', .04); pads(M, [(x, y) for x in range(15)], t, .3, 'gold')
        for x in range(15): M.cyl(.12, t - .1, t + .35, 'gold', (x, y), bev=.04, segs=10); M.cyl(.1, -1.2, .05, 'gold', (x, y), bev=.02, segs=8, hide='pic')
    M.box(-1.5, 1.0, 1.7, 4.3, t, t + 1.4, 'alu', .1); M.box(-1.53, -1.4, 2.1, 3.9, t + .3, t + 1.05, 'hole', .02); s = 1.45; c = (6.4, 3); M.prism([(c[0] + s * a, c[1] + s * b) for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0))], t, t + .45, 'epoxy', bev=.05)
    for i in range(6):
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)): u = .22 + i * .2; x, y = c[0] + sx * u * s, c[1] + sy * (1 - u) * s if u < 1 else c[1]; M.box(x + sx * .02 - .07 + sx * .06, x + sx * .02 + .07 + sx * .06, y - .07 + sy * .06, y + .07 + sy * .06, t, t + .14, 'tin', .01, seg=1)
    M.box(9.1, 10.4, 2.35, 3.65, t, t + .5, 'alu', .06); M.cyl(.34, t + .45, t + .75, 'white', (9.75, 3), bev=.05, segs=24); M.box(3.1, 3.9, 2.2, 3.8, t, t + .4, 'crystal', .2, seg=4)
    for i in range(4): smd(M, 11.5, 1.65 + i * .9, .55, .32, t, 'smdled', .2)
    for x in (12.9, 13.9):
        for y in (2, 3, 4): M.box(x - .13, x + .13, y - .13, y + .13, t, t + 1.3, 'gold', .04, seg=2)
    M.box(12.45, 14.35, 1.55, 4.45, t, t + .5, 'black', .04)

_ = {'ds18': (ds18, 4, 15.2), 'mpu': (mpu, 9, 7.2), 'bmp': (bmp, 7, 5.8), 'hx711': (hx711, 12, 12.5), 'pulse': (pulse, 6, 7.8), 'hall': (hall, 4, 6.4), 'color': (color, 9, 10.6), 'line': (line, 5, 9), 'vib': (vib, 4, 8.8), 'rfid': (rfid, 11, 15.6), 'ir': (ir, 13, 16.5), 'gps': (gps, 9, 16.4), 'bt': (bt, 18, 16.7), 'sd': (sd, 8, 12), 'laser': (laser, 4, 9.2), 'mosfet': (mosfet, 8, 14.9), 'lcd16': (lcd16, 31, 13), 'amp': (amp, 6, 11.9), 'volt': (volt, 6, 9.9)}
PICS = {n: (f, (), *B(w, h, .35 if n in ('mosfet', 'bt') else .55, ppp=44 if w < 11 else 36)) for n, (f, w, h) in _.items()}
PICS |= {'enc': (enc, (False,), *B(6, 8.6, .5)), 'enc-knob': (encknob, (), (.8, 2.8, 5.2, 7.2), dict(shadow=False)), 'nema': (nema, (False,), *B(12, 18.8, .35, ppp=36)), 'nema-rotor': (nemarotor, (), (4.8, 8.5, 7.2, 14.4), dict(shadow=False)), 'reed': (reed, (), (-.4, -.9, 4.4, .9), {}), 'nano': (nano, (), (-2.2, -1.2, 15.6, 7.6), dict(ppp=44, tilt=.6))}
MODELS = {n: (f, ()) for n, (f, w, h) in _.items()} | {'enc': (enc, ()), 'nema': (nema, ()), 'reed': (reed, ()), 'nano': (nano, ())}
