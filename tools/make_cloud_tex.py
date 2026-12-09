"""Build assets/clouds.jpg (2048 x 1024, ~20 km a pixel, equirectangular, north up, 180 W at the left edge) from real satellite imagery.
Sources (NASA GIBS, public domain; credit NASA EOSDIS GIBS / NOAA GOES / JMA Himawari / NASA Aqua MODIS):
  10.3 um 'clean' infrared brightness temperature from GOES-East, GOES-West and Himawari at one instant (geostationary),
  gaps (Europe, Africa, the Indian Ocean, the poles) filled from Aqua MODIS band 31 (11 um) passes that day (the day pass
  where the snapshot is in daylight: Aqua crosses at 13:30 local, so at 12:00Z Africa and Europe are ~1-3 h off).
Cloud from infrared: tops are colder than the clear surface below them. Clear-sky temperature = the 92nd percentile in
2.8 degree blocks, at least the 97th over 11 degrees less 6 K (smoothed); the deficit dT gives the top height (6.5 K per km, the standard lapse rate) and an optical
depth that grows with it (low cloud ~10, deep convection ~80; IR alone cannot see thin cirrus as thin).
Output channels: R = sqrt(mean tau / 80), G = top height / 16 km (smooth, defined in clear gaps too), B = cloud cover.
Usage: python3 make_cloud_tex.py 2026-12-01T12:00:00Z assets/   (the moment in the game: trade cumulus over the site)
"""
import sys, io, urllib.request, xml.etree.ElementTree as ET, numpy as np
from PIL import Image

W, H = 4096, 2048
WMS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326' \
      '&BBOX=-180,-90,180,90&WIDTH=%d&HEIGHT=%d&FORMAT=image/png&LAYERS=%s&TIME=%s'
CMAP = 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/%s.xml'

def get(url):
    with urllib.request.urlopen(url, timeout=300) as r: return r.read()

def palette(name, kelvin_offset):   # colormap entries -> (rgb array, value array in K) from the interval midpoints
    rgb, val = [], []
    for e in ET.fromstring(get(CMAP % name)).iter('ColorMapEntry'):
        if e.get('transparent') == 'true' or not e.get('value'): continue
        a, b = (float(x) for x in e.get('value').strip('([])').split(','))
        rgb.append([int(c) for c in e.get('rgb').split(',')]); val.append((a + b) / 2 + kelvin_offset)
    return np.array(rgb, np.float32), np.array(val, np.float32)

def blur(a, s):   # separable Gaussian (sigma s px); wraps in longitude, clamps at the poles
    k = np.exp(-0.5 * (np.arange(-3 * s, 3 * s + 1) / s) ** 2); k /= k.sum(); r = len(k) // 2
    a = sum(w * np.roll(a, i - r, 1) for i, w in enumerate(k))
    p = np.pad(a, ((r, r), (0, 0)), 'edge')
    return sum(w * p[i:i + a.shape[0]] for i, w in enumerate(k)).astype(np.float32)

def layer(name, time, pal):   # brightness temperature (K), NaN where the layer has no data
    a = np.asarray(Image.open(io.BytesIO(get(WMS % (W, H, name, time)))).convert('RGBA'))
    out = np.full((H, W), np.nan, np.float32); m = a[..., 3] > 0
    u, inv = np.unique(a[m][:, :3], axis=0, return_inverse=True)   # nearest palette colour per distinct colour
    d = ((u[:, None, :].astype(np.float32) - pal[0][None]) ** 2).sum(-1)
    out[m] = pal[1][d.argmin(1)][inv.ravel()]
    return out

time = sys.argv[1]; day = time[:10]; out = sys.argv[2]
hour = int(time[11:13]) + int(time[14:16]) / 60
ir = palette('Clean_Longwave_Infrared_Window_Band', 273.15); m31 = palette('MODIS_Brightness_Temp_Band31', 0)
lat = np.radians(90 - (np.arange(H) + 0.5) * 180 / H)[:, None]; lon = -180 + (np.arange(W) + 0.5) * 360 / W
# each geostationary pixel from the satellite that sees it most directly, out to 62 degrees from the sub-satellite point
# (beyond that the slant path through the air reads cold and fakes cloud at the disc edge)
bt = np.full((H, W), np.nan, np.float32); best = np.full((H, W), np.cos(np.radians(62)), np.float32)
for n, lon0 in (('GOES-East_ABI_Band13_Clean_Infrared', -75.2), ('GOES-West_ABI_Band13_Clean_Infrared', -137.2),
                ('Himawari_AHI_Band13_Clean_Infrared', 140.7)):
    t = layer(n, time, ir); c = (np.cos(lat) * np.cos(np.radians(lon - lon0))[None]).astype(np.float32)
    m = ~np.isnan(t) & (c > best); bt[m] = t[m]; best[m] = c[m]
# the rest from Aqua: the daytime pass where it is day at the snapshot time, else the night pass
sol = (hour + lon / 15) % 24; dayside = np.broadcast_to(((sol > 6) & (sol < 18))[None], (H, W))
d, n = layer('MODIS_Aqua_Brightness_Temp_Band31_Day', day, m31), layer('MODIS_Aqua_Brightness_Temp_Band31_Night', day, m31)
fill = np.where(dayside, np.where(np.isnan(d), n, d), np.where(np.isnan(n), d, n))
bt = np.where(np.isnan(bt), fill, bt)
print('coverage %.4f' % (1 - np.isnan(bt).mean()))
# clear-sky temperature: a warm percentile per 2.8 degree block, raised to a large-area clear estimate where a block is
# overcast (sea and lowland surface temperature varies smoothly), then smoothed
def warm(B, q):
    blk = bt.reshape(H // B, B, W // B, B).transpose(0, 2, 1, 3).reshape(H // B, W // B, -1)
    v = np.nanpercentile(blk, q, axis=2); return np.where(np.isnan(v), np.nanmean(v), v).astype(np.float32)
big = np.asarray(Image.fromarray(warm(128, 97), 'F').resize((W // 32, H // 32), Image.BILINEAR))
clear = np.maximum(warm(32, 92), big - 6)
clear = np.asarray(Image.fromarray(blur(clear, 1), 'F').resize((W, H), Image.BILINEAR))
dT = np.clip(clear - np.where(np.isnan(bt), clear, bt), 0, None)
# below ~250 K (ice sheets, winter land) the surface is as cold as low cloud: no infrared contrast, so no cloud there
cover = np.clip((dT - 3) / 10, 0, 1) * np.clip((clear - 245) / 15, 0, 1)
tau = cover * np.minimum(4 + 1.2 * dT, 80)
# top height, smoothed over ~30 km and carried into clear gaps from the nearest cloud (normalised convolution; 1.5 km where
# no cloud is near): the game draws the layer at this height, so gaps must not dip to the ground between clouds
w = cover.astype(np.float32); top = np.clip(dT / 6.5, 0.8, 16).astype(np.float32)
num, den = blur(top * w, 3) + 0.01 * blur(top * w, 24), blur(w, 3) + 0.01 * blur(w, 24)
top = np.where(den > 1e-4, num / np.maximum(den, 1e-4), 1.5)
rgb = np.stack([np.sqrt(tau / 80) * 255, top / 16 * 255, cover * 255], -1)
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').resize((W // 2, H // 2), Image.LANCZOS).save(out + '/clouds.jpg', quality=85, optimize=True, subsampling=0)
print('mean tau %.2f, cloudy %.3f' % (tau.mean(), (tau > 1).mean()))
