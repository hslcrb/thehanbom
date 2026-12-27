"""Extract five Hwaseong traces and the on-wall structures after tools/scan.py.
© OpenStreetMap contributors, ODbL 1.0. Coordinates match tools/map.py.
"""
import json
import pickle
from math import atan2, dist

# Trim to the points shared with the hand-built Blender portions.
cuts={477619509:(13,71),477619512:(0,None),477630800:(1,43),
      477630804:(0,-1),477729484:(0,None)}
towers=[477729489,1024546134,1024546138,1024560868,1024567173,1024567179,
        1026075980,1026075990,1026075993,1026075996,1026075999,1026076007,
        1026076010,1137849746,1184806094]
nodes={}
names={}
for key,tags,points in pickle.load(open('/tmp/w','rb')):
    if key in cuts or key in towers:
        nodes[key]=[[round((x-126.97)*88700,2),round((37.26-y)*111000,2)] for x,y in points]
        names[key]=tags['name']
paths=[]
for key,limits in cuts.items():
    p=nodes[key][slice(*limits)]
    paths.append(p)
    print(key,len(p),round(sum(map(dist,p,p[1:])),2),p[0],p[-1])
posts=[]
for k in towers:
    p=nodes[k][:-1]
    # The intermediate points on surveyed sides do not form extra corners.
    if k==1026075993:p=[p[i] for i in (0,2,4,5)]
    if k==1026075999:p=[nodes[k][i] for i in (0,1,3,4)]
    if k==1184806094:p.pop(1)
    x,z=[round(sum(axis)/4,2) for axis in zip(*p)]
    a,b,c=p[:3]
    posts.append([names[k],x,z,round(atan2(b[1]-a[1],b[0]-a[0]),5),round(dist(a,b),2),round(dist(b,c),2)])
with open('ramparts.json','w') as out:
    json.dump(dict(paths=paths,posts=posts),out,ensure_ascii=False,separators=(',',':'))
    out.write('\n')
