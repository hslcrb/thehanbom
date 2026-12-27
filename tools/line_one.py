"""Extract the four through tracks between Suwon and Hwaseo.
Input is the local OSM scan made by tools/scan.py. © OpenStreetMap
contributors, ODbL 1.0. Same metric frame as station.js and tracks.py.
"""
import json
import pickle
from pathlib import Path
from tracks import local

chains = [
    [495578268, 810448565, 589957693, 770798671],
    [477092659, 770798672],
    [770793171, 473928806],
    [479463959],
]

def collect(ways):
    take = {way for chain in chains for way in chain}
    paths = {way: [local(p) for p in points] for way,tags,points in ways
             if way in take and tags.get('railway')=='rail' and tags.get('gauge')=='1435'}
    result = []
    for chain in chains:
        points = []
        for way in chain:
            section = [(-u,v) for u,v in paths[way]]
            if section[0][0] > section[-1][0]:
                section.reverse()
            assert not points or points[-1] == section[0], (way,'disconnected')
            points.extend(section[bool(points):])
        assert all(p[0] < q[0] for p,q in zip(points,points[1:]))
        left = max(i for i,q in enumerate(points) if q[0] <= -38)
        right = next(i for i,q in enumerate(points) if q[0] >= 2460)
        result.append(dict(ways=chain,points=[[round(d,4),round(v,4)] for d,v in points[left:right+1]]))
    return result

if __name__=='__main__':
    with open('/tmp/w','rb') as f:
        lines = collect(pickle.load(f))
    out=Path(__file__).resolve().parents[1]/'line-one.json'
    out.write_text(json.dumps(lines,separators=(',',':'))+'\n')
    print([len(route['points']) for route in lines])
