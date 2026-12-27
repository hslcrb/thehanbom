"""Conservative low-rise infill for Suwon. Run from the project root.

Overture Maps building theme, 2026-12-16.0 (ODbL 1.0).
Qian Shi et al., DOI 10.5281/zenodo.8174931 (CC BY 4.0).
Existing map data © OpenStreetMap contributors, ODbL 1.0.
See docs/infill.md for provenance, dependencies and assumptions.
"""
from collections import Counter
from pathlib import Path
from tempfile import TemporaryFile
from urllib.request import Request, urlopen
import json
import struct

import numpy as np
from PIL import Image
import pyarrow.parquet as pq
import shapely as s

STAC = 'https://stac.overturemaps.org/2026-12-16.0/buildings/building/00504/00504.json'
SOURCE = 'doi:10.5281/zenodo.8174931'
GRID = (-5120, -10240, 15360, 10240)
WEST, SOUTH, EAST, NORTH = (126.97 - 5120 / 88700, 37.26 - 10240 / 111000,
                             126.97 + 15360 / 88700, 37.26 + 10240 / 111000)
PUBLIC = Path('public')


def download():
    """Read only the geographic row groups needed, from the pinned GeoParquet."""
    with urlopen(STAC, timeout=30) as response:
        asset = json.load(response)['assets']['aws']
    size = asset['file:size']

    def read(start, end):
        header = f'bytes={start}-{end - 1}'
        request = Request(asset['href'], headers={'Range': header})
        with urlopen(request, timeout=60) as response:
            if response.headers.get('Content-Range') != f'bytes {start}-{end - 1}/{size}':
                raise ValueError('Expected a byte range from Overture S3')
            data = response.read()
        if len(data) != end - start:
            raise ValueError('Truncated GeoParquet range')
        return data

    # Reconstruct a sparse local file with its footer and complete relevant groups.
    with TemporaryFile() as file:
        footer_size, magic = struct.unpack('<I4s', read(size - 8, size))
        if magic != b'PAR1' or not 0 < footer_size < 10_000_000:
            raise ValueError('Invalid GeoParquet footer')
        file.write(magic)
        file.seek(size - footer_size - 8)
        file.write(read(file.tell(), size))
        meta = pq.read_metadata(file)
        columns = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
        groups = []
        for i in range(meta.num_row_groups):
            group = meta.row_group(i)
            def bbox(key):
                return group.column(columns['bbox.' + key]).statistics
            if (bbox('xmin').min > EAST or bbox('xmax').max < WEST
                    or bbox('ymin').min > NORTH or bbox('ymax').max < SOUTH):
                continue
            chunks = [group.column(j) for j in range(group.num_columns)]
            starts = [c.dictionary_page_offset if c.has_dictionary_page else c.data_page_offset
                      for c in chunks]
            start = min(starts)
            end = max(pos + c.total_compressed_size for pos, c in zip(starts, chunks))
            file.seek(start)
            file.write(read(start, end))
            groups.append(i)
        return pq.ParquetFile(file).read_row_groups(groups, columns=['sources', 'geometry'])


def candidates(table):
    # No OSM copies from Overture and no inferred attribution for mixed-source rows.
    use = [len(src) == 1 and src[0]['dataset'] == SOURCE and src[0]['license'] == 'CC-BY-4.0'
           for src in table['sources'].to_pylist()]
    shapes = s.from_wkb(table['geometry'].filter(use).to_numpy())
    local = s.transform(shapes, lambda p: (p - [126.97, 37.26]) * [88700, -111000])
    inside = local[s.contains_properly(s.box(*GRID), local)]
    print('Inside grid:', len(inside))
    return inside


def obstructions():
    """Distances are from the footprint edge, not just from its centre."""
    shapes, margins = [], []
    roads = []
    for item in json.loads((PUBLIC / 'suwon.json').read_text()):
        kind = item[0]
        points = np.reshape(item[1:], (-1, 2))
        if isinstance(kind, int) and kind < 0:
            geom = s.LineString(points)
            margin = -kind / 2 + .85
            if kind <= -4:
                roads.append(geom)
        elif kind == 's':
            geom, margin = s.LineString(points), 5
        else:
            geom = s.Polygon(points)
            margin = 3 if kind == 'w' else 1.5
        shapes.append(geom)
        margins.append(margin)
    for lake in json.loads(Path('lakes.json').read_text()):
        shapes.append(s.Polygon(lake['rings'][0]))
        margins.append(3)
    # Hold out clusters with construction or freight-yard patterns in visual checks.
    for extent in [(4460, -2080, 5040, -1430), (-2980, -9810, -760, -6410)]:
        shapes.append(s.box(*extent))
        margins.append(0)
    return s.make_valid(np.array(shapes)), np.array(margins), s.STRtree(roads)


def clear(polygons, blockers, margins):
    tree = s.STRtree(polygons)
    _, conflicts = tree.query(blockers, predicate='dwithin', distance=margins)
    mask = np.ones(len(polygons), dtype=bool)
    mask[conflicts] = False
    return mask


def plausible(shapes):
    a = s.area(shapes)
    return ((s.get_type_id(shapes) == 3) & s.is_valid(shapes)
            & (s.get_num_interior_rings(shapes) == 0) & (a >= 36) & (a <= 520)
            & (s.length(shapes)**2 < 26 * a) & (s.get_num_coordinates(shapes) <= 21))


def select(shapes):
    blockers, margins, roads = obstructions()
    raw = shapes[plausible(shapes)]
    raw = raw[clear(raw, blockers, margins)]
    print('Simple, small and clear before snapping:', len(raw))
    # Reject collapsed outlines and slivers. Keep only stable, integer-metre rings.
    fixed = s.set_precision(raw, 1, mode='valid_output')
    fixed = s.set_precision(s.simplify(fixed, .48), 0)
    keep = plausible(fixed) & s.contains_properly(s.box(*GRID), fixed)
    keep &= abs(s.area(fixed) - s.area(raw)) <= .15 * s.area(raw)
    fixed = fixed[keep]
    fixed = fixed[clear(fixed, blockers, margins)]
    print('Valid and clear after snapping:', len(fixed))

    # Require a built-up centre pixel and access to a mapped street.
    centres = s.centroid(fixed)
    x, z = s.get_coordinates(centres).T
    mask = np.asarray(Image.open(PUBLIC / 'surface.png').convert('RGB'))
    land = mask[((z + 10240) / 10).astype(int), ((x + 5120) / 10).astype(int)]
    near, _ = roads.query(centres, predicate='dwithin', distance=72)
    keep = np.zeros(len(fixed), dtype=bool)
    keep[near] = True
    fixed = fixed[keep & (np.max(land, axis=1) == 0)]
    print('Street and land-cover checks:', len(fixed))

    # Discard both sides of any conflict, including edge contacts. No dependence
    # on file ordering, no second footprint inside an already accepted structure.
    i, j = s.STRtree(fixed).query(fixed, predicate='dwithin', distance=.75)
    keep = np.ones(len(fixed), dtype=bool)
    keep[i[i != j]] = False
    fixed = fixed[keep]
    # Isolated detections away from a cluster are often agricultural outbuildings.
    i, _ = s.STRtree(fixed).query(fixed, predicate='dwithin', distance=95)
    return fixed[np.bincount(i, minlength=len(fixed)) >= 5]


def encode(polygon):
    # No height attribute is supplied for these candidates. This gives a
    # conservative 1–4 storey silhouette; it is not measured building data.
    area = polygon.area
    height = 4 if area < 68 else 7 if area < 155 else 10 if area < 330 else 13
    ring = s.get_coordinates(s.normalize(polygon)).astype(int).ravel().tolist()
    return [height, *ring]


def main():
    clean = select(candidates(download()))
    rows = sorted((encode(g) for g in clean), key=lambda p: p[1:])
    print('Height estimates:', Counter(p[0] for p in rows), 'Total:', len(rows))
    (PUBLIC / 'infill.json').write_text(json.dumps(rows, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
