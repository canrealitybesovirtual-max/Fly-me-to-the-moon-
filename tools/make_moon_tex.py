"""Build the Moon's assets from NASA's CGI Moon Kit (NASA Scientific Visualization Studio, public domain; credit NASA's
Scientific Visualization Studio, LRO LROC WAC colour mosaic and LRO LOLA elevation):
  assets/moon.jpg        4096 x 2048 colour (LROC WAC mosaic, poles filled), equirectangular, north up, 180 W at the left edge
  assets/moon_dem.bin.gz LOLA elevation, 4 px per degree (1440 x 720, same layout), int16 metres above the 1737.4 km sphere
  assets/moon_nrm.jpg    2048 x 1024 surface slopes from LOLA at 16 px per degree, box-filtered: R = east slope, G = north slope,
                         each 0.5 + slope / 1.4 (slopes beyond +-0.7, 35 deg, clip; rare at this 5 km scale)
Usage: python3 make_moon_tex.py assets/
"""
import sys, io, gzip, urllib.request, numpy as np
from PIL import Image

KIT = 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/'
Image.MAX_IMAGE_PIXELS = None

def get(name):
    with urllib.request.urlopen(KIT + name, timeout=600) as r: return r.read()

out = sys.argv[1]
col = Image.open(io.BytesIO(get('lroc_color_poles_4k.tif'))).convert('RGB')   # the kit's maps start at 180 W already
col.resize((4096, 2048), Image.LANCZOS).save(out + '/moon.jpg', quality=85, optimize=True)
dem = np.asarray(Image.open(io.BytesIO(get('ldem_4.tif'))), np.float32)   # km above 1737.4 km
assert dem.shape == (720, 1440), dem.shape
h = np.round(dem * 1000).astype('<i2')
with gzip.open(out + '/moon_dem.bin.gz', 'wb', 9) as f: f.write(h.tobytes())
big = Image.open(io.BytesIO(get('ldem_16.tif')))
H = np.asarray(big.resize((2048, 1024), Image.BOX), np.float64) * 1000   # m
W, Hh = 2048, 1024; lat = (0.5 - (np.arange(Hh) + 0.5) / Hh) * np.pi; dy = np.pi * 1737400 / Hh
dx = 2 * np.pi * 1737400 / W * np.maximum(np.cos(lat), 1e-3)[:, None]
se = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * dx)                             # wraps in longitude
pn = np.vstack([H[:1], H, H[-1:]]); sn = (pn[:-2] - pn[2:]) / (2 * dy)            # row 0 is north
enc = lambda x: np.clip(np.round((0.5 + x / 1.4) * 255), 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([enc(se), enc(sn), np.zeros((Hh, W), np.uint8)])).save(out + '/moon_nrm.jpg', quality=92, subsampling=0, optimize=True)
print('slopes sd %.3f %.3f' % (se.std(), sn.std()))
print('colour', col.size, 'dem km %.2f .. %.2f' % (dem.min(), dem.max()))
