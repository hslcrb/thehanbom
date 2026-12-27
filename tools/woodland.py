"""Build a tree placement mask. Uses same WorldCover crop as tools/atlas.py."""
import json, math, random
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

# Leaves on small twigs, used as clusters on the crown, with transparent gaps.
random.seed(51)
im=Image.new('RGBA',(512,512))
d=ImageDraw.Draw(im)
def twig(x,y,a,size,n):
    u=x+math.cos(a)*size
    v=y+math.sin(a)*size
    if n:
        d.line((x,y,u,v),fill=(85,78,47),width=n*2)
        for j in [-1,0,1]:
            twig(u,v,a+j*.85+random.uniform(-.4,.4),size*.66,n-1)
    else:
        for _ in range(17):
            px=u+random.gauss(0,17); py=v+random.gauss(0,17)
            t=random.random()*math.pi
            dx=math.cos(t)*13;dy=math.sin(t)*13
            f=random.uniform(.52,1.26)*(1.27-py/830)
            d.polygon([(px-dx,py-dy),(px-dy*.55,py+dx*.55),(px+dx,py+dy),(px+dy*.55,py-dx*.55)],tuple(int(c*f) for c in [109,153,52]))
for i in range(7):twig(256,256,i*math.tau/7,73,4)
im.resize((256,256)).save('public/leaf-cluster.webp',quality=92)
