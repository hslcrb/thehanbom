"""Index drivable centre lines already present in public/suwon.json.

Input /tmp/w must be the local output of scan.py for this exact map export.
Metadata is ODbL 1.0 © OpenStreetMap contributors. Rebuild after map.py.
"""
import json
import pickle
from pathlib import Path

root = Path("public")
paths = json.loads((root / "suwon.json").read_text())
lookup = {tuple(path[1:]): i for i, path in enumerate(paths)
          if isinstance(path[0], int) and path[0] <= -6}
roads = []
allowed = {"residential", "tertiary", "secondary", "primary", "trunk", "motorway"}
for way, tags, points in pickle.load(open('/tmp/w', 'rb')):
    if tags.get('highway', '').split('_')[0] not in allowed:
        continue
    if any(tags.get(key) in ('no', 'private') for key in ('access', 'motor_vehicle', 'vehicle')):
        continue
    if tags.get('area') == 'yes' or tags.get('tunnel') == 'yes':
        continue
    key = tuple(v for lon, lat in points for v in
                (round((lon-126.97)*88700), round((37.26-lat)*111000)))
    if key not in lookup:
        continue
    one = tags.get('oneway', '')
    direction = -1 if one == '-1' else int(one in ('1', 'yes', 'true') or
                 tags.get('junction') == 'roundabout' or
                 (tags['highway'] == 'motorway' and one != 'no'))
    roads.append([lookup[key], direction, tags.get('name', ''), way])
assert len(roads) > .9 * len(lookup)
(root / 'driveways.json').write_text(json.dumps(roads, ensure_ascii=False, separators=(',', ':')))
print(len(roads), 'roads,', sum(bool(n) for _,_,n,_ in roads), 'named')
