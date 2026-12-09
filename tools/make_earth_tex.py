"""Build assets/earth_day.jpg and assets/earth_night.jpg (4096 x 2048, equirectangular, north up, 180 W at the left edge).
Sources (NASA, public domain; credit NASA Earth Observatory):
  day:   Blue Marble Next Generation, July base map (no baked relief shading: the game lights the real terrain itself)
         https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x5400x2700.jpg
  night: Black Marble 2016 colour, 3 km
         https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg
Night is reduced to light alone: the map's blue land / ocean ground tone is removed (lights are warm, R >> B), one grey channel.
Usage: python3 make_earth_tex.py day.jpg night.jpg assets/
"""
import sys, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
day, night, out = sys.argv[1:4]
W, H = 4096, 2048
Image.open(day).convert('RGB').resize((W, H), Image.LANCZOS).save(out + '/earth_day.jpg', quality=88, optimize=True)
n = np.asarray(Image.open(night).convert('RGB').resize((W, H), Image.LANCZOS), dtype=np.float32)
L = np.clip((n[..., 0] - 0.55 * n[..., 2]) / 120.0, 0, 1) ** 0.8 * 255
Image.fromarray(L.astype(np.uint8), 'L').save(out + '/earth_night.jpg', quality=85, optimize=True)
