"""Build ground material masks and road properties after scan.py and map.py."""
import json, pickle
from pathlib import Path
import rasterio
from rasterio.warp import reproject,Resampling
import numpy as np
from PIL import Image,ImageDraw

size=2048
root=Path('public')
labels=np.zeros((size,size),dtype='uint8')
with rasterio.open('/tmp/land.tif') as src:
    reproject(rasterio.band(src,1),labels,
              dst_transform=rasterio.transform.from_bounds(
                  126.97-5120/88700,37.26-10240/111000,
                  126.97+15360/88700,37.26+10240/111000,size,size),
              dst_crs='EPSG:4326',resampling=Resampling.nearest)
# Red is short grass, green is leaf litter, blue keeps the original water.
colors=np.zeros((256,3),dtype='uint8')
colors[10]=[80,175,0]
colors[20]=[160,95,0]
colors[30]=[255,0,0]
colors[40]=[176,79,0]
colors[60]=[20,205,0]
colors[80]=[0,0,255]
colors[90]=[150,80,25]
im=Image.fromarray(colors[labels]).resize((4096,4096),Image.Resampling.NEAREST)
d=ImageDraw.Draw(im)
ways=json.loads((root/'suwon.json').read_text())
for path in ways:
    k=path[0]
    if k not in ('g','f','w','s'):continue
    pts=[(round((x+5120)/5),round((z+10240)/5)) for x,z in zip(path[1::2],path[2::2])]
    if k=='s':d.line(pts,(0,0,255),2)
    else:d.polygon(pts,{'g':(255,0,0),'f':(100,155,0),'w':(0,0,255)}[k])
im.resize((size,size),Image.Resampling.BOX).save(root/'surface.png',optimize=True)
lanes={}
for _,t,p in pickle.load(open('/tmp/w','rb')):
    if 'highway' not in t or len(p)<2:continue
    one=t.get('oneway') in ('yes','1','-1') or t.get('junction')=='roundabout'
    try:count=int(t.get('lanes',0))
    except ValueError:count=0
    if not count and not one:continue
    def xy(point):
        x,y=point
        return round((x-126.97)*88700),round((37.26-y)*111000)
    key=','.join(map(str,(*xy(p[0]),*xy(p[-1]))))
    lanes[key]=[int(one),count]
(root/'lanes.json').write_text(json.dumps(lanes,separators=(',',':')))
