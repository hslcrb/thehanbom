"""Select closed, above-ground sites from the same OSM extract as map.py."""
from collections import Counter
import json
import pickle
from pathlib import Path


def category(t):
    land, amenity = t.get('landuse'), t.get('amenity')
    leisure, surface = t.get('leisure'), t.get('surface')
    if ('building' in t or 'building:part' in t or 'indoor' in t or
            t.get('location') in ('underground', 'roof') or t.get('layer', '').startswith('-')):
        return
    if amenity == 'parking' and t.get('parking', 'surface') in ('surface', 'street_side'):
        if surface not in ('grass', 'dirt', 'sand', 'unpaved', 'gravel'):
            return 'parking'
    if leisure in ('pitch', 'playground', 'track'):
        if surface in ('grass', 'artificial_turf', 'turf'):
            return 'grass'
        if surface in ('concrete', 'asphalt', 'paved'):
            return 'court'
        if surface in ('dirt', 'sand', 'clay', 'ground', 'fine_gravel'):
            return 'earth'
        if surface in ('tartan', 'rubber', 'synthetic'):
            return 'rubber'
    if land in ('grass', 'village_green', 'meadow') or t.get('natural') == 'grassland':
        return 'grass'
    if land in ('farmland', 'allotments', 'orchard'):
        return 'field'
    if land == 'construction' or t.get('natural') == 'sand':
        return 'earth'
    if land == 'flowerbed' or leisure == 'garden':
        return 'garden'
    if leisure == 'park':
        return 'park'
    if land in ('railway', 'industrial'):
        return 'workyard'


rows = []
for wid, tags, pts in pickle.load(open('/tmp/w', 'rb')):
    if len(pts) < 4 or pts[0] != pts[-1]:
        continue
    kind = category(tags)
    if kind is None:
        continue
    ring = []
    for lon, lat in pts[:-1]:
        p = round((lon-126.97)*88700), round((37.26-lat)*111000)
        if not ring or ring[-1] != p:
            ring.append(p)
    if len(ring) < 3 or not all(-5120 < x < 15360 and abs(z) < 10240 for x, z in ring):
        continue
    # Broad parks first, then embedded gardens, courts, planted strips and lots.
    area = abs(sum(x*v-z*u for (x, z), (u, v) in zip(ring, ring[1:]+ring[:1]))) / 2
    if area >= 8:
        rows.append((-area, [kind, wid, *(n for xy in ring for n in xy)]))
data = [row for _, row in sorted(rows)]
print(len(data), Counter(r[0] for r in data))
Path('public/parcels.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
