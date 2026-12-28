"""Packs the surface textures as KTX2 (Basis Universal) into assets/tex.js, so that they stay compressed in graphics memory.
Usage: python3 tools/ktx2.py <folder with NAME.d.webp, NAME.n.webp, NAME.r.webp> <folder of toktx, from KTX-Software 4.4>"""
import base64, concurrent.futures as cf, glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
src, tool = sys.argv[1:3]; out = tempfile.mkdtemp(); env = dict(os.environ, LD_LIBRARY_PATH=os.path.join(tool, '..', 'lib'))
GROUND = ['grass', 'paver', 'asphalt', 'gravel', 'soil']  # layers of the ground arrays, same order as in src/ground.js

def pack(name, images, enc, srgb):
    files = []
    for i, im in enumerate(images):
        f = f'{out}/{name}.{i}.png'; im.transpose(Image.FLIP_TOP_BOTTOM).save(f); files.append(f)  # a compressed picture cannot be flipped while it loads
    o = f'{out}/{name}.ktx2'
    layers = ['--layers', str(len(files))] if len(files) > 1 else []
    subprocess.run([f'{tool}/toktx', '--t2', '--genmipmap', '--assign_oetf', 'srgb' if srgb else 'linear', '--assign_primaries', 'bt709' if srgb else 'none', *enc, *layers, o, *files], check=True, env=env)
    return name, 'data:image/ktx2;base64,' + base64.b64encode(open(o, 'rb').read()).decode()

etc = lambda q: ['--encode', 'etc1s', '--clevel', '2', '--qlevel', str(q)]
uastc = ['--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '1.5', '--zcmp', '18']
jobs = []
names = sorted({os.path.basename(f).split('.')[0] for f in glob.glob(src + '/*.webp')})
for n in names:
    for c, q, s in (('d', 150, True), ('n', 220, False), ('r', 90, False)): jobs.append((f'{n}.{c}', [Image.open(f'{src}/{n}.{c}.webp').convert('RGB')], etc(q), s))
def height(n):
    a = np.asarray(Image.open(f'{src}/{n}.d.webp').convert('L').resize((512, 512), Image.LANCZOS), float); lo, hi = np.percentile(a, [2, 98]); return np.clip((a - lo) / (hi - lo), 0, 1)
def nh(n):  # x and y of the normal, and the height
    a = np.asarray(Image.open(f'{src}/{n}.n.webp').convert('RGB').resize((512, 512), Image.LANCZOS)).copy(); a[..., 2] = (height(n) * 255).astype('uint8'); return Image.fromarray(a)
jobs.append(('ground.d', [Image.open(f'{src}/{n}.d.webp').convert('RGB') for n in GROUND], etc(170), True))
jobs.append(('ground.n', [nh(n) for n in GROUND], uastc, False))
with cf.ThreadPoolExecutor(6) as ex: done = dict(ex.map(lambda j: pack(*j), jobs))
body = ', '.join('"%s": {%s}' % (n, ', '.join(f'"{c}": "{done[f"{n}.{c}"]}"' for c in ('dnr' if n != 'ground' else 'dn'))) for n in names + ['ground'])
open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex.js'), 'w').write('window.TEX={' + body + '};\n')
