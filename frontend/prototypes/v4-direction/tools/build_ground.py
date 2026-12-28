"""Satellite imagery and terrain heights for the prototype map.
Needs: rasterio numpy pillow scipy requests.   usage: build_ground.py OUT_DIR

Imagery: Copernicus Sentinel-2 L2A true colour, open data on AWS (sentinel-cogs).
Heights: AWS Terrain Tiles. Both are map context only, never survey data."""
import io, json, math, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, requests
from PIL import Image
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from scipy.ndimage import distance_transform_edt, gaussian_filter
OUT = sys.argv[1]; R = 6378137
mx = lambda lon: math.radians(lon) * R
my = lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R
BASE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/43/P/'
scene = lambda tile, month, name: f'{BASE}{tile}/{month}/{name}_L2A/TCI.tif'
# The first scene wins; later ones fill what it does not cover.
NUGU = [scene('FP', '2025/12', 'S2A_43PFP_20251213_1'), scene('FP', '2025/12', 'S2B_43PFP_20251213_0'), scene('GP', '2025/12', 'S2B_43PGP_20251213_0'), scene('FN', '2025/12', 'S2A_43PFN_20251213_1'), scene('GN', '2025/12', 'S2C_43PGN_20251208_0')]
SQUARE = [scene('EQ', '2025/12', 'S2C_43PEQ_20251211_0'), scene('DQ', '2025/12', 'S2C_43PDQ_20251211_0')]

def imagery(name, urls, box, width, quality):
    x0, y0, x1, y1 = mx(box[0]), my(box[1]), mx(box[2]), my(box[3]); height = round(width * (y1 - y0) / (x1 - x0))
    def read(url):
        with rasterio.open(url) as src, WarpedVRT(src, crs='EPSG:3857', transform=from_bounds(x0, y0, x1, y1, width, height), width=width, height=height, resampling=Resampling.cubic, nodata=0) as v: return v.read().astype(float)
    with ThreadPoolExecutor(4) as pool: layers = list(pool.map(read, urls))
    a = layers[0]
    for b in layers[1:]:
        both = (a.min(0) > 0) & (b.min(0) > 0)
        if both.sum() > 5000: b = b * (a[:, both].mean(1) / b[:, both].mean(1))[:, None, None]
        weight = np.clip(distance_transform_edt(a.min(0) > 0) / 40, 0, 1) if (a.min(0) == 0).any() else 1  # soft seam
        a = np.where(b.min(0) > 0, a * weight + b * (1 - weight), a)
    a = np.moveaxis(a, 0, 2); print(name, a.shape, 'missing', round(float((a.sum(2) == 0).mean()), 4), np.percentile(a, (1, 50, 99), axis=(0, 1)).round())
    # One tone curve for every image, so their edges match.
    a = np.clip((a - 12) / 175, 0, 1) ** 0.86; grey = a.mean(2, keepdims=True); a = np.clip(grey + (a - grey) * 1.18, 0, 1)
    Image.fromarray((a * 255).astype('uint8')).save(f'{OUT}/{name}.webp', quality=quality, method=6)

def heights(name, box, z):
    n = 2 ** z; tx = lambda lon: (lon + 180) / 360 * n; ty = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    X0, X1, Y0, Y1 = int(tx(box[0])), int(tx(box[2])), int(ty(box[3])), int(ty(box[1]))
    def get(a):
        r = requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{a[0]}/{a[1]}.png', timeout=30); r.raise_for_status()
        p = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float); return a, p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768
    d = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256))
    with ThreadPoolExecutor(12) as pool:
        for (a, b), p in pool.map(get, [(a, b) for a in range(X0, X1 + 1) for b in range(Y0, Y1 + 1)]): d[(b - Y0) * 256:(b - Y0 + 1) * 256, (a - X0) * 256:(a - X0 + 1) * 256] = p
    d = np.clip(gaussian_filter(d, 0.8), 0, None); q = (d * 2).round().astype(int)  # half-metre steps in red and green
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype('uint8')).save(f'{OUT}/{name}.png', optimize=True)
    print(name, d.shape, round(d.min()), round(d.max())); return dict(z=z, x=X0, y=Y0, columns=X1 - X0 + 1, rows=Y1 - Y0 + 1)

wide, core, square = (76.05, 11.62, 76.92, 12.30), (76.37, 11.86, 76.75, 12.12), (74.93, 12.60, 75.07, 12.72)
jobs = [lambda: imagery('nugu-wide', NUGU, wide, 3000, 58), lambda: imagery('nugu-core', NUGU[:1], core, 3900, 60), lambda: imagery('square', SQUARE, square, 1520, 66), lambda: heights('nugu-heights', wide, 11), lambda: heights('square-heights', square, 12)]
with ThreadPoolExecutor(5) as pool: done = [f.result() for f in [pool.submit(j) for j in jobs]]
json.dump({'nugu': {'images': [['nugu-wide', wide], ['nugu-core', core]], 'heights': done[3]}, 'square': {'images': [['square', square]], 'heights': done[4]}}, open(f'{OUT}/ground.json', 'w'))
