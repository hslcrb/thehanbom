"""Project Sentinel-2 surface colour and ESA land cover to our local grid.
See DEVLOG.md for source URLs. Run at the repository root after map.py.
"""
import json
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("public")
SIZE = 2048
TRANSFORM = rasterio.transform.from_bounds(
    126.97 - 5120/88700, 37.26 - 10240/111000,
    126.97 + 15360/88700, 37.26 + 10240/111000, SIZE, SIZE)

def read_tile(file, sampler):
    with rasterio.open(file) as src:
        result = np.zeros((src.count,SIZE,SIZE),dtype="uint8")
        for i in src.indexes:
            reproject(rasterio.band(src,i), result[i-1],
                      dst_transform=TRANSFORM, dst_crs='EPSG:4326',
                      resampling=sampler)
        return result.transpose(1,2,0)

def satellite():
    img = read_tile('/tmp/suwon.tif', Resampling.cubic).astype('f')
    land = read_tile('/tmp/land.tif', Resampling.nearest)[:,:,0]
    # Preserve texture within each land class, soften very dark cast shadows.
    img = img * .88 + [25,23,20]
    for label, tint, amount in [
        (10,[78,110,65],.38), (30,[113,140,74],.34),
        (40,[143,148,87],.28), (50,[164,154,142],.34),
        (80,[53,99,99],.52)]:
        mask = land == label
        img[mask] = (1-amount)*img[mask]+amount*np.array(tint)
    out = Image.fromarray(np.clip(img,0,255).astype('uint8'))
    return out.filter(ImageFilter.UnsharpMask(2,60,3)).resize((8192,8192))

def xy(p):
    return [(round((x+5120)*.4),round((z+10240)*.4))
            for x,z in zip(p[::2],p[1::2])]

data = json.loads((ROOT/'suwon.json').read_text())
im = satellite()
d = ImageDraw.Draw(im,'RGBA')
for k,*p in data:
    if isinstance(k,int): continue
    if k=='s': d.line(xy(p),'#568582',3)
    else: d.polygon(xy(p),dict(g='#8f995e4a',f='#435e393d',w='#427775c9')[k])
for k,*p in data:
    if not isinstance(k,int): continue
    line=xy(p)
    if k>0: d.polygon(line,'#746e62a0')
    else:
        d.line(line,'#b4ac98a0',int(-k*.4)+2)
        d.line(line,'#565658',max(1,int(-k*.4)))
        if k<=-14: d.line(line,'#bb995d',1)
im.resize((1600,1600)).save(ROOT/'map.webp',quality=90)
for i in range(2):
    for j in range(2):
        im.crop((4096*i,4096*j,4096*(i+1),4096*(j+1))).save(
            ROOT/f'map{i}{j}.webp',quality=91)
