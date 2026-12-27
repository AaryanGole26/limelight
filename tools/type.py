"""Makes the three display fonts and the two textures they are worn with.

    pip install fonttools brotli opencv-python numpy
    npm i --no-save @fontsource-variable/{archivo,rubik,urbanist,libre-caslon-condensed,bodoni-moda} @fontsource/{covered-by-your-grace,yellowtail}
    python tools/type.py

Board and Press are narrow cuts of Archivo. Ink is Rubik Black after its ink has soaked into the paper.
Both are under the SIL Open Font License, and so are the results.
"""
import sys, os, numpy as np, cv2
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else ROOT, 'node_modules', '@fontsource-variable')
OUT = os.path.join(ROOT, 'assets', 'fonts'); TEX = os.path.join(ROOT, 'assets', 'textures'); os.makedirs(TEX, exist_ok=True)

def rename(f, name):
    for r in list(f['name'].names):
        if r.nameID in (1, 3, 4, 6, 16): f['name'].setName(name.replace(' ', '') if r.nameID == 6 else name, r.nameID, r.platformID, r.platEncID, r.langID)
def save(f, name): f.flavor = 'woff2'; p = os.path.join(OUT, name + '.woff2'); f.save(p); print(name, os.path.getsize(p) // 1024, 'KB')

def noise(n, low, high, seed):
    """Seamless noise: only waves between two lengths, so the tile has no edges."""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; d = np.hypot(*np.meshgrid(f, f)); s = np.fft.fft2(r.standard_normal((n, n))) * np.exp(-((d - (low + high) / 2) / ((high - low) / 2)) ** 2)
    v = np.real(np.fft.ifft2(s)); return (v - v.mean()) / v.std()

def flat(font, name):
    """The outline of a glyph as closed curves, sampled finely."""
    pen = DecomposingRecordingPen(font.getGlyphSet()); font.getGlyphSet()[name].draw(pen); shapes, pts = [], []
    for op, a in pen.value:
        if op == 'moveTo': pts = [a[0]]
        elif op == 'lineTo': pts.append(a[0])
        elif op == 'qCurveTo':
            off = list(a)
            if off[-1] is None: off = off[:-1]; s = tuple((np.array(off[-1]) + off[0]) / 2); pts = [s]; off = off + [s]
            for i, c in enumerate(off[:-1]):
                p0, end = pts[-1], off[-1] if i == len(off) - 2 else tuple((np.array(c) + off[i + 1]) / 2)
                for k in range(1, 9): u = k / 8; pts.append(tuple((1 - u) ** 2 * np.array(p0) + 2 * u * (1 - u) * np.array(c) + u * u * np.array(end)))
        elif op in ('closePath', 'endPath') and len(pts) > 2: shapes.append(np.array(pts))
    return shapes

def soak(src, name):
    f = TTFont(src); f = instantiateVariableFont(f, {'wght': 900}); up = f['head'].unitsPerEm; q = 640 / up; pad = 60; rough, fine = noise(1024, 14, 46, 5), noise(1024, 60, 150, 9); glyf, hmtx = f['glyf'], f['hmtx']; made = {}
    for g in f.getGlyphOrder():
        shapes = flat(f, g)
        if not shapes: continue
        a = np.vstack(shapes) * q; lo = np.floor(a.min(0)) - pad; w, h = (np.ceil(a.max(0)) + pad - lo).astype(int); cover = np.zeros((h, w), np.int32)
        for s in shapes:                                                    # overlapping parts: count which way each one turns
            p = np.round((s * q - lo) * 16).astype(np.int32); turn = np.sum(s[:, 0] * np.roll(s[:, 1], -1) - np.roll(s[:, 0], -1) * s[:, 1]); m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [p], 1, shift=4); cover += m.astype(np.int32) * (1 if turn < 0 else -1)
        m = (cover > 0).astype(np.float32); soft = cv2.GaussianBlur(m, (0, 0), 9.5); k = sum(map(ord, g)) * 37 % 512; n = rough[k:, k:][:h, :w] if h + k <= 1024 and w + k <= 1024 else np.resize(rough, (h, w)); n2 = fine[k:, k:][:h, :w] if h + k <= 1024 and w + k <= 1024 else np.resize(fine, (h, w))
        ink = cv2.GaussianBlur((soft + 0.045 * n + 0.02 * n2 > 0.40).astype(np.float32), (0, 0), 2.8); cs, tree = cv2.findContours((ink > 0.5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); pen = TTGlyphPen(None); n = 0
        for c, t in zip(cs, tree[0] if tree is not None else []):
            if cv2.contourArea(c) < 60: continue
            c = cv2.approxPolyDP(c, 0.75, True)[:, 0, :].astype(float); c = (c + lo) / q
            if len(c) < 3: continue
            turn = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]); hole = t[3] >= 0
            if (turn > 0) != hole: c = c[::-1]
            mid = (c + np.roll(c, -1, 0)) / 2; pen.moveTo(tuple(np.round(mid[-1]).astype(int)))   # curves through the middles, so the edge stays soft
            for a, b in zip(c, mid): pen.qCurveTo(tuple(np.round(a).astype(int)), tuple(np.round(b).astype(int)))
            pen.closePath(); n += 1
        if n: made[g] = pen.glyph()
    for g, new in made.items(): glyf[g] = new; new.recalcBounds(glyf); hmtx[g] = (hmtx[g][0] + round(0.012 * up), new.xMin)
    for t in ('fpgm', 'prep', 'cvt ', 'gasp', 'HVAR', 'MVAR', 'STAT'):
        if t in f: del f[t]
    rename(f, 'Limelight Ink'); save(f, name)

for part in ('latin', 'latin-ext'):
    for name, wdth in (('Board', 62), ('Press', 80)):
        f = instantiateVariableFont(TTFont(f'{SRC}/archivo/files/archivo-{part}-standard-normal.woff2'), {'wdth': wdth, 'wght': (700, 900)}); rename(f, 'Limelight ' + name); save(f, f'limelight-{name.lower()}-{part}')
    soak(f'{SRC}/rubik/files/rubik-{part}-wght-normal.woff2', f'limelight-ink-{part}')

def squeeze(src, name, title, wide, keep):
    """A tall cut: the letters are drawn narrower, and their thin lines kept."""
    f = instantiateVariableFont(TTFont(src), keep); up = f['head'].unitsPerEm; glyf, hmtx = f['glyf'], f['hmtx']; set_ = f.getGlyphSet(); new = {}
    from fontTools.pens.transformPen import TransformPen
    for g in f.getGlyphOrder():
        pen = TTGlyphPen(None); dec = DecomposingRecordingPen(set_); set_[g].draw(TransformPen(dec, (wide, 0, 0, 1, 0, 0)))
        for op, a in dec.value: getattr(pen, op)(*a)
        new[g] = pen.glyph()
    for g, q in new.items(): glyf[g] = q; q.recalcBounds(glyf); hmtx[g] = (round(hmtx[g][0] * wide), getattr(q, 'xMin', 0) or 0)
    for t in ('GPOS', 'fpgm', 'prep', 'cvt ', 'gasp', 'HVAR', 'MVAR', 'STAT'):
        if t in f: del f[t]
    rename(f, title); save(f, name)
import shutil
for part in ('latin', 'latin-ext'):
    squeeze(f'{SRC}/bodoni-moda/files/bodoni-moda-{part}-wght-normal.woff2', f'limelight-rave-{part}', 'Limelight Rave', 0.60, {'wght': 640})
    for a, b in (('urbanist/files/urbanist', 'urbanist'), ('libre-caslon-condensed/files/libre-caslon-condensed', 'caslon-condensed')): shutil.copyfile(f'{SRC}/{a}-{part}-wght-normal.woff2', os.path.join(OUT, f'{b}-{part}.woff2'))
PLAIN = SRC.replace('fontsource-variable', 'fontsource')
shutil.copyfile(f'{PLAIN}/covered-by-your-grace/files/covered-by-your-grace-latin-400-normal.woff2', os.path.join(OUT, 'grace-latin.woff2')); shutil.copyfile(f'{PLAIN}/yellowtail/files/yellowtail-latin-400-normal.woff2', os.path.join(OUT, 'yellowtail-latin.woff2'))

def tile(name, a): cv2.imwrite(os.path.join(TEX, name + '.png'), np.dstack([np.full(a.shape + (3,), 255, np.uint8), (np.clip(a, 0, 1) * 255).astype(np.uint8)]), [cv2.IMWRITE_PNG_COMPRESSION, 9])
N = 384; wear = 0.62 * noise(N, 60, 150, 1) + 0.42 * noise(N, 2, 12, 2) + 0.35 * noise(N, 20, 60, 3)
tile('worn', np.clip((wear + 1.18) * 2.4, 0.0, 1))                         # white where the print held, clear where it wore off
tile('soak', 0.90 + 0.085 * noise(N, 4, 16, 4) + 0.075 * noise(N, 50, 130, 5))
