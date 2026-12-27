"""Build a tree placement mask. Uses same WorldCover crop as tools/atlas.py."""
import json, math
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling

dst = np.zeros((2048,2048),dtype='uint8')
bounds = rasterio.transform.from_bounds(
    126.97-5120/88700,37.26-10240/111000,
    126.97+15360/88700,37.26+10240/111000,2048,2048)
with rasterio.open('/tmp/land.tif') as src:
    reproject(rasterio.band(src,1),dst,dst_transform=bounds,
              dst_crs='EPSG:4326',resampling=Resampling.nearest)
mask = Image.fromarray((dst==10).astype('uint8'))
data = json.loads(Path('public/suwon.json').read_text())
d = ImageDraw.Draw(mask)
def points(p):
    return [((x+5120)/10,(z+10240)/10) for x,z in zip(p[::2],p[1::2])]
for p in data:
    if p[0]=='f': d.polygon(points(p[1:]),1)
for p in data:
    k = p[0]
    if k=='w' or type(k)==int and k>0: d.polygon(points(p[1:]),0)
    elif k=='s' or type(k)==int and k<0:
        d.line(points(p[1:]),0,1 if k=='s' else math.ceil((-k+3)/10))
for lake in json.loads(Path('lakes.json').read_text()):
    d.polygon([((x+5120)/10,(z+10240)/10) for x,z in lake['rings'][0]],0)
print('Canopy cells',np.count_nonzero(mask))
np.packbits(np.array(mask),bitorder='little').tofile('public/forest.bin')
