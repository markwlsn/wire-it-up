"""Basics: the small parts that plug into the breadboard."""
from kit import *

def dome(M, cx, r, z0, flange, m, flat=True, top=None, segs=56):
    h = (top or z0 + 2) - r; prof = [(0, z0), (flange - .03, z0), (flange, z0 + .03), (flange, z0 + .24), (flange - .03, z0 + .27), (r, z0 + .29), (r, h)] + [(r * math.cos(math.radians(t)), h + r * math.sin(math.radians(t))) for t in range(9, 91, 9)]
    M.lathe(prof, m, (cx, 0, 0), segs=segs, clampx=r + .015 if flat else None, smooth=30)
def led(M, colour='red', lit=False):
    M.glow = colour if lit else None; M.leads([0, 1], .8); m = 'led' + colour
    if colour == 'dead': M.glow = None
    M.wire([(0, 0, .7), (0, 0, 1.55), (.12, 0, 1.6)], .085, 'tin', .1); M.wire([(1, 0, .7), (1, 0, 1.35)], .085, 'tin'); M.prism([(.42, 1.3), (1.08, 1.3), (1.08, 1.62), (.86, 1.82), (.5, 1.82), (.42, 1.62)], -.09, .09, 'tin', axis='y', bev=.02)
    dome(M, .5, .8, .72, .92, m, top=2.72)
def rgb(M, lit=False):
    for x, a in ((0, .62), (1, 1.2), (2, 1.8), (3, 2.38)): M.wire([(x, 0, -.06), (x, 0, .25), (a, 0, .8), (a, 0, 1.5)], .085, 'tin', .12); M.cyl(.09, -1.2, -.06, 'tin', (x, 0), bev=.02, segs=10, hide='pic')
    M.box(1.0, 1.9, -.12, .12, 1.4, 1.75, 'tin', .03); dome(M, 1.5, 1.02, .78, 1.16, 'ledwhite', top=2.98)
def res(M):
    for a, b in ((0, .8), (4, 3.2)): M.wire([(a, 0, -.06), (a, 0, .5), (b, 0, .5)], .09, 'tin', .28); M.cyl(.09, -1.2, -.06, 'tin', (a, 0), bev=.02, segs=10, hide='pic')
    half = [(.13, .72), (.32, .75), (.42, .83), (.455, .95), (.455, 1.2), (.42, 1.33), (.375, 1.45), (.365, 1.6)]; M.lathe([(0, .72)] + half + [(r, 4 - x) for r, x in reversed(half)] + [(0, 3.28)], 'beige', (0, 0, .5), 'x', 48, smooth=60)
def dio(M):
    for a, b in ((0, 1), (4, 3)): M.wire([(a, 0, -.06), (a, 0, .52), (b, 0, .52)], .11, 'tin', .28); M.cyl(.1, -1.2, -.06, 'tin', (a, 0), bev=.02, segs=10, hide='pic')
    M.cyl(.48, .95, 3.05, 'epoxy', (0, .52), axis='x', bev=.05); M.lathe([(.483, 2.45), (.488, 2.455), (.488, 2.755), (.483, 2.76)], 'silver', (0, 0, .52), 'x', 48)
def load(M):
    for a, b in ((0, .6), (4, 3.4)): M.wire([(a, 0, -.06), (a, 0, .62), (b, 0, .62)], .11, 'tin', .25); M.cyl(.1, -1.2, -.06, 'tin', (a, 0), bev=.02, segs=10, hide='pic')
    b = M.box(.5, 3.5, -.62, .62, .04, 1.2, 'ceramic', .05); M.box(.47, .6, -.5, .5, .14, 1.1, 'cement', .03); M.box(3.4, 3.53, -.5, .5, .14, 1.1, 'cement', .03)
def btn(M, cap=True):
    for y, d in ((0, 1), (3, -1)):
        for x in (0, 2): M.box(x - .17, x + .17, min(y - .05 * d, y + .55 * d), max(y - .05 * d, y + .55 * d), .5, .6, 'tin', .03); M.box(x - .13, x + .13, y - .06, y + .06, -1.1, .55, 'tin', .02)
    M.box(-.18, 2.18, .4, 2.6, .1, 1.1, 'black', .08); M.box(-.14, 2.14, .44, 2.56, 1.08, 1.22, 'steel', .06)
    for x in (.1, 1.9):
        for y in (.68, 2.32): M.cyl(.13, 1.1, 1.3, 'black', (x, y), bev=.05, segs=24)
    M.lathe([(.86, 1.2), (.86, 1.25), (.8, 1.28), (.74, 1.25), (.74, 1.2)], 'steel', (1, 1.5, 0))
    if cap: M.cyl(.7, 1.2, 1.75, 'black', (1, 1.5), bev=.09, node='cap')
def btncap(M): M.cyl(.7, 1.2, 1.75, 'black', (1, 1.5), bev=.09, node='cap')
def sw(M, lever=True):
    M.leads([0, 1, 2], .5); M.box(-.6, 2.6, -.5, .5, .42, 1.22, 'steel', .07); M.box(-.5, 2.5, -.42, .42, .34, .5, 'black', .03); M.box(.05, 1.95, -.28, .28, 1.1, 1.235, 'black', .02)
    for x in (-.3, 2.3): M.box(x - .1, x + .1, .47, .53, .5, .8, 'iron', .02)
    if lever: swlever(M)
def swlever(M): M.box(.16, .94, -.22, .22, 1.2, 1.78, 'black', .07, node='lever')
def pot(M, knob=True):
    M.leads([0, 1, 2], .7); M.box(-.7, 2.7, -.75, 0, .5, 3.45, 'blue', .09); M.cyl(1.32, -.02, .06, 'steel', (1, 1.98), axis='y', bev=.03)
    for x in (-.45, 2.45): M.cyl(.13, -.02, .05, 'tin', (x, .75), axis='y', bev=.03, segs=20)
    if knob: potknob(M)
def potknob(M):
    n = 24; pts = []
    for i in range(n * 4): t = 2 * math.pi * i / (n * 4); r = 1.2 if i % 4 in (0, 1) else 1.13; pts.append((1 + r * math.sin(t), 1.98 + r * math.cos(t)))
    M.prism(pts, .06, .72, 'black', axis='y', bev=.03, node='knob', smooth=60); M.cyl(.98, .66, .8, 'black', (1, 1.98), axis='y', bev=.06, node='knob'); M.box(.93, 1.07, .78, .815, 2.2, 2.94, 'print', .01, node='knob')
def cap(M, dead=False):
    M.leads([0, 1], .6); c = .5; s = 'burnt' if dead else 'sleeve'; M.cyl(1.08, .5, .68, 'rubber', (c, 0), bev=.04)
    M.lathe([(1.0, .58), (1.12, .6), (1.15, .66), (1.15, .82), (1.1, .9), (1.15, .98), (1.15, 3.02), (1.11, 3.08), (.98, 3.1)], s, (c, 0, 0), segs=64)
    top = [(1.02, 3.09), (.98, 3.13), (.9, 3.1), (0, 3.1)] if not dead else [(1.02, 3.09), (.98, 3.2), (.7, 3.32), (0, 3.42)]; M.lathe(top, 'can' if not dead else 'burnt', (c, 0, 0)); 
    if not dead: M.lathe([(1.154, .99), (1.157, 1.0), (1.157, 3.0), (1.152, 3.01)], 'stripe', (c, 0, 0), segs=16, arc=(14, 58), smooth=60)
def to92(M):
    for x, a in ((0, .52), (1, 1), (2, 1.48)): M.wire([(x, 0, -.06), (x, 0, .28), (a, 0, .62), (a, 0, .95)], .085, 'tin', .12); M.cyl(.09, -1.2, -.06, 'tin', (x, 0), bev=.02, segs=10, hide='pic')
    r = .98; pts = [(1 + r * math.cos(math.radians(t)), -.08 + r * .82 * math.sin(math.radians(t))) for t in range(-207, 28, 9)]; M.prism(pts, .85, 2.38, 'epoxy', bev=.05, smooth=40)
def reg(M):
    for x in (0, 1, 2): M.wire([(x, 0, -.06), (x, 0, .9)], .1, 'tin'); M.box(x - .19, x + .19, -.07, .07, .3, .62, 'tin', .03); M.cyl(.09, -1.2, -.06, 'tin', (x, 0), bev=.02, segs=10, hide='pic')
    M.box(-.6, 2.6, -.38, .5, .58, 1.86, 'epoxy', .07); t = M.box(-.6, 2.6, -.5, -.3, .62, 2.62, 'tin', .05); M.cut(t, M.cyl(.33, -1, 1, 'tin', (1, 2.24), axis='y', bev=0)); M.cyl(.09, .49, .505, 'rubber', (-.32, .84), axis='y', bev=.004, segs=20)
def ldr(M):
    M.leads([0, 1], 1.1); M.cyl(.96, -.2, .12, 'cds', (.5, 1.32), axis='y', bev=.07); pts = []; n = 6
    for i in range(n): z = 1.32 + .62 - i * 1.24 / (n - 1); w = math.sqrt(max(.05, .72 ** 2 - (z - 1.32) ** 2)); pts += [(.5 - w, .13, z), (.5 + w, .13, z)] if i % 2 == 0 else [(.5 + w, .13, z), (.5 - w, .13, z)]
    M.wire(pts, .055, 'track', .11, 8)
    for x in (.02, .98): M.cyl(.09, .1, .16, 'tin', (x, .8 if x < .5 else 1.84), axis='y', bev=.03, segs=20)
def buz(M, flat=False):
    if flat:  # lying picture: legs in the holes, round face to the camera
        for x, a in ((0, .7), (3, 2.3)): M.wire([(x, 0, .1), (x, -.35, .1), (a, -.8, .1), (a, -1.6, .1)], .09, 'tin', .2)
        c = (1.5, -2.35); z = 0
    else: M.leads([0, 3], .3); c = (1.5, 0); z = .15
    M.lathe([(0, z), (1.78, z), (1.84, z + .06), (1.84, z + 1.9), (1.78, z + 2.02), (1.6, z + 2.08), (.62, z + 2.08), (.56, z + 2.04), (.4, z + 2.0), (.3, z + 1.9), (.3, z + 1.5), (0, z + 1.5)], 'black', (*c, 0), segs=72)
    M.lathe([(1.5, z + 2.081), (1.52, z + 2.09), (1.56, z + 2.081)], 'grey', (*c, 0), segs=72)
def seg(M):
    for x in range(5):
        for y in (0, 6): M.box(x - .12, x + .12, y - .1, y + .1, -1.1, .5, 'tin', .02); M.box(x - .12, x + .12, *( (0, .6) if y == 0 else (5.4, 6)), .42, .52, 'tin', .02)
    M.box(-.5, 4.5, .4, 5.6, .15, 2.4, 'white', .05); M.box(-.5, 4.5, .4, 5.6, 2.3, 2.52, 'segface', .05)
def dip(M, n):
    w = n // 2; L, R = -.48, w - .52
    for x in range(w):
        for y, d in ((0, 1), (3, -1)):
            a, b = sorted((y - .02 * d, y + .5 * d)); M.box(x - .28, x + .28, a, b, .78, .9, 'tin', .04); a, b = sorted((y - .05 * d, y + .07 * d)); M.box(x - .28, x + .28, a, b, .3, .88, 'tin', .04); M.box(x - .11, x + .11, a, b, -1.1, .34, 'tin', .02)
    v = [(x, y, z) for z, i in ((.3, .09), (.84, 0), (1.5, .09)) for x, y in ((L + i, .44 + i), (R - i, .44 + i), (R - i, 2.56 - i), (L + i, 2.56 - i))]; f = [(0, 1, 2, 3), (8, 9, 10, 11)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for k in (0, 4) for i in range(4)]
    o = M.mesh(v, f, 'epoxy', bev=.045); c = M.cyl(.26, 1.36, 2, 'epoxy', (L + .06, 1.5), bev=0); M.cut(o, c); M.cyl(.13, 1.495, 1.503, 'rubber', (L + .5, 2.15), bev=.002, segs=24)
