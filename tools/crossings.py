"""Generate crossings.json with pyosmium and shapely 2.x after tools/map.py."""
import json
import math
from collections import defaultdict
from pathlib import Path

import osmium
from shapely import LineString, Polygon, Point, STRtree, contains_xy, prepare

boundary = Polygon([(x*12.8-5120, z*12.8-10240) for x,z in json.loads(Path('outline.json').read_text())])
prepare(boundary)
kinds = ['crossing','traffic_signals','street_lamp','bus_stop']
nodes = defaultdict(list)
for n in osmium.FileProcessor('/tmp/kr.pbf',osmium.osm.NODE).with_filter(
        osmium.filter.TagFilter(*[('highway',k) for k in kinds])):
    x,z = round((n.lon-126.97)*88700), round((37.26-n.lat)*111000)
    if contains_xy(boundary,x,z):
        nodes[n.tags['highway']].append((x,z,dict(n.tags)))

lanes = json.loads(Path('public/lanes.json').read_text())
directions = defaultdict(list)
roads, widths, obstacles = [], [], []
for row in json.loads(Path('public/suwon.json').read_text()):
    k = row[0]
    points = list(zip(row[1::2],row[2::2]))
    if k=='w' or isinstance(k,int) and k>0:
        if len(points)>3:
            obstacles.append(Polygon(points))
    if not isinstance(k,int) or k>-4: continue
    key = ','.join(map(str,(*points[0],*points[-1])))
    one = lanes.get(key,[0])[0]
    points = [p for i,p in enumerate(points) if not i or p!=points[i-1]]
    if len(points)<2: continue
    road = LineString(points)
    roads.append(road)
    widths.append(-k)
    if k==-22: continue
    # Match the integer vertices rendered by streets.js. Smooth very short
    # segments with a tangent spanning up to 4 m either side of the node.
    for i,(x,z) in enumerate(points):
        a,b = i,i
        while a and math.dist(points[a],(x,z))<4: a-=1
        while b+1<len(points) and math.dist(points[b],(x,z))<4: b+=1
        dx,dz = points[b][0]-points[a][0],points[b][1]-points[a][1]
        if dx or dz:
            directions[x,z].append((-k,a!=i and b!=i,math.atan2(dx,dz),one))

roadtree, buildings = STRtree(roads), STRtree(obstacles)
out = dict(paint=[],signals=[],stops=[],lights=[])
occupied = defaultdict(list)

def add(kind,x,z,angle,*extra):
    """Do not place poles inside buildings, motor lanes or another pole."""
    x,z = round(x,1),round(z,1)
    p = Point(x,z)
    if buildings.query(p,predicate='dwithin',distance=.4).size: return False
    for i in roadtree.query(p,predicate='dwithin',distance=11.15):
        if p.distance(roads[i]) < widths[i]*.5+.15: return False
    cx,cz = x//2,z//2
    for i in (-1,0,1):
        for j in (-1,0,1):
            if any(math.dist((x,z),v)<1.6 for v in occupied.get((cx+i,cz+j),())): return False
    occupied[cx,cz].append((x,z))
    out[kind].append([x,z,round(angle*1000),*extra])
    return True

for kind in ['bus_stop','street_lamp']:
    for x,z,t in nodes[kind]:
        stop = kind=='bus_stop'
        if stop and (t.get('public_transport')!='platform' or not t.get('name')): continue
        p = Point(x,z)
        i = roadtree.nearest(p)
        road = roads[i]
        q = road.interpolate(road.project(p))
        d = p.distance(q)
        radius = widths[i]/2
        if not max(1.5,radius-3)<=d<=radius+(6 if stop else 4): continue
        # Project only when the fixed-width generated road covers the OSM node.
        ax,az = (q.x-x)/d,(q.y-z)/d
        shift = max(0,radius+.7-d)
        if stop:
            add('stops',x-ax*shift,z-az*shift,math.atan2(-az,ax),t['name'],t.get('ref',''))
        else:
            add('lights',x-ax*shift,z-az*shift,math.atan2(-az,ax))

painted = set()
for kind in ['traffic_signals','crossing']:
    for x,z,t in nodes[kind]:
        paths = directions.get((x,z))
        if not paths: continue
        w,through,a,one = max(paths,key=lambda v:(v[0],v[1]))
        crossing = t.get('crossing')
        markings = t.get('crossing:markings')
        marked = crossing not in ('unmarked','no') and markings not in ('no','surface') and (
            crossing in ('marked','traffic_signals','uncontrolled') or markings in ('yes','zebra','zebra:double'))
        if marked and (x,z) not in painted:
            out['paint'].append([x,z,round(a*1000),w])
            painted.add((x,z))
        signal = kind=='traffic_signals' or crossing=='traffic_signals' or t.get('crossing:signals')=='yes'
        if not signal or w<6 or t.get('traffic_signals') in ('blinker','continuous_green'): continue
        direction = t.get('traffic_signals:direction',t.get('direction'))
        for reverse in (False,True):
            if reverse and (one or direction=='forward') or not reverse and direction=='backward': continue
            # Korea drives on the right. Facing along a, local +X reaches
            # from the right curb towards the road centre, +Z follows traffic.
            b = a-math.pi if reverse else a
            dx,dz = math.sin(b),math.cos(b)
            r = .5*w+.65
            # A crossing node and an explicit traffic light node can describe
            # one approach. Prefer the latter, even when shifted along the curb.
            curb = x-r*dz,z+r*dx
            clearance = 24 if kind=='crossing' else 7
            if any(math.dist(curb,(u,v))<clearance and math.cos(b-angle*.001)>.90
                   for u,v,angle,_ in out['signals']): continue
            for offset in ([2.8,3.8,-2.8] if marked else [0,3,6,9,12]):
                if add('signals',x-r*dz+offset*dx,z+r*dx+offset*dz,b,w): break

# Parallel one-way roads have independent OSM nodes but their rendered
# road ribbons can overlap. Trim both banks back at the medial line.
trimmed = []
for x,z,a,w in out['paint']:
    extents = [w*.5,w*.5]
    for u,v,b,h in out['paint']:
        if (x,z)==(u,v) or math.dist((x,z),(u,v))>(w+h)*.5+3: continue
        lateral = (u-x)*math.cos(a*.001)-(v-z)*math.sin(a*.001)
        longitudinal = (u-x)*math.sin(a*.001)+(v-z)*math.cos(a*.001)
        if abs(longitudinal)>4.4 or abs(math.cos((b-a)*.001))<.84: continue
        side = 0 if lateral>0 else 1
        extents[side] = min(extents[side],round(abs(lateral)*.5,1))
    if sum(extents)<3: continue
    trimmed.append([x,z,a,w]+(extents if min(extents)<w*.5 else []))
out['paint'] = trimmed
print({k:len(v) for k,v in nodes.items()})
print({k:len(v) for k,v in out.items()})
print([r for r in out['stops'] if '한봄' in r[3]])
Path('crossings.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
