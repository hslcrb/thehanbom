"""Rebuild the reservoir outlines and boardwalks from tools/scan.py output."""
import json
import pickle
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon, LineString, Point
from shapely.geometry.polygon import orient

# Use only your own freshly generated OSM cache, as in tools/map.py.
ways = {i: (tags, [(round((lon-126.97)*88700), round((37.26-lat)*111000)) for lon,lat in points])
        for i,tags,points in pickle.load(open('/tmp/w','rb'))}
dem = np.fromfile('public/heights.bin', dtype='<i2').reshape(513,513)
lakes = []
for way_id in (37220730,480950645,37221125,41942372,37220616,1135570816):
    tags, outer = ways[way_id]
    # Sindae is a multipolygon with six island rings (relation 10744610).
    holes = []
    if way_id == 37221125:
        holes = [ways[n][1] for n in [772482034,772482035,772482033,772482031,772482032,775755077]]
    lake = orient(Polygon(outer,holes).buffer(0))
    lake_name = tags.get('name','신대저수지')
    paths = []
    for t, points in ways.values():
        if t.get('highway') != 'footway' or t.get('bridge') != 'yes' or len(points)<2:
            continue
        line = LineString(points)
        if lake.intersection(line).length > 5:
            paths.append(list(line.simplify(.4).coords))
    # Draw each complete intersecting grid triangle below the water. Feather to
    # the original DEM beyond one grid diagonal to avoid a sharp slope step.
    grid = []
    x0,z0,x1,z1 = lake.bounds
    for j in range(int((z0+10240)//40)-3,int((z1+10240)//40)+5):
        for i in range(int((x0+5120)//40)-3,int((x1+5120)//40)+5):
            pt = Point(i*40-5120,j*40-10240)
            grid.append((j*513+i,lake.distance(pt),dem[j,i]))
    level = int(np.median([v for _,d,v in grid if d==0]))
    flat = [item for k,d,v in grid if d<122
            for item in [k,round(level+max(0,(d-57)/65)*(float(v)-level))]]
    def ring(p):
        return [[int(x),int(y)] for x,y in p.coords[:-1]]
    print(lake_name,level,round(lake.area),len(paths))
    lakes.append(dict(name=lake_name,level=level,rings=[ring(lake.exterior),*[ring(i) for i in lake.interiors]],
                      grid=flat,paths=paths,bounds=list(lake.bounds)))
Path('lakes.json').write_text(json.dumps(lakes,ensure_ascii=False,separators=(',',':')))
