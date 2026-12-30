"""Builds every WireItUp part: pictures for the workbench (img/) and meshes for the 3D view (js/mesh/).

  python3.13 -m venv env && env/bin/pip install bpy pillow
  env/bin/python models/build.py            # everything
  env/bin/python models/build.py led uno    # only these
  env/bin/python models/build.py --mesh     # only the 3D meshes
  env/bin/python models/build.py --pack     # only save the pictures again, from the last renders
"""
import sys, os, json, time, contextlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import parts_basic as B
try: import parts_big as G
except ImportError: G = None
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); IMG = ROOT + '/img'; CACHE = os.path.dirname(os.path.abspath(__file__)) + '/.cache'
# picture name: (function, extra arguments, box as [x0, y0, x1, y1], options)
PICS = {f'led-{c}': (B.led, (c,), (-.9, -3.1, 1.9, .5), dict(lay=1, floor=-.95)) for c in ('red', 'green', 'blue', 'yellow', 'white', 'dead')}
PICS |= {f'led-{c}-on': (B.led, (c, True), (-.9, -3.1, 1.9, .5), dict(lay=1, floor=-.95, shadow=False)) for c in ('red', 'green', 'blue', 'yellow', 'white')}
PICS |= {
    'rgb': (B.rgb, (), (-.6, -3.4, 3.6, .5), dict(lay=1, floor=-1.2)), 'res': (B.res, (), (-.4, -.9, 4.4, .9), {}), 'dio': (B.dio, (), (-.4, -.9, 4.4, .9), {}), 'load': (B.load, (), (-.4, -1.1, 4.4, 1.1), {}),
    'btn': (B.btn, (False,), (-.8, -.4, 2.8, 3.5), {}), 'btn-cap': (B.btncap, (), (.1, .6, 1.9, 2.4), dict(shadow=False)), 'sw': (B.sw, (False,), (-1, -1.6, 3, .5), dict(lay=1, floor=-.55)), 'sw-lever': (B.swlever, (), (0, -2, 1.1, -1), dict(lay=1, shadow=False)),
    'pot': (B.pot, (False,), (-1.1, -3.9, 3.1, .5), dict(lay=1, floor=-.8)), 'pot-knob': (B.potknob, (), (-.4, -3.38, 2.4, -.58), dict(lay=1, shadow=False)), 'cap': (B.cap, (), (-1, -3.6, 2, .5), dict(lay=1, floor=-1.2)), 'cap-dead': (B.cap, (True,), (-1, -3.8, 2, .5), dict(lay=1, floor=-1.2)),
    'to92': (B.to92, (), (-.5, -2.8, 2.5, .5), dict(lay=1, floor=-.95)), 'reg': (B.reg, (), (-1, -3, 3, .5), dict(lay=1, floor=-.55)), 'ldr': (B.ldr, (), (-.9, -2.7, 1.9, .5), dict(lay=1, floor=-.3)),
    'buz': (B.buz, (True,), (-.8, -4.6, 3.8, .5), {}), 'seg': (B.seg, (), (-.9, -.5, 4.9, 6.5), {}), 'dip14': (B.dip, (14,), (-.8, -.4, 6.8, 3.4), {}), 'dip8': (B.dip, (8,), (-.8, -.4, 3.8, 3.4), {}),
}
MODELS = {'led': (B.led, ('white',)), 'rgb': (B.rgb, ()), 'res': (B.res, ()), 'dio': (B.dio, ()), 'load': (B.load, ()), 'btn': (B.btn, ()), 'sw': (B.sw, ()), 'pot': (B.pot, ()), 'cap': (B.cap, ()), 'to92': (B.to92, ()), 'reg': (B.reg, ()), 'ldr': (B.ldr, ()), 'buz': (B.buz, ()), 'seg': (B.seg, ()), 'dip14': (B.dip, (14,)), 'dip8': (B.dip, (8,))}
import parts_mods as X
import parts_more as Y
import parts_elec as E
import parts_comm as C
import parts_boards as A
if G: PICS |= G.PICS; MODELS |= G.MODELS
PICS |= X.PICS | Y.PICS | E.PICS | C.PICS | A.PICS | {'dip16': (B.dip, (16,), (-.8, -.4, 7.8, 3.4), {})}; MODELS |= X.MODELS | Y.MODELS | E.MODELS | C.MODELS | A.MODELS | {'dip16': (B.dip, (16,))}

def clean(im, shadow):
    """Lighten the shadow and fade it out before the edge of the picture"""
    if not shadow: return im
    near = Image.fromarray((np.asarray(im)[..., 3] > 215).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(9)); near = np.asarray(near).astype(np.float32) / 255
    a = np.asarray(im.convert('RGBA')).astype(np.float32); al = a[..., 3] / 255; h, w = al.shape; y, x = np.mgrid[0:h, 0:w]; edge = np.clip(np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / 16, 0, 1); part = np.clip((al - .8) / .15, 0, 1); soft = np.clip((al - .07) / .93, 0, 1) * .8 * edge * near
    a[..., 3] = 255 * (part * al + (1 - part) * soft); a[..., :3] *= (part + (1 - part) * .5)[..., None]; return Image.fromarray(a.round().astype(np.uint8))
@contextlib.contextmanager
def quiet():
    a, b = os.dup(1), os.open(os.devnull, os.O_WRONLY); os.dup2(b, 1)
    try: yield
    finally: os.dup2(a, 1); os.close(a); os.close(b)
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a[:2] != '--']; os.makedirs(IMG, exist_ok=True); os.makedirs(CACHE, exist_ok=True); ok = lambda n: not want or any(n == w or n.startswith(w + '-') for w in want)
    for n, (fn, a, box, opt) in PICS.items():
        if not ok(n) or '--mesh' in sys.argv: continue
        t = time.time(); tmp = f'{CACHE}/{n}.png'
        if '--pack' not in sys.argv:
            reset(); M = Model(); fn(M, *a); polish(M)
            with quiet(): picture(M, box, tmp, **opt)
        clean(Image.open(tmp), opt.get('shadow', True)).save(f'{IMG}/{n}.webp', quality=84, method=6, alpha_quality=80); print(f'{n:14} {os.path.getsize(f"{IMG}/{n}.webp") / 1024:6.1f} KB {time.time() - t:5.1f} s', flush=True)
    for n, (fn, a) in MODELS.items():
        if not ok(n): continue
        reset(); M = Model(); fn(M, *a); polish(M); d = export(M); json.dump(d, open(f'{CACHE}/{n}.json', 'w')); print(f'{n:14} mesh {sum(len(base64.b64decode(m[2])) // 6 for x in d.values() for m in x.values())} triangles', flush=True)
    models = {n: json.load(open(f'{CACHE}/{n}.json')) for n in MODELS if os.path.exists(f'{CACHE}/{n}.json')}
    # one file per part, so the 3D view loads only what a circuit uses
    MESH = ROOT + '/js/mesh'; os.makedirs(MESH, exist_ok=True)
    for n, d in models.items(): open(f'{MESH}/{n}.js', 'w').write(f'MODELS.parts[{json.dumps(n)}] = ' + json.dumps(d, separators=(',', ':')) + ';\n')
    open(ROOT + '/js/models.js', 'w').write("/* Materials of the 3D models. Made by models/build.py, so edit that instead. The meshes are in js/mesh/. */\nwindow.MODELS = " + json.dumps({'mats': {k: [c, r, m, x.get('glass', 0)] for k, (c, r, m, x) in MATS.items()}, 'parts': {}}, separators=(',', ':')) + ';\n')
    open(ROOT + '/js/pictures.js', 'w').write("/* Where each picture in img/ sits, in pitches: x, y, width, height. Made by models/build.py. */\nconst PICS = " + json.dumps({n: [b[0], b[1], round(b[2] - b[0], 3), round(b[3] - b[1], 3)] for n, (_, _, b, _) in PICS.items()}, separators=(',', ':')) + ';\n')
