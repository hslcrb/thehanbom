"""Build ground-level Gyeongbu approaches. Run tools/scan.py on /tmp/kr.pbf first.

Usage: python tools/tracks.py (Shapely 2). Input is the trusted local scan only.
OSM geometries © OpenStreetMap contributors, ODbL 1.0.
"""
import json
from math import cos, sin
from pathlib import Path
import pickle
from shapely.geometry import LineString, box
from shapely.ops import unary_union

S, C = sin(.456), cos(.456)


def local(coord):
    x = (coord[0] - 126.97) * 88700 - 2665
    z = (37.26 - coord[1]) * 111000 + 623
    return S*x+C*z, C*x-S*z


def world(u, v):
    return round(2665+S*u+C*v, 2), round(-623+C*u-S*v, 2)


def eligible(tags):
    if tags.get('railway') != 'rail' or tags.get('gauge') != '1435':
        return False
    if tags.get('layer', '0') != '0' or tags.get('location', 'surface') != 'surface':
        return False
    if any(tags.get(key, 'no') != 'no' for key in ('bridge', 'tunnel', 'covered')):
        return False
    return tags.get('name', '경부선') == '경부선' and tags.get('service') not in ('yard', 'spur')


def build(ways):
    # In the station coordinate system the GLB base runs from -216 to +238.
    # Never extrapolate a junction between its simplified rails and the survey.
    limits = box(-3350, -130, 4270, 130)
    approaches = limits.difference(box(-220.04, -150, 240.04, 150))
    near = box(-1300, -85, 1300, 85)
    roads, rails = [], []
    widths = {'motorway': 22, 'trunk': 21, 'primary': 18, 'secondary': 14,
              'tertiary': 11, 'residential': 6, 'service': 4}
    for way, tags, xy in ways:
        if len(xy) < 2:
            continue
        if eligible(tags):
            line = LineString([local(q) for q in xy]).intersection(approaches)
            if 'name' not in tags:
                line = line.intersection(near)
            if not line.is_empty:
                rails.append((way, line))
        elif 'highway' in tags:
            kind = tags['highway'].split('_')[0]
            # Road masks sit directly on the DEM, even at grade separations.
            # Keep a gap instead of painting a false level crossing over them.
            if kind not in widths and not any(k in tags for k in ('bridge','tunnel')):
                continue
            p = [local(q) for q in xy]
            if min(y for x,y in p) > 155 or max(y for x,y in p) < -155:
                continue
            line = LineString(p)
            if line.distance(limits) <= 15:
                roads.append(line.buffer(widths.get(kind, 2)/2+.8))
    occupied = unary_union(roads)
    result = []
    total = 0
    for way, line in rails:
        cut = line.difference(occupied)
        for part in getattr(cut, 'geoms', (cut,)):
            if part.length < 6 or part.geom_type != 'LineString':
                continue
            result.append([way, *(a for q in part.coords for a in world(*q))])
            total += part.length
    print(len({p[0] for p in result}), 'ways;', len(result), 'runs;', round(total), 'metres')
    return result


if __name__ == '__main__':
    with open('/tmp/w','rb') as src:
        tracks = build(pickle.load(src))
    out = Path(__file__).resolve().parent.parent / 'tracks.json'
    out.write_text(json.dumps(tracks, separators=(',', ':'))+'\n')
