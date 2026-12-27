"""Convert Suwon OSM relation 2409182 to map pixel coordinates."""
import json
import pickle
import osmium
from shapely.geometry import MultiLineString, box
from shapely.ops import polygonize, unary_union

for relation in osmium.FileProcessor('/tmp/kr.pbf', osmium.osm.RELATION):
    if relation.id == 2409182:
        refs = {m.ref for m in relation.members if m.type == 'w'}
        break

ways = {i:p for i,t,p in pickle.load(open('/tmp/w','rb')) if i in refs}
assert refs == ways.keys()
boundary = unary_union(list(polygonize(MultiLineString(list(ways.values())))))
assert boundary.is_valid and not boundary.is_empty
assert box(126.97-5120/88700,37.20,127.13,37.26+10240/111000).covers(boundary)
points = [[round(((lon-126.97)*88700+5120)/12.8),round(((37.26-lat)*111000+10240)/12.8)]
          for lon,lat in boundary.simplify(.00017).exterior.coords]
with open('outline.json','w') as out:
    json.dump(points,out,separators=(',',':'))
