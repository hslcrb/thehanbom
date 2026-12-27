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
import argparse
import json
import struct

import numpy as np
from PIL import Image
import pyarrow.parquet as pq
import shapely as s
import osmium
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window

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


def protected_sites(filename):
    """Reserve areas absent from suwon.json, including recent redevelopment."""
    for way in (osmium.FileProcessor(str(filename)).with_locations('flex_mem')
                .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))):
        if len(way.nodes) < 4 or not way.is_closed() or not way.nodes[0].location.valid():
            continue
        first = way.nodes[0]
        if not (WEST - .02 < first.lon < EAST + .02 and SOUTH - .02 < first.lat < NORTH + .02):
            continue
        t = way.tags
        land = t.get('landuse')
        if (land in {'construction', 'brownfield', 'greenfield', 'railway', 'military',
                     'farmland', 'farmyard', 'greenhouse_horticulture', 'cemetery',
                     'allotments', 'forest', 'meadow', 'grass', 'village_green'}
                or (land == 'residential' and
                    (t.get('residential') == 'apartments' or '아파트' in t.get('name:ko', t.get('name', ''))))
                or t.get('amenity') in {'parking', 'parking_space', 'bicycle_parking', 'school',
                                        'university', 'college', 'kindergarten', 'hospital', 'bus_station'}
                or t.get('leisure') in {'playground', 'park', 'sports_centre', 'garden', 'pitch', 'stadium', 'golf_course'}
                or t.get('natural') in {'wood', 'scrub', 'water', 'wetland'}):
            yield s.Polygon([(round((p.lon - 126.97) * 88700), round((37.26 - p.lat) * 111000))
                             for p in way.nodes])


def vegetation(centres, bands):
    """Reject vegetated or missing pixels using 2026-05-31 Sentinel-2 L2A."""
    x, z = s.get_coordinates(centres).T
    def lookup(name):
        with rasterio.open(bands / name) as src:
            e, n = transform('EPSG:4326', src.crs, 126.97 + x / 88700, 37.26 - z / 111000)
            row, col = rasterio.transform.rowcol(src.transform, e, n)
            window = Window(col.min(), row.min(), np.ptp(col) + 1, np.ptp(row) + 1)
            values = src.read(1, window=window).astype(float)
            return values[row - row.min(), col - col.min()]
    # Earth Search reports earthsearch:boa_offset_applied = true for this tile.
    red, nir = lookup('B04.tif'), lookup('B08.tif')
    return np.where((red > 0) & (nir > 0), (nir - red) / np.maximum(red + nir, 1), 1)


def obstructions(osm):
    """Distances are from the footprint edge, not just from its centre."""
    shapes, margins = [], []
    roads, neighbours = [], []
    for item in json.loads((PUBLIC / 'suwon.json').read_text()):
        kind = item[0]
        points = np.reshape(item[1:], (-1, 2))
        if isinstance(kind, int) and kind < 0:
            geom = s.LineString(points)
            margin = -kind / 2 + .4
            if kind <= -4:
                roads.append(geom)
        elif kind == 's':
            geom, margin = s.LineString(points), 5
        else:
            geom = s.Polygon(points)
            if isinstance(kind, int):
                margin = .85
                if kind <= 15 and 36 <= geom.area <= 520:
                    neighbours.append(geom)
            else:
                margin = 3 if kind == 'w' else 1.5
        shapes.append(geom)
        margins.append(margin)
    for lake in json.loads(Path('lakes.json').read_text()):
        shapes.append(s.Polygon(lake['rings'][0]))
        margins.append(3)
    # The former blanket holdout in Ji-dong crossed several occupied blocks.
    # Follow the mapped housing / school parcels instead. Keep the freight yard.
    for site in protected_sites(osm):
        shapes.append(site)
        margins.append(1)
    shapes.append(s.box(-2980, -9810, -760, -6410))
    margins.append(0)
    return (s.make_valid(np.array(shapes)), np.array(margins), s.STRtree(roads),
            s.STRtree(s.make_valid(np.asarray(neighbours))))


def clear(polygons, blockers, margins):
    tree = s.STRtree(polygons)
    _, conflicts = tree.query(blockers, predicate='dwithin', distance=margins)
    mask = np.ones(len(polygons), dtype=bool)
    mask[conflicts] = False
    return mask


def plausible(shapes):
    a = s.area(shapes)
    return ((s.get_type_id(shapes) == 3) & s.is_valid(shapes)
            & (s.get_num_interior_rings(shapes) == 0) & (a >= 24) & (a <= 520)
            & (s.length(shapes)**2 < np.where(a < 36, 21, 26) * a)
            & (s.get_num_coordinates(shapes) <= 21))


def resolve(raw, fixed):
    """Choose one clear footprint in a close pair. Never merge or move roofs."""
    conflicts = [set() for _ in fixed]
    for shapes in (raw, fixed):
        i, j = s.STRtree(shapes).query(shapes, predicate='dwithin', distance=.75)
        for a, b in zip(i, j):
            if a != b:
                conflicts[a].add(b)
    # Prefer shapes with fewer conflicts, then the larger roof, then coordinates.
    area = s.area(fixed)
    order = sorted(range(len(fixed)), key=lambda i: (len(conflicts[i]), -area[i], fixed[i].wkb))
    keep = np.ones(len(fixed), dtype=bool)
    for i in order:
        if keep[i]:
            for other in conflicts[i]:
                keep[other] = False
    return keep


def select(shapes, osm, bands):
    blockers, margins, roads, neighbours = obstructions(osm)
    raw = shapes[plausible(shapes)]
    raw = raw[clear(raw, blockers, margins)]
    print('Simple, small and clear before snapping:', len(raw))
    fixed = s.set_precision(raw, 1, mode='valid_output')
    fixed = s.set_precision(s.simplify(fixed, .48), 0)
    keep = plausible(fixed) & s.contains_properly(s.box(*GRID), fixed)
    keep &= abs(s.area(fixed) - s.area(raw)) <= .15 * s.area(raw)
    raw, fixed = raw[keep], fixed[keep]
    overlap = s.area(s.intersection(raw, fixed))
    keep = overlap >= .8 * (s.area(raw) + s.area(fixed) - overlap)
    keep &= clear(fixed, blockers, margins)
    raw, fixed = raw[keep], fixed[keep]
    print('Valid and clear after snapping:', len(fixed))

    centres = s.centroid(fixed)
    x, z = s.get_coordinates(centres).T
    mask = np.asarray(Image.open(PUBLIC / 'surface.png').convert('RGB'))
    land = mask[((z + 10240) / 10).astype(int), ((x + 5120) / 10).astype(int)]
    near, _ = roads.query(centres, predicate='dwithin', distance=72)
    keep = np.zeros(len(fixed), dtype=bool)
    keep[near] = True
    keep &= np.max(land, axis=1) == 0
    ndvi = vegetation(centres, bands)
    keep &= ndvi < .55
    raw, fixed = raw[keep], fixed[keep]
    print('Street and land-cover checks:', len(fixed))
    fixed = fixed[resolve(raw, fixed)]
    print('After conflict selection:', len(fixed))
    # Small buildings must be embedded in a denser cluster. Count existing
    # low-rise OSM neighbours as well as the candidates from Overture.
    core = fixed[s.area(fixed) >= 36]
    tree = s.STRtree(core)
    def nearby(source, distance):
        i, _ = source.query(fixed, predicate='dwithin', distance=distance)
        return np.bincount(i, minlength=len(fixed))
    count = nearby(tree, 95) + nearby(neighbours, 95)
    dense = nearby(tree, 55) + nearby(neighbours, 55)
    return fixed[np.where(s.area(fixed) < 36, dense >= 5, count >= 5)]


def encode(polygon):
    # No height attribute is supplied for these candidates. This gives a
    # conservative 1–4 storey silhouette; it is not measured building data.
    area = polygon.area
    height = 4 if area < 68 else 7 if area < 155 else 10 if area < 330 else 13
    ring = s.get_coordinates(s.normalize(polygon)).astype(int).ravel().tolist()
    return [height, *ring]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--osm', type=Path, default=Path('/tmp/kr.pbf'))
    parser.add_argument('--bands', type=Path, default=Path('/tmp'))
    args = parser.parse_args()
    clean = select(candidates(download()), args.osm, args.bands)
    rows = sorted((encode(g) for g in clean), key=lambda p: p[1:])
    print('Height estimates:', Counter(p[0] for p in rows), 'Total:', len(rows))
    (PUBLIC / 'infill.json').write_text(json.dumps(rows, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
