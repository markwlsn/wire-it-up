"""The Arduino boards. Shapes and places follow the real ones, squeezed a little so that every pin sits on the grid of js/boards.js."""
from kit import *
from parts_big import socket, soic, qfp, smd, ecap, pads, trace, hole, UNO_TOP, UNO_BOT

MATS.update({'pcbteal': ('#00656f', .62, 0, {}), 'antgreen': ('#5d8f2e', .55, 0, {}), 'headwhite': ('#c9ccc9', .5, 0, {}), 'bluelens': ('#cfe0f5', .3, 0, {}), 'redlens': ('#f2dfa8', .3, 0, {})})
W = 'tin'
# ---------- things that many boards have ----------
def usbb(M, z, y0=4.2, y1=7.42): M.box(-.9, 2.75, y0, y1, z + .02, z + 3.5, 'shell', .1); M.box(-.98, -.7, y0 - .15, y1 + .15, z - .02, z + 3.62, 'shell', .08); [M.box(.5, 1.5, y0 + d, y0 + d + .4, z + 3.47, z + 3.53, 'iron', .03) for d in (.75, 2.07)]
def usbmicro(M, z, y, x=-.5, w=2.4, l=1.9): M.box(x, x + l, y - w / 2, y + w / 2, z, z + .95, 'alu', .08); M.box(x - .04, x + .1, y - w / 2 + .25, y + w / 2 - .25, z + .22, z + .72, 'hole', .02); [M.box(x + .55, x + .95, y + s * .62 - .12, y + s * .62 + .12, z + .93, z + .97, 'iron', .01) for s in (-1, 1)]; [M.box(x + l - .02, x + l + .28, y - .5 + i * .25 - .06, y - .5 + i * .25 + .06, z, z + .1, W, .01, seg=1) for i in range(5)]
def usbc(M, z, y, x=-.5, w=3.0, l=2.5): M.box(x, x + l, y - w / 2, y + w / 2, z, z + 1.15, 'alu', .42, seg=6); M.box(x - .04, x + .1, y - w / 2 + .4, y + w / 2 - .4, z + .32, z + .84, 'hole', .2, seg=4); M.box(x - .05, x + .4, y - .8, y + .8, z + .5, z + .64, 'black', .02)
def jack(M, z, y0=10.4, y1=13): M.box(-.45, 3.5, y0, y1, z, z + 2.6, 'black', .12); M.box(-.5, .75, y0 - .1, y1 + .1, z, z + 3.1, 'black', .14); M.box(3.44, 3.62, y0 + .8, y1 - .8, z, z + 1.7, W, .04)
def button(M, x, y, z, c='red', r=.4, s=.65): M.box(x - s, x + s, y - s, y + s, z, z + .85, 'shell', .07); M.cyl(r, z + .8, z + 1.15, c, (x, y), bev=.07)
def small(M, x, y, z, v=False): w, h = (.85, 1.25) if v else (1.25, .85); M.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + .5, 'alu', .05); M.cyl(.27, z + .45, z + .72, 'white', (x, y), bev=.05, segs=24)
def pinhead(M, x, y, nx, ny, z, m='black', p=1.0, tall=2.2):
    M.box(x - p / 2, x + (nx - .5) * p, y - p / 2, y + (ny - .5) * p, z, z + .95 * min(1, p + .1), m, .05); t = .13 * p
    for i in range(nx):
        for j in range(ny): M.box(x + i * p - t, x + i * p + t, y + j * p - t, y + j * p + t, z + .4, z + tall, 'gold', .04, seg=2)
def can(M, x0, x1, y0, y1, z, ant=None, m='alu'):
    """A radio module under a metal lid. ant: which side its antenna is on, and what it is made of"""
    M.box(x0, x1, y0, y1, z, z + .22, ant[1] if ant else 'pcbblack', .03); a = 1.15 if ant else .12; M.box(x0 + .1, x1 - a, y0 + .12, y1 - .12, z + .2, z + .72, m, .07)
    if ant:
        for i in range(5): u = x1 - a + .16 + i * .18; M.box(u, u + .06, y0 + .3, y1 - .3, z + .2, z + .235, 'gold', .005, seg=1)
        for i in range(4): u = x1 - a + .16 + i * .18; v = y0 + .3 if i % 2 else y1 - .36; M.box(u, u + .24, v, v + .06, z + .2, z + .235, 'gold', .005, seg=1)
def bga(M, x, y, w, h, z, m='epoxy', ht=.42): M.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z + .03, z + ht, m, .04); M.cyl(.09, z + ht - .002, z + ht + .004, 'grey', (x - w / 2 + .25, y - h / 2 + .25), bev=.001, segs=16)
def diamond(M, c, s, z, n=6, m='epoxy'):
    M.prism([(c[0] + s * a, c[1] + s * b) for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0))], z, z + .45, m, bev=.05)
    for i in range(n):
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)): u = .15 + (i + .5) * .7 / n; x, y = c[0] + sx * u * s, c[1] + sy * (1 - u) * s; M.box(x + sx * .08 - .07, x + sx * .08 + .07, y + sy * .08 - .07, y + sy * .08 + .07, z, z + .14, W, .01, seg=1)
def reg(M, x, y, z): M.box(x - .7, x + .7, y - .6, y + .6, z, z + .6, 'epoxy', .05); M.box(x - .35, x + .35, y + .55, y + 1.0, z, z + .14, W, .03); [M.box(x + d - .12, x + d + .12, y - .95, y - .55, z, z + .18, W, .02, seg=1) for d in (-.5, 0, .5)]
def coil(M, x, y, z, s=.95): M.box(x - s, x + s, y - s, y + s, z, z + .75, 'black', .16, seg=4)
def crystal(M, x, y, w, h, z, ht=.7): M.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + ht, 'crystal', min(w, h) * .38, seg=5)
def bits(M, z, vert=(), flat=(), tan=()):
    for x, y in vert: smd(M, x, y, .3, .55, z)
    for x, y in flat: smd(M, x, y, .55, .3, z)
    for x, y in tan: smd(M, x, y, .55, .32, z, 'tan', .24)
def lamps(M, z, pts):
    for x, y in pts: smd(M, x, y, .62, .34, z, 'smdled', .22)
def qwiic(M, x, y, z): M.box(x - .75, x + .75, y - 1.15, y + 1.15, z, z + 1.05, 'abs', .06); M.box(x + .5, x + .77, y - .85, y + .85, z + .25, z + .85, 'hole', .02); [M.box(x - .95, x - .73, y - .45 + i * .3 - .06, y - .45 + i * .3 + .06, z, z + .12, W, .01, seg=1) for i in range(4)]
def grid(M, cols, z, m):
    for i in range(cols):
        for j in range(8): x, y = 10.62 + i * (7.8 / cols) + .22, 8.2 + j * .6 + .19; M.box(x - .2, x + .2, y - .14, y + .14, z, z + .16, m, .02, seg=1)

# ---------- the size of an Uno ----------
def unobase(M, z=.95):
    M.prism([(0, .35), (.35, 0), (20.2, 0), (20.9, .7), (20.9, 2.6), (21, 2.9), (21, 13.1), (20.9, 13.4), (20.9, 15.3), (20.2, 16), (.35, 16), (0, 15.65)], z - .34, z, 'teal', bev=.04)
    socket(M, UNO_TOP[:10], 1, z); socket(M, UNO_TOP[10:], 1, z); socket(M, UNO_BOT[:7], 15, z); socket(M, UNO_BOT[7:], 15, z)
    for x, y in ((.95, 14.6), (20.2, 2.8), (20.15, 11.2)): hole(M, x, y, z, .46 if y == 2.8 else .62)
    lamps(M, z, [(16.1, 4.2)]); M.box(19.35, 20.0, 3.4, 3.74, z, z + .22, 'smdled', .03); return z
def fan(M, z, x0, y0, n, to, s=1):
    """Tracks from the pins to a chip"""
    for i in range(n): x = x0 + i; trace(M, [(x, y0), (x, y0 + s * (1.4 + i * .14)), (to[0] + i * .2, y0 + s * (2.4 + i * .14)), (to[0] + i * .2, to[1])], z + .004)
def unor4(M):
    z = unobase(M); usbc(M, z, 5.7); jack(M, z); button(M, .87, 2.6, z); pinhead(M, 19, 6, 2, 3, z); fan(M, z, 13, 1.5, 8, (12.5, 7.6)); qfp(M, 13.3, 9.6, 2.7, 13, z, .2); pinhead(M, 17.6, 10.0, 2, 5, z, p=.5, tall=1.2); reg(M, 5.3, 11.0, z); coil(M, 8.0, 10.6, z, .7)
    bits(M, z, [(3.2, 3.2), (3.8, 3.2), (4.4, 3.2), (4.2, 8.6), (4.8, 8.6), (16.0, 11.6), (16.6, 11.6)], [(3.3, 7.6), (3.3, 8.1), (10.4, 11.2), (10.4, 11.7)], [(5.2, 5.0), (5.2, 6.2), (10.4, 10.6), (16.2, 9.4)]); crystal(M, 10.2, 9.6, .5, .9, z, .3); lamps(M, z, [(16.1, 4.95), (16.1, 5.7)])
def unor4w(M):
    z = unobase(M); usbc(M, z, 5.45); jack(M, z, 11.0, 13.6); button(M, .87, 2.4, z); pinhead(M, 19, 6, 2, 3, z); qfp(M, 13.4, 5.2, 2.5, 13, z, .185); can(M, .3, 7.4, 7.0, 10.5, z, ('x', 'pcbblack')); grid(M, 12, z, 'redlens');     M.box(19.4, 21.1, 9.4, 10.6, z, z + .9, 'abs', .06); reg(M, 4.7, 12.4, z); pinhead(M, 4.4, 3.4, 3, 2, z, p=.8, tall=1.7); bits(M, z, [(8.4, 7.6), (8.4, 8.4), (8.4, 9.2), (9.0, 9.2), (7.4, 11.4), (8.0, 11.4)], [(15.9, 5.6), (15.9, 6.1)], [(4.0, 5.9), (8.7, 10.6), (7.9, 12.4)])
def unoq(M):
    z = unobase(M); usbc(M, z, 5.6); button(M, .87, 2.4, z, 'white'); pinhead(M, 19, 6, 2, 3, z); bga(M, 9.6, 4.2, 3.0, 2.5, z, ht=.5); bga(M, 14.0, 5.4, 2.4, 2.4, z, 'can', .5); can(M, .5, 6.6, 8.0, 12.0, z, ('x', 'antgreen')); grid(M, 13, z, 'bluelens'); pinhead(M, 4.0, 3.2, 4, 2, z, p=.72, tall=1.6); M.box(19.4, 21.1, 9.4, 10.6, z, z + .9, 'abs', .06)
    bits(M, z, [(11.8, 3.0), (11.8, 3.8), (15.7, 5.6), (15.7, 6.4), (7.4, 9.0), (7.4, 9.8), (7.4, 10.6), (8.1, 9.0), (8.1, 9.8)], [(5.0, 5.8), (5.0, 6.4), (6.0, 5.8), (6.0, 6.4), (17.0, 6.0), (17.0, 6.6)], [(3.3, 6.8), (7.0, 4.4), (8.6, 11.6)])
def unowifi(M):
    z = unobase(M); usbb(M, z); jack(M, z); button(M, .87, 2.6, z); pinhead(M, 19, 6, 2, 3, z); fan(M, z, 6, 1.5, 6, (11.0, 7.4)); diamond(M, (11.4, 10.4), 1.9, z, 8); can(M, 14.6, 18.4, 8.7, 12.4, z, ('x', 'pcbblack')); qfp(M, 5.6, 6.2, 1.35, 6, z, .19); ecap(M, 4.75, 12.05, .78, z, 2.0); ecap(M, 6.65, 12.05, .78, z, 2.0); reg(M, 4.8, 9.8, z); soic(M, 7.9, 9.0, 1.0, .9, 4, z, .22)
    bits(M, z, [(3.3, 3.4), (3.9, 3.4), (4.5, 3.4), (8.7, 11.4), (13.7, 8.9), (13.7, 9.7)], [(7.6, 6.0), (7.6, 6.5)], [(7.4, 7.6), (5.2, 4.5), (13.6, 11.8)]); lamps(M, z, [(16.1, 4.95), (16.1, 5.7)])
def leonardo(M):
    z = unobase(M); usbmicro(M, z, 5.6); jack(M, z); button(M, .87, 2.6, z); pinhead(M, 19, 6, 2, 3, z); fan(M, z, 13, 1.5, 8, (13.4, 8.4)); qfp(M, 14.3, 10.4, 2.1, 9, z, .2); reg(M, 5.6, 10.6, z)
    M.box(4.5, 5.4, 12.3, 13.4, z, z + .7, 'tan', .06); M.box(7.6, 8.5, 10.8, 11.9, z, z + .7, 'tan', .06); soic(M, 6.0, 7.6, 1.1, .9, 4, z, .24); crystal(M, 11.6, 10.4, .6, 1.0, z, .3)
    bits(M, z, [(3.3, 4.2), (3.9, 4.2), (4.5, 4.2), (17.0, 11.8), (17.6, 11.8), (11.6, 9.2)], [(3.3, 7.4), (3.3, 7.9), (8.2, 7.4), (8.2, 7.9), (11.6, 11.7)], [(5.2, 5.0), (17.2, 9.0), (8.2, 9.6)]); lamps(M, z, [(16.1, 4.95), (16.1, 5.7)])
def zero(M):
    z = unobase(M); usbmicro(M, z, 5.2); usbmicro(M, z, 8.3); jack(M, z); button(M, .87, 2.5, z); pinhead(M, 19, 6, 2, 3, z); fan(M, z, 13, 1.5, 8, (13.4, 8.2)); qfp(M, 14.4, 10.2, 2.0, 8, z, .21); qfp(M, 7.6, 6.2, 1.9, 9, z, .18); ecap(M, 4.75, 12.2, .72, z, 1.7); ecap(M, 10.6, 11.6, .72, z, 1.6); ecap(M, 17.3, 11.6, .66, z, 1.5); reg(M, 8.0, 11.2, z); pinhead(M, 4.4, 3.2, 5, 2, z, p=.5, tall=1.2)
    bits(M, z, [(3.2, 6.3), (3.8, 6.3), (4.4, 6.3), (17.2, 8.8), (17.8, 8.8)], [(10.2, 5.4), (10.2, 6.0), (11.8, 9.4), (11.8, 9.9)], [(5.0, 8.4), (5.0, 9.4), (10.2, 6.8), (12.0, 10.9)]); crystal(M, 10.4, 9.4, .5, .9, z, .3); lamps(M, z, [(16.1, 4.95), (16.1, 5.7)])

# ---------- the big ones ----------
TOPX = UNO_TOP + [22 + i for i in range(8)]
def megabase(M, m='black', z=.95):
    M.prism([(0, .35), (.35, 0), (33.2, 0), (34.6, 1.4), (34.6, 19.8), (33.4, 21), (.35, 21), (0, 20.65)], z - .34, z, 'teal', bev=.04)
    def head(xs, y): a, b = min(xs) - .5, max(xs) + .5; M.box(a, b, y - .49, y + .49, z, z + 2.1, m, .05); [holeat(x, y) for x in xs]
    def holeat(x, y): M.mesh([(x + dx * .24, y + dy * .24, z + 2.104) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], 'hole'); M.box(x - .15, x + .15, y - .05, y + .05, z + 1.9, z + 2.106, 'gold', .01, seg=1)
    for xs in (range(2, 12), range(13, 21), range(22, 30)): head(list(xs), 1)
    for xs in (range(6, 13), range(14, 22), range(23, 31)): head(list(xs), 20)
    M.box(31.51, 33.49, 1.5, 19.5, z, z + 2.1, m, .05); [holeat(x, y) for x in (32, 33) for y in range(2, 20)]
    for x, y in ((1.0, 19.2), (21.2, 2.75), (29.3, 16.6)): hole(M, x, y, z, .5)
    lamps(M, z, [(11.2, 6.2), (28.6, 8.2)]); return z
def megafan(M, z, to, n=8):
    for i in range(8): x = 13 + i; trace(M, [(x, 1.5), (x, 3.0 + i * .16), (to[0] + i * .22, 4.2 + i * .16), (to[0] + i * .22, to[1])], z + .004)
    for i in range(8): x = 22 + i; trace(M, [(x, 1.5), (x, 3.0 + i * .16), (to[0] + 2.2 + i * .22, 5.6 + i * .16), (to[0] + 2.2 + i * .22, to[1])], z + .004)
    for i in range(16): y = 3 + i; trace(M, [(31.5, y), (30.4 - abs(i - 7.5) * .12, y), (28.2 - abs(i - 7.5) * .12, to[1] + 1.2 + i * .22), (to[0] + 4.4, to[1] + 1.2 + i * .22)], z + .004)
def mega(M):
    z = megabase(M); usbb(M, z); jack(M, z, 14.6, 17.2); button(M, .87, 2.6, z); megafan(M, z, (16.4, 8.2)); qfp(M, 18.6, 10.4, 4.0, 19, z, .19); qfp(M, 6.2, 7.2, 1.5, 7, z, .19); crystal(M, 5.6, 9.9, 3.0, .95, z); pinhead(M, 6.2, 4.0, 3, 2, z); pinhead(M, 26.0, 9.6, 2, 3, z); ecap(M, 6.0, 16.0, .85, z, 2.2); ecap(M, 8.2, 16.0, .85, z, 2.2); reg(M, 4.8, 13.0, z)
    M.box(11.2, 11.9, 14.6, 16.0, z, z + .7, 'black', .06); soic(M, 9.6, 9.6, 1.0, .9, 4, z, .22); bits(M, z, [(4.0, 3.3), (9.2, 7.0), (9.8, 7.0), (10.4, 7.0), (22.6, 7.2), (23.2, 7.2), (14.6, 14.6), (15.2, 14.6)], [(12.6, 6.6), (12.6, 7.2), (18.4, 15.6), (18.4, 16.2)], [(3.9, 11.4), (9.8, 12.6), (18.4, 14.4), (15.0, 7.2)]); lamps(M, z, [(11.2, 7.1), (11.2, 8.0)])
def due(M):
    z = megabase(M); usbmicro(M, z, 5.4, w=2.6, l=2.1); usbmicro(M, z, 9.8, w=2.6, l=2.1); jack(M, z, 14.6, 17.2); button(M, .87, 2.6, z); megafan(M, z, (16.4, 7.4)); qfp(M, 18.6, 10.4, 5.4, 26, z, .19); pinhead(M, 25, 9, 2, 3, z); qfp(M, 6.4, 13.2, 1.5, 7, z, .19); bga(M, 7.0, 8.8, 1.1, 1.1, z); ecap(M, 8.6, 17.0, .85, z, 2.0)
    pinhead(M, 7.8, 5.0, 5, 2, z, p=.5, tall=1.2); reg(M, 17.0, 15.8, z); coil(M, 5.0, 16.4, z, .9); [M.box(18.8 + i * 1.2, 19.7 + i * 1.2, 15.2, 16.4, z, z + .75, 'tan', .06) for i in range(2)]; small(M, 28.6, 5.4, z)
    bits(M, z, [(3.4, 12.2), (4.0, 12.2), (12.6, 13.2), (13.2, 13.2), (22.6, 7.0), (23.2, 7.0)], [(3.4, 7.4), (3.4, 7.9), (10.2, 9.0), (10.2, 9.6), (13.0, 5.8)], [(9.4, 11.6), (5.0, 4.4), (12.9, 15.4), (14.4, 15.4), (13.4, 7.0)]); lamps(M, z, [(11.2, 7.1), (11.2, 8.0)]); crystal(M, 13.4, 9.6, .7, 1.1, z, .3)
def giga(M):
    z = megabase(M, 'headwhite'); usbc(M, z, 5.8); M.box(-.8, 4.6, 7.8, 13.0, z + .02, z + 2.5, 'alu', .08); M.box(-.86, -.7, 8.3, 12.5, z + .5, z + 2.1, 'hole', .02); [M.box(1.0, 2.2, y, y + .5, z + 2.46, z + 2.54, 'iron', .03) for y in (9.0, 11.3)]; M.box(-.6, 4.0, 14.6, 17.2, z, z + 2.0, 'black', .12); M.lathe([(0, -.9), (.75, -.9), (.75, -.5)], 'black', (0, 15.9, z + 1.0), 'x', segs=32)
    pinhead(M, 7.6, 5.2, 2, 10, z, p=.98, tall=2.3)
    bga(M, 16.4, 9.6, 3.6, 3.6, z, ht=.5); bga(M, 20.8, 9.6, 2.1, 2.1, z); bga(M, 12.2, 9.4, 1.7, 1.7, z); pinhead(M, 25, 9, 2, 3, z); M.box(5.2, 6.7, 2.7, 4.4, z, z + .5, 'alu', .06)
    small(M, .95, 2.2, z, True); pinhead(M, 17.4, 16.2, 5, 2, z, p=.5, tall=1.2); [bga(M, x, y, 1.1, .8, z, 'can') for x, y in ((11.6, 13.2), (13.6, 13.2))]; coil(M, 11.8, 15.4, z, .7)
    bits(M, z, [(14.0, 6.2), (14.6, 6.2), (15.2, 6.2), (18.0, 6.2), (18.6, 6.2), (15.4, 13.4), (16.0, 13.4), (16.6, 13.4), (18.6, 13.0), (19.2, 13.0)], [(22.8, 7.0), (22.8, 7.5), (12.0, 6.6), (12.0, 7.1)], [(17.6, 14.6), (18.6, 14.6), (22.8, 6.2), (13.4, 14.8)])

# ---------- small ones for a breadboard ----------
def nanobase(M, a=-.75, b=14.75, n=15, m='teal', y1=6, pad=True):
    t = 1.25; M.box(a, b, -.55, y1 + .55, t - .32, t, m, .05)
    for y in (0, y1):
        M.box(-.5, n - .5, y - .45, y + .45, .05, t - .33, 'black', .04); pads(M, [(x, y) for x in range(n)], t, .3, 'gold')
        for x in range(n): M.cyl(.12, t - .1, t + .35, 'gold', (x, y), bev=.04, segs=10); M.cyl(.1, -1.2, .05, 'gold', (x, y), bev=.02, segs=8, hide='pic')
    return t
NEAR = [(3.3, 3.05), (3.3, 3.65)]  # LED_BUILTIN and power, as in js/boards.js
def every(M):
    t = nanobase(M); usbmicro(M, t, 3, -1.45, 2.6, 2.2); small(M, 2.1, 3, t, True); lamps(M, t, NEAR); diamond(M, (11.6, 3), 1.7, t, 9); qfp(M, 6.6, 3, 1.15, 6, t, .16); reg1(M, 4.0, 2.0, t); bits(M, t, [(3.3, 4.6), (3.9, 4.6), (4.5, 4.6), (5.1, 1.6), (5.7, 1.6)], [(9.4, 1.6), (13.6, 1.9), (13.6, 4.2)], [(4.6, 3.6), (9.3, 4.2)])
def reg1(M, x, y, t): M.box(x - .4, x + .4, y - .55, y + .55, t, t + .42, 'epoxy', .04); [M.box(x + s * .5 - .1, x + s * .5 + .1, y + d - .08, y + d + .08, t, t + .1, W, .01, seg=1) for s in (-1, 1) for d in (-.35, 0, .35)]
def nanor4(M):
    t = nanobase(M); usbc(M, t, 3, -1.5, 2.9, 2.3); small(M, 1.9, 3, t, True); lamps(M, t, NEAR); qfp(M, 6.1, 3, 2.1, 12, t, .165); reg1(M, 3.4, 1.8, t); qwiic(M, 13.95, 3, t); bga(M, 11.0, 3.0, 1.0, 1.0, t, 'can', .3); bits(M, t, [(3.0, 4.5), (3.6, 4.5), (4.2, 4.5), (9.8, 1.6), (10.4, 1.6)], [(12.0, 4.1)], [(10.6, 4.6)])
def nano33iot(M):
    t = nanobase(M); usbmicro(M, t, 3, -1.45, 2.6, 2.2); small(M, 1.9, 3, t, True); lamps(M, t, NEAR); qfp(M, 6.3, 3, 1.7, 8, t, .18); reg1(M, 3.6, 2.1, t); can(M, 9.7, 14.7, 1.55, 4.45, t, ('x', 'pcbblack')); bits(M, t, [(3.0, 4.6), (3.6, 4.6), (4.2, 4.6), (4.6, 1.4)], [(4.2, 3.4)], [(7.6, 4.8)])
def nano33ble(M):
    t = nanobase(M); usbmicro(M, t, 3, -1.45, 2.6, 2.2); small(M, 1.9, 3, t, True); lamps(M, t, NEAR); can(M, 9.7, 14.7, 1.5, 4.5, t, ('x', 'antgreen')); bga(M, 4.2, 2.0, 1.0, .8, t); bga(M, 6.6, 1.8, .7, .7, t); bga(M, 6.6, 3.6, .8, 1.0, t, 'can', .5); bga(M, 5.4, 4.4, .6, .6, t); bga(M, 7.7, 2.7, .5, .5, t, 'white', .3); bits(M, t, [(3.0, 4.6), (3.6, 4.6), (5.4, 1.8), (5.4, 3.1), (4.3, 3.6)], [(7.6, 4.8)], [(7.7, 1.4)])
def nanorp(M):
    t = nanobase(M); usbmicro(M, t, 3, -1.45, 2.6, 2.2); small(M, 1.9, 2.4, t, True); lamps(M, t, NEAR); bga(M, 6.7, 3, 2.0, 2.0, t); [M.box(6.7 + sx * 1.02 - .04, 6.7 + sx * 1.02 + .04, 2.2 + i * .2, 2.28 + i * .2, t, t + .2, W, .005, seg=1) for sx in (-1, 1) for i in range(9)]; bga(M, 4.4, 3.2, 1.4, 1.8, t); can(M, 9.7, 14.7, 1.55, 4.45, t, ('x', 'pcbblack')); bga(M, 4.2, 1.7, .7, .6, t); bga(M, 3.0, 4.4, .8, .7, t, 'can', .4); bits(M, t, [(3.2, 1.5), (5.2, 4.7), (7.9, 4.6)], [(5.5, 1.3)], [(7.6, 1.3)])
def nanoesp(M):
    t = nanobase(M); usbc(M, t, 3, -1.5, 2.9, 2.3); small(M, 1.9, 3, t, True); lamps(M, t, NEAR); can(M, 9.5, 14.7, 1.5, 4.5, t, ('x', 'antgreen')); bga(M, 5.2, 2.0, 1.6, 1.4, t); bga(M, 4.4, 4.2, .7, .7, t); coil(M, 3.4, 2.0, t, .42); [smd(M, 6.6, 3.4 + i * .36, .55, .22, t) for i in range(5)]; bits(M, t, [(5.4, 4.3), (5.9, 4.3), (3.1, 4.4), (3.6, 4.4)], [], [(7.7, 1.6), (7.7, 4.4)])
def micro(M):
    t = nanobase(M, -1.1, 17.1, 17); usbmicro(M, t, 3, -1.55, 2.6, 2.4); diamond(M, (7.2, 3), 1.75, t, 10); lamps(M, t, [(4.0, 3), (12.6, 1.9), (13.35, 1.9)]); button(M, 15.6, 1.7, t, 'white', .34, .72); pinhead(M, 14.7, 3.45, 3, 2, t, p=.8, tall=1.6); crystal(M, 11.55, 2.2, .85, 1.05, t, .35); reg1(M, 11.55, 3.7, t); bits(M, t, [(3.1, 1.6), (3.1, 4.4), (4.9, 1.6), (4.9, 4.4), (13.3, 2.8)], [(9.4, 4.4), (12.9, 3.9)], [(9.4, 1.4)])
def promini(M):
    t = nanobase(M, -.8, 11.8, 12, 'pcbblue'); diamond(M, (3.0, 3.0), 1.48, t, 8); pads(M, [(4.5, 4.5), (5.5, 4.5), (10.5, 3.5), (10.5, 2.5)], t, .3); lamps(M, t, [(9.35, 1.9)]); small(M, 8.75, 3.6, t, True); crystal(M, 5.4, 2.4, .5, 1.1, t, .35); M.box(.2, .9, 1.4, 2.4, t, t + .4, 'epoxy', .04); smd(M, .7, 3.6, .62, .34, t, 'smdled', .22); bits(M, t, [(6.2, 2.0), (8.3, 1.6), (8.3, 2.4)], [(9.3, 4.6)])
def mkrbase(M):
    t = 1.25; a, b, c, d, k = -3.9, 15.6, -1.0, 9.0, .8; M.prism([(a + k, c), (b - k, c), (b - .25, c + .25), (b, c + k), (b, d - k), (b - .25, d - .25), (b - k, d), (a + k, d), (a + .25, d - .25), (a, d - k), (a, c + k), (a + .25, c + .25)], t - .32, t, 'teal', bev=.04)
    for y in (0, 8): socket(M, list(range(14)), y, t); [M.cyl(.1, -1.2, t - .3, 'gold', (x, y), bev=.02, segs=8, hide='pic') for x in range(14)]; M.box(-.5, 13.5, y - .45, y + .45, .05, t - .33, 'black', .04)
    for x, y in ((-3.0, 0), (-3.0, 8), (14.7, 0), (14.7, 8)): hole(M, x, y, t, .46)
    usbmicro(M, t, 4, -4.5, 2.7, 2.3); lamps(M, t, [(-1.5, .2), (-3.2, 1.7)]); M.box(-3.0, -.75, 5.6, 7.3, t, t + 1.5, 'abs', .08); M.box(-3.02, -2.8, 6.0, 6.9, t + .4, t + 1.2, 'hole', .02); small(M, 1.6, 4.0, t, True); return t
def mkrzero(M):
    t = mkrbase(M); qfp(M, 6.4, 4, 1.7, 8, t, .18); M.box(9.9, 15.2, 1.5, 6.6, t, t + .7, 'alu', .06); M.box(10.4, 14.0, 2.0, 2.3, t + .68, t + .72, 'hole', .01); reg1(M, 3.4, 5.4, t); bits(M, t, [(3.0, 2.4), (3.6, 2.4), (4.2, 2.4), (4.4, 5.6)], [(3.4, 3.4), (8.2, 6.0)], [(8.1, 1.8), (8.1, 5.4)])
def mkr1010(M):
    t = mkrbase(M); qfp(M, 5.6, 4, 1.7, 8, t, .18); can(M, 9.6, 15.0, 1.8, 6.2, t, ('x', 'pcbblack')); bga(M, 7.8, 5.0, .9, .9, t, 'white', .3); coil(M, .3, 2.2, t, .55); reg1(M, 3.3, 5.6, t); bits(M, t, [(2.8, 2.4), (3.4, 2.4), (7.4, 2.2), (8.0, 2.2), (4.4, 5.8)], [(3.3, 3.4), (7.7, 6.2)], [(7.8, 3.4)])

def lvl(M):
    t = nanobase(M, -.5, 5.5, 6, 'pcbred', 5)
    for x in (.35, 1.55, 3.45, 4.65):
        M.box(x - .28, x + .28, 2.2, 2.8, t, t + .38, 'epoxy', .04); [M.box(x + d - .07, x + d + .07, 2.02, 2.22, t, t + .1, W, .01, seg=1) for d in (-.18, .18)]; M.box(x - .07, x + .07, 2.78, 2.98, t, t + .1, W, .01, seg=1); smd(M, x, 1.55, .5, .27, t); smd(M, x, 3.45, .5, .27, t)

U, G, N = (-1.4, -.5, 21.6, 16.7), (-1.4, -.5, 35.2, 21.7), (-2.2, -1.2, 15.6, 7.6)
_ = {'unor4': (unor4, U), 'unor4w': (unor4w, U), 'unoq': (unoq, U), 'unowifi': (unowifi, U), 'leonardo': (leonardo, U), 'zero': (zero, U), 'mega': (mega, G), 'due': (due, G), 'giga': (giga, G), 'every': (every, N), 'nanor4': (nanor4, N), 'nano33iot': (nano33iot, N), 'nano33ble': (nano33ble, N), 'nanorp': (nanorp, N), 'nanoesp': (nanoesp, N), 'micro': (micro, (-2.2, -1.2, 18.0, 7.6)), 'promini': (promini, (-1.5, -1.2, 12.6, 7.6)), 'mkrzero': (mkrzero, (-5.0, -1.7, 16.4, 10.0)), 'mkr1010': (mkr1010, (-5.0, -1.7, 16.4, 10.0)), 'lvl': (lvl, (-1.1, -1.1, 6.1, 6.2))}
PICS = {n: (f, (), b, dict(ppp=44 if b in (U, N) else 40, samples=80, tilt=.75 if b in (U, G) else .6)) for n, (f, b) in _.items()}
MODELS = {n: (f, ()) for n, (f, b) in _.items()}
