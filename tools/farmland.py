"""Clip inferred raised beds to OSM fields near Hanbom and screen using Sentinel-2.
Run from the repository root. See docs/farmland.md for the survey and data credits.
"""
from pathlib import Path
from collections import Counter
from argparse import ArgumentParser
import json
import math
import numpy as np
import shapely as s
from infill import vegetation

PUBLIC = Path('public')
ORIGIN = s.Point(-55, 68)
LIMIT = ORIGIN.buffer(1000, quad_segs=96)


def read(name):
    return json.loads((PUBLIC / name).read_text())


def obstacles():
    for k, *pts in read('suwon.json') + read('infill.json'):
        if (min(pts[::2]) > 1170 or max(pts[::2]) < -1150 or
                min(pts[1::2]) > 1200 or max(pts[1::2]) < -1100):
            continue
        p = np.reshape(pts, (-1, 2))
        if isinstance(k, int) and k < 0:
            yield s.LineString(p).buffer(-k/2 + (10 if k <= -11 else 3.5))
        elif k == 's':
            yield s.LineString(p).buffer(18)
        elif k != 'g':
            yield s.Polygon(p).buffer(5)
        else:
            # Trees in landscape.js can stand four metres either side of a
            # field or park boundary. Preserve all boundary strips.
            yield s.LineString(p).buffer(10)
    for k, _, *pts in read('parcels.json'):
        if k != 'field' and max(pts[::2]) > -1150 and min(pts[::2]) < 1150:
            if min(pts[1::2]) < 1200 and max(pts[1::2]) > -1100:
                yield s.Polygon(np.reshape(pts, (-1, 2))).buffer(4)
    mask = np.unpackbits(np.fromfile(PUBLIC/'forest.bin', dtype=np.uint8),
                         bitorder='little').reshape(2048, 2048)
    i, j = np.nonzero(mask)
    x, z = j * 10 - 5115, i * 10 - 10235
    near = (abs(x) < 1150) & (abs(z) < 1150)
    yield s.union_all(s.buffer(s.points(x[near], z[near]), 10))
    yield s.box(-190, -31, 317, 454)  # School, Tap-dong offices, district hall.
    yield s.box(-332, -356, -35, -116)  # Athletic grounds.
    yield s.box(-147, -510, -37, -427)  # Large light roof, use unconfirmed.


def strips(path, ring, angle, pitch, phase, blockers, kind):
    # Generate parallel lines, cut back the edges for paths, then split at
    # boundaries. The field offset is shared with cropRows in parcels.js.
    margin = 1.6
    area = s.difference(ring, blockers).buffer(-margin)
    if area.is_empty:
        return
    origin = np.array(phase)
    axis = np.array([math.cos(angle), math.sin(angle)])
    across = np.array([-axis[1], axis[0]])
    d = s.get_coordinates(area) - origin
    a, b = np.min(d @ axis)-1, np.max(d @ axis)+1
    u, v = np.min(d @ across), np.max(d @ across)
    offsets = np.arange(math.ceil(u/pitch), math.floor(v/pitch)+1)*pitch
    if not len(offsets):
        return
    left = origin + axis*a + offsets[:, None]*across
    lines = s.linestrings(np.stack((left, left + axis*(b-a)), axis=1))
    for segment in s.get_parts(s.intersection(lines, area)):
        if segment.length < 7:
            continue
        start, end = np.array(segment.coords)[[0, -1]]
        count = math.ceil(segment.length / 44)
        for k in range(count):
            x, z = start + (end-start)*k/count + axis*.8
            a, b = start + (end-start)*(k+1)/count - axis*.8
            yield [path, kind, x, z, a, b]


def collect(bands):
    barriers = s.union_all(list(obstacles()))
    # Three parallel light-roofed tunnels in the strip north of the junction.
    shelters = []
    for x in [185, 193, 201]:
        row = [x, -199, x+15, -106, 6]
        body = s.LineString([row[:2], row[2:4]]).buffer(row[4]/2+.8)
        if body.disjoint(barriers):
            shelters.append(row)
            barriers = s.union(barriers, body)
    print('Tunnels', shelters)

    # Coordinates in a local farm layout, registered to the public site pin
    # and the orientation of Subong-ro. Individual beds are not surveyed.
    angle = -.45
    def point(u, v):
        return [597 + u*math.cos(angle) - v*math.sin(angle),
                -502 + u*math.sin(angle) + v*math.cos(angle)]
    beds = []
    zones = [(8, 5, 349, 19, 1), (8, 32, 65, 190, 1), (93, 188, 240, 208, 1),
             (93, 77, 142, 108, 2), (88, 127, 140, 153, 3), (95, 158, 147, 178, 4)]
    for u, v, a, b, kind in zones:
        corners = [point(u, v), point(a, v), point(a, b), point(u, b)]
        zone = s.Polygon(corners)
        beds.extend(strips(0, zone, angle, 2.5 if kind != 3 else 1.8,
                           corners[0], barriers, kind))
        barriers = s.union(barriers, zone.buffer(4))
    # Approximate pair of entrance pillars set back from the mapped road.
    posts = [[993, -614], [995, -607]]
    posts = [p for p in posts if s.Point(p).distance(barriers) > 1.6]
    print('Gate', posts)
    for kind, wid, *pts in read('parcels.json'):
        if kind != 'field':
            continue
        vertices = np.reshape(pts, (-1, 2))
        field = s.Polygon(vertices)
        if not field.intersects(LIMIT):
            continue
        field = field.intersection(LIMIT)
        if wid == 42006468:
            # Old agricultural land also covers cleared / redeveloping lots.
            field = field.intersection(s.box(185, -730, 493, -388))
        if wid == 1442772973:
            continue  # car storage and industrial plots
        edges = np.roll(vertices, -1, axis=0) - vertices
        dx, dz = edges[np.argmax(np.linalg.norm(edges, axis=1))]
        beds.extend(strips(wid, field.buffer(-1), math.atan2(dz, dx), 3.75,
                           vertices[0], barriers, 0))
    raw = np.asarray(beds)
    start, end = raw[:, 2:4], raw[:, 4:6]
    samples = np.stack([start*.82+end*.18, (start+end)/2, start*.18+end*.82])
    green = vegetation(s.points(samples.reshape(-1, 2)), bands).reshape(3, -1)
    rows = []
    for bed, growth in zip(beds, green.T):
        wid, kind, *p = bed
        mean = np.mean(growth)
        if wid and (mean < .18 or mean > .74 or np.min(growth)<.08 or np.max(growth)>.86):
            continue
        # Late-May newly planted beds and denser growing patches get different
        # tones and heights. The vegetation index does not identify a species.
        if not kind and mean < .32:
            kind = 5
        q = np.rint(np.array(p)*10).astype(int).tolist()
        assert s.LineString(np.reshape(q, (2, 2))/10).distance(barriers) > 1.25 or not wid
        rows.append([wid, kind, *q])
    print('Rows:', len(rows), 'Kinds:', Counter(p[1] for p in rows))
    print('OSM ways:', Counter(p[0] for p in rows))
    return dict(rows=rows, tunnels=shelters, posts=posts)


if __name__ == '__main__':
    opt = ArgumentParser()
    opt.add_argument('--bands', type=Path, default=Path('/tmp'))
    data = collect(opt.parse_args().bands)
    (PUBLIC/'farmland.json').write_text(json.dumps(data, separators=(',', ':'))+'\n')
