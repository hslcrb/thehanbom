"""Generate an OSM usage index and eight tileable material bands for city.js."""
import pickle,json
from pathlib import Path
import random
import numpy as np
from PIL import Image,ImageDraw

root=Path("public")
# A byte per record, in the order used by tools/map.py, keyed by metric geometry.
lookup={}
for _,tags,pts in pickle.load(open('/tmp/w','rb')):
    if 'building' not in tags:continue
    coordinates=tuple(v for x,z in pts for v in (round((x-126.97)*88700),round((37.26-z)*111000)))
    lookup[coordinates]=tags['building']
kinds={0:'apartments dormitory',1:'residential house detached',2:'commercial retail supermarket train_station',3:'office hotel hospital',4:'school university kindergarten college government public',5:'warehouse greenhouse hangar roof industrial storage_tank parking'}
types={k:i for i,names in kinds.items() for k in names.split()}
def classify(h,x,z,*more):
    if type(h)!=int or h<=0:return 255
    tag=lookup[x,z,*more]
    if tag in types:return types[tag]
    if h>=27:return 0
    if abs(x-4148)<250 and abs(z+1954)<300:return 2
    return (1,1,4,6,6)[(x*13+z*7)%5]
data=json.loads((root/'suwon.json').read_text())
(root/'usage.bin').write_bytes(bytes(classify(*p) for p in data))
rng=random.Random(502)
im=Image.new('RGB',(1024,4096))
d=ImageDraw.Draw(im)
def box(x,y,w,h,c):
    d.rectangle((x,y+off,x+w-1,y+off+h-1),fill=c)
def window(x,y,w,h,n,modern):
    box(x-6,y-6,w+12,h+14,'#ebebe1' if not modern else '#353f48')
    box(x-3,y-4,w+6,h+9,'#39424b')
    box(x-7,y+h+6,w+14,4,'#655e55')
    box(x-7,y+h+5,w+14,2,'#f4f2e9')
    for i in range(n):
        l=x+i*w//n;size=(i+1)*w//n-i*w//n
        shade=rng.choice(['#455966','#293f50','#708185','#5d717c','#798989'])
        box(l,y,size-2,h,shade)
        if rng.random()<.5:
            box(l,y,size-2,rng.randrange(h//6,h-2),'#9ea9a8' if not modern else '#637c89')
        box(l,y,size-2,6,'#293647')
        box(l+1,y+6,2,h-6,'#8c9ba1')
        box(l+size-2,y,2,h,'#74818b' if modern else '#e6e7df')
    box(x,y+h//3,w,3,'#9caaae' if modern else '#dde1e0')
for k,c in enumerate(['#edeae2','#b4795e','#d4c7ac','#485a6c','#cfcac3','#bec3bb','#e0d7c9','#bcbcb4']):
    off=k*512
    box(0,0,1024,512,c)
    if k==1:
        for j in range(0,512,8):
            box(0,j,1024,1,'#ded0b6')
            for x in range((j//8%2)*16,1024,32):
                box(x,j,1,8,'#dbbeae')
    if k==7:
        for x in range(0,1024,128):box(x,0,2,512,'#949693')
        for y in range(0,512,128):box(0,y,1024,2,'#a4a6a1')
        continue
    for y in (0,256):
        box(0,y,1024,4,'#b3aea4')
        box(0,y+5,1024,2,'#f9f8f6')
        for j in range(4):
            x=j*256
            if k==0:
                if j==2:
                    box(x,y,88,256,'#788092')
                    window(x+108,y+40,105,146,2,False)
                else:
                    window(x+15,y+21,226,196,5,False)
                    for i in range(x+8,x+251,11):box(i,y+156,2,72,'#666d70')
                    box(x+6,y+156,244,5,'#adb5b4')
            if k in (1,6):
                window(x+45,y+41,162,127,3,False)
                if j%2:
                    box(x+130,y+186,70,42,'#d0d2cc')
                    for j2 in range(8):box(x+137,y+191+4*j2,46,2,'#7c8183')
            if k==2:
                box(x,y+27,256,68,rng.choice(['#a43533','#bfd6d6','#33747b','#f9e4c9','#426080','#595452']))
                box(x,y+86,256,8,'#2a333b')
                window(x+10,y+104,236,130,4,True)
            if k==3:window(x+6,y+10,244,222,5,True)
            if k==4:window(x+17,y+42,222,133,5,False)
            if k==5:
                for i in range(x,x+256,12):box(i,y,2,256,'#97a2a1')
                window(x+14,y+23,228,52,5,True)
noise=np.random.default_rng(7).normal(0,4,(4096,1024,1))
Image.fromarray(np.clip(np.asarray(im)+noise,0,255).astype('uint8')).save(root/'facades.webp',quality=87)
