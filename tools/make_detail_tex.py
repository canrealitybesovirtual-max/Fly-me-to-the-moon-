"""Build the detail textures (assets/detail_*.jpg, 128 px PS1-era texture size, tileable) that break up the flat part and complex colours.
Source: ambientCG (CC0 1.0, credit ambientCG.com), the 1K colour maps of
  PaintedMetal012 (white paint, worn chips)      -> detail_paint.jpg   painted steel: gantry, VAB, consoles, rocket paint
  Fabric036 (clean woven cloth)                  -> detail_cloth.jpg   beta-cloth cabin lining and MLI blankets
  Fabric004 (carbon twill)                       -> detail_carbon.jpg  carbon composite interstages, legs, struts
  Metal009 (brushed metal)                       -> detail_metal.jpg   steel, aluminium, titanium, niobium, shingles
  Metal011 (mottled, oxidised metal)             -> detail_heat.jpg    heat-darkened engine bells
  Cork002 (fine grain)                           -> detail_foam.jpg    spray-on foam insulation (hydrolox tanks)
  Cork004 (coarse grain)                         -> detail_pica.jpg    PICA ablator (heat shields, capsule bases)
  Asphalt031 (worn dense-graded asphalt)         -> detail_asphalt.jpg service roads and parking
Each is scaled so its mean luminance is 0.5: the game multiplies the part's own measured albedo by 2 x texel (mean 1),
so the materials keep their colours and only gain the texture's variation (chips, weave). The game also takes the
luminance as a height for derivative bump mapping (relief that catches the light and the shadows).
Usage: for m in PaintedMetal012 Fabric036 Fabric004 Metal009 Metal011 Cork002 Cork004 Asphalt031; do curl -sL -o $m.zip "https://ambientcg.com/get?file=${m}_1K-JPG.zip"; done
       python3 tools/make_detail_tex.py <folder with the zips> assets/
"""
import sys, io, zipfile, numpy as np
from PIL import Image

SRC = {'paint': 'PaintedMetal012', 'cloth': 'Fabric036', 'carbon': 'Fabric004', 'metal': 'Metal009', 'heat': 'Metal011', 'foam': 'Cork002', 'pica': 'Cork004', 'asphalt': 'Asphalt031'}
for name, acg in SRC.items():
    z = zipfile.ZipFile(f'{sys.argv[1]}/{acg}.zip')
    im = Image.open(io.BytesIO(z.read(f'{acg}_1K-JPG_Color.jpg'))).convert('RGB').resize((128, 128), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255
    a = a ** 2.2   # to linear: the shader multiplies linear albedo
    a *= 0.5 / (a @ np.float32([0.2126, 0.7152, 0.0722])).mean()
    Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)).save(f'{sys.argv[2]}/detail_{name}.jpg', quality=88)
    print(name, acg)
