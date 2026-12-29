"""Boards, modules and power parts that sit on the mat."""
from kit import *

UNO_TOP = [2 + i for i in range(10)] + [13 + i for i in range(8)]; UNO_BOT = [6 + i for i in range(7)] + [15 + i for i in range(6)]
def socket(M, xs, y, z):
    a, b = min(xs) - .5, max(xs) + .5; M.box(a, b, y - .49, y + .49, z, z + 2.1, 'black', .05)
    for x in xs: M.mesh([(x + dx * .24, y + dy * .24, z + 2.104) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], 'hole'); M.box(x - .15, x + .15, y - .05, y + .05, z + 1.9, z + 2.106, 'gold', .01, seg=1)
def soic(M, x, y, w, h, n, z, pitch=.2):
    M.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z + .03, z + .5, 'epoxy', .04)
    for i in range(n):
        u = x + (i - (n - 1) / 2) * pitch
        for s in (-1, 1): a, b = sorted((y + s * (h / 2 - .02), y + s * (h / 2 + .24))); M.box(u - pitch * .24, u + pitch * .24, a, b, z, z + .16, 'tin', .015, seg=1)
def qfp(M, x, y, w, n, z, pitch=.2):
    soic(M, x, y, w, w, n, z, pitch)
    for i in range(n):
        u = y + (i - (n - 1) / 2) * pitch
        for s in (-1, 1): a, b = sorted((x + s * (w / 2 - .02), x + s * (w / 2 + .2))); M.box(a, b, u - pitch * .24, u + pitch * .24, z, z + .16, 'tin', .015, seg=1)
def smd(M, x, y, w, h, z, m='black', ht=.2):
    e = .24; v = w < h
    if v: M.box(x - w / 2, x + w / 2, y - h / 2 + h * .2, y + h / 2 - h * .2, z, z + ht, m, .02, seg=1); M.box(x - w / 2, x + w / 2, y - h / 2, y - h / 2 + h * e, z, z + ht + .01, 'tin', .02, seg=1); M.box(x - w / 2, x + w / 2, y + h / 2 - h * e, y + h / 2, z, z + ht + .01, 'tin', .02, seg=1)
    else: M.box(x - w / 2 + w * .2, x + w / 2 - w * .2, y - h / 2, y + h / 2, z, z + ht, m, .02, seg=1); M.box(x - w / 2, x - w / 2 + w * e, y - h / 2, y + h / 2, z, z + ht + .01, 'tin', .02, seg=1); M.box(x + w / 2 - w * e, x + w / 2, y - h / 2, y + h / 2, z, z + ht + .01, 'tin', .02, seg=1)
def ecap(M, x, y, r, z, h):
    M.box(x - r * 1.05, x + r * 1.05, y - r * 1.05, y + r * 1.05, z, z + .2, 'black', .05); M.lathe([(0, z + .1), (r * .9, z + .12), (r, z + .3), (r * .93, z + .4), (r, z + .5), (r, z + h - .06), (r - .06, z + h), (0, z + h)], 'can', (x, y, 0), segs=40); M.prism([(x + r * .99 * math.cos(math.radians(t)), y + r * .99 * math.sin(math.radians(t))) for t in range(-52, 53, 8)], z + h - .02, z + h + .008, 'black', bev=0)
def pads(M, pts, z, r=.24, m='gold'):
    for x, y in pts: M.lathe([(r * .5, z + .004), (r, z + .012), (r, z)], m, (x, y, 0), segs=20)
def trace(M, pts, z, w=.085):
    """A copper track under the solder mask"""
    vs, fs = [], []; M.tracks = getattr(M, 'tracks', 0)
    for (a, b), (c, d) in zip(pts, pts[1:]):
        M.tracks += 1; z += .00002 * M.tracks % .0004 + .00003  # never quite level, so overlaps render cleanly
        l = math.hypot(c - a, d - b); ux, uy = (c - a) / l * w / 2, (d - b) / l * w / 2; o = len(vs); vs += [(a - uy - ux, b + ux - uy, z), (c - uy + ux, d + ux + uy, z), (c + uy + ux, d - ux + uy, z), (a + uy - ux, b - ux - uy, z)]; fs.append((o, o + 1, o + 2, o + 3))
    M.mesh(vs, fs, 'trace', smooth=20)
def hole(M, x, y, z, r=.62):
    M.lathe([(r * .74, z + .006), (r, z + .012), (r, z)], 'tin', (x, y, 0), segs=36); M.lathe([(0, z + .004), (r * .76, z + .005)], 'hole', (x, y, 0), segs=36)

def uno(M):
    z = .95; b = .3
    M.prism([(0, .35), (.35, 0), (20.2, 0), (20.9, .7), (20.9, 2.6), (21, 2.9), (21, 13.1), (20.9, 13.4), (20.9, 15.3), (20.2, 16), (.35, 16), (0, 15.65)], z - .34, z, 'teal', bev=.04)
    socket(M, UNO_TOP[:10], 1, z); socket(M, UNO_TOP[10:], 1, z); socket(M, UNO_BOT[:7], 15, z); socket(M, UNO_BOT[7:], 15, z)
    # USB socket and power jack
    M.box(-.9, 2.75, 4.2, 7.42, z + .02, z + 3.5, 'shell', .1); M.box(-.98, -.7, 4.05, 7.57, z - .02, z + 3.62, 'shell', .08); M.box(.5, 1.5, 4.95, 5.35, z + 3.47, z + 3.53, 'iron', .03); M.box(.5, 1.5, 6.27, 6.67, z + 3.47, z + 3.53, 'iron', .03)
    for y in (4.12, 7.5): M.box(1.5, 2.1, y - .1, y + .1, z, z + .7, 'tin', .04)
    M.box(-.45, 3.5, 10.4, 13, z, z + 2.6, 'black', .12); M.box(-.5, .75, 10.3, 13.1, z, z + 3.1, 'black', .14); M.box(3.44, 3.62, 11.2, 12.2, z, z + 1.7, 'tin', .04)
    # ATmega328P in its socket, pointing left like the real board
    M.box(8.05, 19.2, 9.95, 12.55, z, z + .95, 'black', .05); L, R = 8.2, 19.05; o = M.box(L, R, 10.2, 12.3, z + .95, z + 2.15, 'epoxy', .06); M.cut(o, M.cyl(.26, z + 1.9, z + 3, 'epoxy', (L + .02, 11.25), bev=0)); M.cyl(.13, z + 2.146, z + 2.154, 'rubber', (L + .5, 11.95), bev=.002, segs=24)
    for i in range(14):
        x = 8.72 + i * .755
        for y, s in ((10.05, 1), (12.45, -1)): M.box(x - .2, x + .2, *sorted((y - .02 * s, y + .22 * s)), z + 1.3, z + 1.42, 'tin', .03, seg=2)
    qfp(M, 5.55, 5.95, 1.35, 6, z, .19); M.box(3.65, 4.45, 4.85, 6.75, z, z + .75, 'crystal', .3, seg=5); M.box(6.45, 7.85, 9.0, 9.55, z, z + .72, 'crystal', .24, seg=5)
    ecap(M, 4.75, 12.05, .78, z, 2.0); ecap(M, 6.65, 12.05, .78, z, 2.0)
    # 5 V regulator
    M.box(4.1, 5.5, 9.35, 10.55, z, z + .6, 'epoxy', .05); M.box(4.45, 5.15, 10.5, 10.95, z, z + .14, 'tin', .03)
    for x in (4.3, 4.8, 5.3): M.box(x - .12, x + .12, 9.0, 9.4, z, z + .18, 'tin', .02, seg=1)
    # reset button
    M.box(.22, 1.52, 1.95, 3.25, z, z + .85, 'shell', .07); M.cyl(.4, z + .8, z + 1.15, 'red', (.87, 2.6), bev=.07)
    # 2x3 programming headers
    for X, Y, v in ((19.35, 6.35, 1), (7.75, 3.75, 0)):
        w, h = (2, 3) if v else (3, 2); M.box(X - .5, X + w - .5, Y - .5, Y + h - .5, z, z + .95, 'black', .05)
        for i in range(w):
            for j in range(h): M.box(X + i - .13, X + i + .13, Y + j - .13, Y + j + .13, z + .5, z + 2.2, 'gold', .05, seg=2)
    for x, y, w, h in ((3.1, 3.65, .3, .55), (3.7, 3.65, .3, .55), (4.3, 3.65, .3, .55), (6.6, 7.9, .3, .55), (7.2, 7.9, .3, .55), (17.9, 9.0, .3, .55), (18.5, 9.0, .3, .55), (6.15, 10.4, .3, .55)): smd(M, x, y, w, h, z)
    for x, y, w, h in ((9.4, 9.2, .32, .55), (10, 9.2, .32, .55), (16.6, 9.2, .32, .55), (5.2, 4.55, .55, .32), (6.6, 10.4, .3, .55)): smd(M, x, y, w, h, z, 'tan', .24)
    smd(M, 7.05, 6.4, .5, .3, z, 'tan', .28); M.box(8.1, 8.8, 6.3, 7.0, z, z + .45, 'epoxy', .04)
    for x, y in ((16.1, 4.2), (16.1, 4.95), (16.1, 5.7)): smd(M, x, y, .62, .34, z, 'smdled', .22)
    M.box(19.35, 20.0, 3.4, 3.74, z, z + .22, 'smdled', .03)
    pads(M, [(13.1 + i * .6, 14.9) for i in range(3)], z, .15, 'tin')
    t = z + .004  # tracks from the pins to the chip, side by side
    for i in range(8): x = 13 + i; trace(M, [(x, 1.5), (x, 3.05 + (7 - i) * .13), (x - 1.1 + .1 * i, 4.15 + (7 - i) * .13 - .1 * i * 0), (x - 1.1 + .1 * i, 8.55 + i * .11), (11.9 + i * .755, 9.55), (11.9 + i * .755, 10)], t) if i < 5 else trace(M, [(x, 1.5), (x, 3.0), (18.75 - (7 - i) * .16, 4.2), (18.75 - (7 - i) * .16, 8.7), (17.6 - (7 - i) * .16, 9.9)], t)
    for i in range(6): x = 6 + i; trace(M, [(x, 1.5), (x, 2.55 + i * .13), (x + .45, 3.0 + i * .13), (10.6 + i * .16, 3.0 + i * .13), (10.6 + i * .16, 9.2 - i * .06), (9.6 + i * .3, 10)] if i < 5 else [(x, 1.5), (x, 3.65), (11.4, 4.05), (11.4, 9.3), (11.1, 10)], t)
    for i in range(6): x = 15 + i; trace(M, [(x, 14.5), (x, 13.75 - i * .13), (x - .8, 12.95 - i * .13), (15.2 + i * .5, 12.95 - i * .13), (15.2 + i * .5, 12.5)] if i < 1 else [(x, 14.5), (x, 13.7), (14.6 + i * .755, 12.7), (14.6 + i * .755, 12.4)], t)
    trace(M, [(2.7, 5.5), (3.4, 5.5), (4.6, 5.7)], t); trace(M, [(2.7, 6.1), (4.6, 5.95)], t); trace(M, [(6.4, 5.6), (7.6, 5.6), (8.2, 5.0)], t); trace(M, [(6.4, 5.95), (8.9, 5.95), (9.4, 6.45), (9.4, 7.9)], t); trace(M, [(6.4, 6.3), (7.6, 7.5), (9.7, 7.5), (10.0, 7.8)], t); trace(M, [(9, 14.5), (9, 13.3), (8.2, 12.7), (7.7, 12.7)], t, .2); trace(M, [(8, 14.5), (8, 13.6), (7.2, 13.1), (4.8, 13.1), (4.8, 12.8)], t, .2); trace(M, [(3.6, 11.7), (4.2, 11.0), (4.8, 10.9)], t, .3)
    trace(M, [(12, 14.5), (12, 13.35), (11.6, 12.95), (3.9, 13.25), (3.6, 12.9)], t, .2)
    for x, y in ((.95, 14.6), (20.2, 2.8), (20.15, 11.2)): hole(M, x, y, z, .46 if y == 2.8 else .62)

def bb(M):
    """Shell plus a sunken pocket for every hole. In the 3D view the pockets are copies of one small mesh"""
    cells = set((c, r) for c in range(1, 31) for r in (4, 5, 6, 7, 8, 11, 12, 13, 14, 15)) | set((c, r) for c in range(1, 31) if c % 6 for r in (1, 2, 17, 18)); shell(M, cells)
    vs, fs, pv, pf, bv, bf = [], [], [], [], [], []
    for x, y in cells: pocket(vs, fs, pv, pf, bv, bf, x, y)
    M.mesh(vs, fs, 'abs', smooth=20); M.mesh(pv, pf, 'grey', smooth=20); M.mesh(bv, bf, 'iron', smooth=20)
def pocket(vs, fs, pv, pf, bv, bf, x, y, T=3.3):
    sq = lambda h, z: [(x + a * h, y + b * h, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = len(vs); vs += sq(.5, T) + sq(.27, T) + sq(.19, T - .09); fs += [(o + k + i, o + k + (i + 1) % 4, o + k + 4 + (i + 1) % 4, o + k + 4 + i) for k in (0, 4) for i in range(4)]
    o = len(pv); pv += sq(.19, T - .09) + sq(.19, T - .8); pf += [(o + i, o + (i + 1) % 4, o + 4 + (i + 1) % 4, o + 4 + i) for i in range(4)]; o = len(bv); bv += sq(.19, T - .8); bf.append((o, o + 1, o + 2, o + 3))
def shell(M, cells, T=3.3):
    vs, fs = [], []
    def quad(a, b, c, d): o = len(vs); vs.extend((a, b, c, d)); fs.append((o, o + 1, o + 2, o + 3))
    for r in range(1, 19):
        if r in (9, 10): continue
        run = None
        for c in range(1, 32):
            solid = c <= 30 and (c, r) not in cells
            if solid and run is None: run = c
            if not solid and run is not None: quad((run - .5, r - .5, T), (c - .5, r - .5, T), (c - .5, r + .5, T), (run - .5, r + .5, T)); run = None
    G = T - .75; quad((0, 8.62, G), (31, 8.62, G), (31, 10.38, G), (0, 10.38, G))
    for y0, y1 in ((8.5, 8.62), (10.5, 10.38)): quad((0, y0, T), (31, y0, T), (31, y1, G), (0, y1, G))
    e = .1
    for y0, y1 in ((e, 8.5), (10.5, 19 - e)):  # border left and right of the holes
        quad((e, y0, T), (.5, y0, T), (.5, y1, T), (e, y1, T)); quad((30.5, y0, T), (31 - e, y0, T), (31 - e, y1, T), (30.5, y1, T))
        for x0, x1 in ((e, 0), (31 - e, 31)): quad((x0, y0, T), (x0, y1, T), (x1, y1, T - e), (x1, y0, T - e)); quad((x1, y0, T - e), (x1, y1, T - e), (x1, y1, 0), (x1, y0, 0))
    for x in (0, 31): quad((x, 8.5, G), (x, 10.5, G), (x, 10.5, 0), (x, 8.5, 0))
    for y0, y1, Y in ((e, .5, 0), (19 - e, 18.5, 19)): quad((.5, y0, T), (30.5, y0, T), (30.5, y1, T), (.5, y1, T)); quad((e, y0, T), (31 - e, y0, T), (31, Y, T - e), (0, Y, T - e)); quad((0, Y, T - e), (31, Y, T - e), (31, Y, 0), (0, Y, 0))
    M.mesh(vs, fs, 'abs', smooth=20, facing=lambda x, y, z: (0, 9.5 - y) if 8.4 < y < 10.6 and .01 < x < 30.99 else (x - 15.5 if x < .01 or x > 30.99 else 0, y - 9.5 if y < .01 or y > 18.99 else 0))
def bbshell(M):
    shell(M, set((c, r) for c in range(1, 31) for r in (4, 5, 6, 7, 8, 11, 12, 13, 14, 15)) | set((c, r) for c in range(1, 31) if c % 6 for r in (1, 2, 17, 18))); a = [[] for _ in range(6)]; pocket(*a, 0, 0)
    for i, m in ((0, 'abs'), (2, 'grey'), (4, 'iron')): M.mesh(a[i], a[i + 1], m, node='pocket', smooth=20, facing=lambda x, y, z: (-x, -y))

def pcb(M, w, h, z, m, holes=(), y0=.6): M.box(0, w, y0, y0 + h, z - .32, z, m, .05); [hole(M, x, y, z, .5) for x, y in holes]
def sonar(M):
    z = 1; pcb(M, 17, 6.8, z, 'pcbblue', ((.75, 1.35), (16.25, 1.35), (.75, 6.65), (16.25, 6.65))); M.header([7, 8, 9, 10], 1.0, z + .55)
    for x in (3.9, 13.1):
        M.lathe([(0, z), (2.42, z), (2.42, z + .3), (2.34, z + .36), (2.34, z + 4.3), (2.28, z + 4.42), (2.06, z + 4.42), (1.98, z + 4.32), (1.98, z + 3.9), (0, z + 3.9)], 'can', (x, 4.1, 0), segs=72, smooth=30); M.cyl(1.97, z + 3.6, z + 3.92, 'rubber', (x, 4.1), bev=0)
        for i in range(-6, 7):  # wire mesh
            d = i * .3; w = math.sqrt(max(0, 1.97 ** 2 - d * d)); M.box(x - w, x + w, 4.1 + d - .045, 4.1 + d + .045, z + 4.1, z + 4.17, 'steel', .02, seg=1); M.box(x + d - .045, x + d + .045, 4.1 - w, 4.1 + w, z + 4.13, z + 4.2, 'steel', .02, seg=1)
    M.box(7.15, 9.85, 2.75, 3.65, z, z + 1.0, 'crystal', .4, seg=6)
def dht(M):
    z = 1; pcb(M, 4.4, 6.4, z, 'pcbblack'); M.header([1, 2, 3], .8, z + .55); T = z + 2.0; o = M.box(.45, 3.95, 2.35, 6.75, z, T, 'dht', .12)
    vs = [(.85, 1.95), (2.05, 3.15)]; 
    for r in range(6):
        y = 2.85 + r * .62
        for a, b in ((.85, 1.7), (1.9, 2.5), (2.7, 3.55)): M.box(a, b, y - .13, y + .13, T - .02, T + .012, 'hole', .008, seg=1)
def pir(M):
    z = 1; pcb(M, 8, 7.4, z, 'pcbgreen', ((.6, 4.4), (7.4, 4.4))); M.header([3, 4, 5], .8, z + .55); c = (4, 5.0); M.box(1.2, 6.8, 2.2, 7.8, z, z + .5, 'dome', .12)
    import math as m; R = 2.62; rows = [(0, 1), (16, 6), (33, 12), (50, 18), (67, 18), (84, 18)]; vs = [(c[0], c[1], z + .5 + R)]; ring = [[0]]
    for a, n in rows[1:]:
        s = []
        for i in range(n): t = 2 * m.pi * i / n; s.append(len(vs)); vs.append((c[0] + R * m.sin(m.radians(a)) * m.cos(t), c[1] + R * m.sin(m.radians(a)) * m.sin(t), z + .5 + R * m.cos(m.radians(a))))
        ring.append(s)
    fs = [(0, ring[1][i], ring[1][(i + 1) % 6]) for i in range(6)]
    for p, q in zip(ring[1:], ring[2:]):
        n, k = len(p), len(q)
        if n == k: fs += [(p[i], q[i], q[(i + 1) % n], p[(i + 1) % n]) for i in range(n)]
        else:
            g = k // n if k % n == 0 else 0
            if g: 
                for i in range(n):
                    for j in range(g): fs.append((p[i], q[i * g + j], q[(i * g + j + 1) % k]))
                    fs.append((p[i], q[((i + 1) * g) % k], p[(i + 1) % n]))
            else:
                i = j = 0
                while i < n or j < k:
                    if j < k and (i >= n or (j + 1) / k <= (i + 1) / n + 1e-9): fs.append((p[i % n], q[j], q[(j + 1) % k])); j += 1
                    else: fs.append((p[i % n], q[j % k], p[(i + 1) % n])); i += 1
    M.mesh(vs, fs, 'dome', smooth=6, bev=.06, seg=2, edge=6)
def lcd(M):
    z = 1.6; pcb(M, 31, 12.4, z, 'pcbgreen', ((.9, 1.5), (30.1, 1.5), (.9, 12.1), (30.1, 12.1))); M.header([2, 3, 4, 5], .75, z + .5); pads(M, [(8 + i, 1.55) for i in range(16)], z, .3, 'tin')
    x0, x1, y0, y1 = 2.3, 28.7, 2.7, 11.7; T = z + 1.9
    M.cut(M.box(x0, x1, y0, y1, z, T, 'black', .12), M.box(3.1, 27.9, 3.95, 10.55, z - 1, T + 1, 'black', 0)); M.box(2.6, 28.4, 3.2, 11.2, z, T - .42, 'glassblue', .02)
    for x in (6, 15.5, 25):
        for y in (2.62, 11.78): M.box(x - .4, x + .4, y - .14, y + .14, z, z + .5, 'iron', .04)
def servo(M, horn=True):
    for x, a, m in ((2, 1.75, 'wbrown'), (3, 2.15, 'wred'), (4, 2.55, 'worange')): M.wire([(x, -.1, .5), (x, .9, .5), (a, 1.9, .6), (a, 2.9, .7)], .19, m, .5); M.box(x - .42, x + .42, -.45, .75, .15, .95, 'black', .06); M.box(x - .1, x + .1, -.3, .3, .93, .965, 'gold', .01)
    M.box(0, 9, 4.1, 6.3, 4.2, 4.9, 'servo', .1); M.box(.95, 8.05, 2.5, 7.9, 0, 6.6, 'servo', .16)
    for x in (.45, 8.55): M.cyl(.26, 4.87, 4.905, 'hole', (x, 5.2), bev=.01, segs=24)
    for x in (1.35, 7.65):
        for y in (2.9, 7.5): M.cyl(.2, 6.55, 6.63, 'steel', (x, y), bev=.04, segs=20)
    M.cyl(1.75, 6.5, 7.4, 'servo', (5.75, 5.2), bev=.12); M.cyl(.8, 6.5, 7.1, 'servo', (3.75, 5.2), bev=.1); M.cyl(.55, 7.35, 7.75, 'white', (5.75, 5.2), bev=.04)
    if horn: servohorn(M)
def servohorn(M):
    pts = []; cx, cy = 5.75, 5.2
    for t in range(90, 271, 15): pts.append((cx + .82 * math.cos(math.radians(t)), cy + .82 * math.sin(math.radians(t))))
    for t in range(-90, 91, 15): pts.append((cx + 3.7 + .42 * math.cos(math.radians(t)), cy + .42 * math.sin(math.radians(t))))
    o = M.prism(pts, 7.7, 8.1, 'white', bev=.07, node='horn'); M.cyl(.72, 7.7, 8.4, 'white', (cx, cy), bev=.08, node='horn'); M.cyl(.36, 8.35, 8.5, 'steel', (cx, cy), bev=.1, node='horn'); M.box(cx - .28, cx + .28, cy - .05, cy + .05, 8.49, 8.505, 'hole', .004, node='horn')
    for i in range(5): M.cyl(.11, 8.095, 8.106, 'hole', (cx + 1.4 + i * .5, cy), bev=.002, segs=16, node='horn')
def motor(M, fan=True):
    for x, a, m in ((3, 3.4, 'wred'), (4, 4.6, 'wblack')): M.wire([(x, -.1, .45), (x, .6, .45), (a, 1.5, .5), (a, 2.4, .6)], .19, m, .4); M.cyl(.13, -.12, .25, 'tin', (x, .45), axis='y', bev=.03, segs=14)
    M.lathe([(0, 0), (3.0, 0), (3.1, .1), (3.1, 4.6), (2.95, 4.8), (1.1, 4.8), (1.05, 4.86), (1.05, 5.2), (.95, 5.3), (0, 5.3)], 'steel', (4, 5, 0), segs=80, smooth=30); M.cyl(.24, 5.2, 7.4, 'tin', (4, 5), bev=.05, segs=20)
    for x in (2.2, 5.8): M.cyl(.2, 4.78, 4.81, 'hole', (x, 5), bev=.005, segs=20)
    if fan: motorfan(M)
def motorfan(M):
    M.lathe([(0, 6.1), (.78, 6.1), (.8, 6.15), (.8, 7.1), (.68, 7.25), (0, 7.28)], 'fan', (4, 5, 0), node='fan', segs=40)
    for b in range(3):
        n, k = 18, 15; vs = []
        for s in (0, 1):
            for i in range(n):
                r = .62 + (3.55 - .62) * i / (n - 1); wid = 38 + 14 * math.sin(math.pi * i / (n - 1)); mid = b * 120 + 16 * (i / (n - 1)) ** 1.5
                for j in range(k):
                    u = j / (k - 1) * 2 - 1; r = .62 + (3.6 - .62) * i / (n - 1) * (1 - .16 * abs(u) ** 3); t = math.radians(mid + u * wid); z = 6.62 + u * (.42 - .16 * i / (n - 1)) + (.09 if s else 0); vs.append((4 + r * math.cos(t), 5 + r * math.sin(t), z))
        o = n * k; f = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)]; fs = f + [tuple(q + o for q in reversed(t)) for t in f]; rim = [j for j in range(k)] + [i * k + k - 1 for i in range(1, n)] + [(n - 1) * k + j for j in range(k - 2, -1, -1)] + [i * k for i in range(n - 2, 0, -1)]
        fs += [(rim[i], rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)] + o, rim[i] + o) for i in range(len(rim))]; M.mesh(vs, fs, 'fan', node='fan', smooth=50)
def bat(M):
    for x, a, m in ((2, 1.75, 'wred'), (4, 4.25, 'wblack')): M.wire([(x, -.1, 1.5), (x, .5, 1.5), (a, 1.3, 1.6)], .17, m, .3); M.cyl(.13, -.14, .2, 'tin', (x, 1.5), axis='y', bev=.03, segs=14)
    M.box(.35, 5.65, .75, 1.65, .5, 3.1, 'rubber', .2, seg=5); M.cyl(.75, 1.5, 1.95, 'can', (1.65, 1.8), axis='y', bev=.08); M.cyl(.85, 1.5, 1.95, 'can', (4.35, 1.8), axis='y', bev=.08)
    M.box(0, 6, 1.9, 9.5, .05, 3.6, 'wblack', .22, seg=6); M.box(-.012, 6.012, 3.7, 9.0, .04, 3.612, 'label', .225, seg=6); M.box(.02, 5.98, 1.86, 2.1, .1, 3.55, 'steel', .2, seg=5)
def tr(M):
    M.wire([(1.4, 9.2, .9), (-.6, 9.8, .6), (-1.6, 11.4, .35), (-2.2, 13.4, .35), (-3.3, 14.1, .35)], .36, 'wblack', 1.4, 16); M.box(0, 14.4, 0, 12, 0, .8, 'tan', .1)
    for x in (.9, 13.5):
        for y in (.9, 11.1): M.cyl(.36, .75, 1.0, 'steel', (x, y), bev=.1); M.box(x - .28, x + .28, y - .05, y + .05, .98, 1.004, 'hole', .003)
    n = 22  # steel core, in thin sheets
    for i in range(n): z = .95 + i * .22; g = .03 * (i % 2); M.box(1.6 + g, 11 - g, 1.5 + g, 10.5 - g, z, z + .205, 'iron', .02, seg=1)
    for x, m in ((4.25, 'enamel'), (8.35, 'enamel2')):
        M.box(x - 1.45, x + 1.45, 2.4, 9.6, 1.4, 7.2, 'bobbin', .12); M.box(x - 1.2, x + 1.2, 2.55, 9.45, 1.6, 7.3, m, .3, seg=4)
        for i in range(17): y = 2.95 + i * .38; M.cyl(.2, x - 1.16, x + 1.16, m, (y, 7.32), axis='x', bev=.1, segs=14)
        M.box(x - 1.24, x + 1.24, 5.1, 6.9, 7.3, 7.56, 'tape', .1)
    for y in (4, 8):
        M.box(12.0, 14.1, y - .95, y + .95, .8, 3.2, 'term', .09); M.cyl(.5, 3.15, 3.25, 'steel', (12.85, y), bev=.05); M.box(12.42, 13.28, y - .06, y + .06, 3.24, 3.256, 'hole', .003); M.box(14.0, 15.2, y - .14, y + .14, 2.1, 2.36, 'tin', .05); M.wire([(9.4, y + .5, 6.6), (11.2, y + .3, 6), (12.1, y, 2.4)], .15, 'wred' if y == 4 else 'wblack', .8)

PICS = {
    'uno': (uno, (), (-1.4, -.5, 21.6, 16.7), dict(ppp=44, samples=80, tilt=.75)), 'bb': (bb, (), (-.5, -.5, 31.6, 19.7), dict(ppp=36)), 'sonar': (sonar, (), (-.6, -.8, 17.8, 8.2), dict(ppp=44, tilt=.6)), 'dht': (dht, (), (-.6, -.8, 5.2, 7.8), {}), 'pir': (pir, (), (-.6, -.8, 8.8, 8.8), dict(tilt=.8)),
    'lcd': (lcd, (), (-.6, -.8, 31.8, 13.8), dict(ppp=36)), 'servo': (servo, (False,), (-.9, -.8, 10.3, 9.3), dict(tilt=.3)), 'servo-horn': (servohorn, (), (4.7, 4.1, 10.1, 6.3), dict(shadow=False)), 'motor': (motor, (False,), (0, -.6, 8.6, 9.4), dict(tilt=.35)), 'motor-fan': (motorfan, (), (.3, 1.3, 7.7, 8.7), dict(shadow=False)),
    'bat': (bat, (), (-.6, -.6, 6.9, 10.4), dict(tilt=.6)), 'tr': (tr, (), (-3.6, -.6, 15.6, 14.7), dict(ppp=40, tilt=.35)),
}
MODELS = {'uno': (uno, ()), 'bb': (bbshell, ()), 'sonar': (sonar, ()), 'dht': (dht, ()), 'pir': (pir, ()), 'lcd': (lcd, ()), 'servo': (servo, ()), 'motor': (motor, ()), 'bat': (bat, ()), 'tr': (tr, ())}
