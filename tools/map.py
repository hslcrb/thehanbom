import math,pickle,json,re
from PIL import Image
import numpy as np
from collections import Counter
def pt(x,y):return round((x-126.97)*88700),round((37.26-y)*111000)
dem=Image.new('RGB',(768,512))
for i in range(3):
 for j in range(2):
  dem.paste(Image.open(f'/tmp/{1745+i}-{794+j}.png'),(256*i,256*j))
r,g,b=np.asarray(dem).astype(float).transpose(2,0,1)
h=Image.fromarray((r*256+g+b/256-32768).astype('f'))
def pixel(x,y):
 return ((x/88700+126.97+180)/360*2048-1745)*256,((1-math.asinh(math.tan(math.radians(37.26-y/111000)))/math.pi)*1024-794)*256
# 20.48 km square, 40m lattice
grid=np.asarray(h.resize((513,513),Image.Resampling.BILINEAR,box=(*pixel(-5140,-10260),*pixel(15380,10260))))
grid.clip(0,700).round().astype('<i2').tofile('public/heights.bin')
def storeys(t):
 # Multiple wings sometimes have distinct heights in a single footprint.
 # Only one unambiguous, positive integer can set the window count.
 s=t.get('building:levels','').strip().removesuffix('층').strip()
 if re.fullmatch(r'[0-9]+',s) and 0<int(s)<128:return int(s)
 return 0

def building(i,t):
 # A malformed level tag must never discard an independent metric height.
 h=t.get('height','').strip().removesuffix('m').strip()
 count=storeys(t)
 if re.fullmatch(r'[0-9]+(?:[.][0-9]+)?',h) and float(h)>0:
  return min(220,max(3,round(float(h)))),128|count
 levels=t.get('building:levels','').strip()
 n=float(levels) if re.fullmatch(r'[0-9]+(?:[.][0-9]+)?',levels) else count
 if not n and levels!="0":n=16 if t['building']=='apartments' else 2+i%3
 return min(220,max(3,round(n*3.15))),count

data=[]
attributes=bytearray()
for i,t,p in pickle.load(open('/tmp/w','rb')):
 if len(p)<2:continue
 pts=[pt(*v) for v in p]
 if not all(-5120<x<15360 and abs(z)<10240 for x,z in pts):continue
 kind=None
 meta=0
 if 'building' in t:
  if i in (763497387,763497388):continue
  kind,meta=building(i,t)
 elif 'highway' in t:
  k=t['highway'].split('_')[0]
  kind=-dict(motorway=22,trunk=21,primary=18,secondary=14,tertiary=11,residential=6,service=4).get(k,2)
 elif t.get('natural')=='water' or t.get('waterway')=='riverbank':kind='w'
 elif t.get('natural') in ('wood','scrub') or t.get('landuse')=='forest':kind='f'
 elif t.get('leisure') in ('park','pitch','garden') or t.get('landuse') in ('grass','farmland','meadow'):kind='g'
 elif 'waterway' in t:kind='s'
 if kind and (isinstance(kind,int) and kind<0 or kind=='s' or len(pts)>3 and pts[0]==pts[-1]):
  attributes.append(meta)
  data.append([kind,*[v for pair in pts for v in pair]])
with open('public/storeys.bin','wb') as out:out.write(attributes)
print(Counter('building' if type(k)==int and k>0 else k for k,*_ in data))
json.dump(data,open('public/suwon.json','w'),separators=(',',':'))
