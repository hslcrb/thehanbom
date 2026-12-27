"""Rebuild the Hanbom photo-day sky from NASA/JPL Horizons. See docs/february.md."""
import argparse
import csv
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
from urllib.parse import urlencode
from urllib.request import urlopen

DESTINATION = Path(__file__).resolve().parents[1] / 'february.json'
KST = timezone(timedelta(hours=9))
START = datetime(2023, 2, 5, 6, tzinfo=KST).astimezone(timezone.utc)
STOP = datetime(2023, 2, 5, 21, tzinfo=KST).astimezone(timezone.utc)
# East longitude, latitude and elevation in km. The campus is 55 m west
# and 68 m south of the grid origin. See places.js and atlas.js.
SITE = '126.96937993,37.25938739,0.040'
BODIES = {'sun': (10, 'AIRLESS', 10), 'moon': (301, 'REFRACTED', 5)}


def url(body):
    target, apparent, minutes = BODIES[body]
    params = dict(COMMAND=target, EPHEM_TYPE='OBSERVER', CENTER='coord@399',
                  COORD_TYPE='GEODETIC', SITE_COORD=SITE,
                  START_TIME=START.strftime('%Y-%m-%d %H:%M'),
                  STOP_TIME=STOP.strftime('%Y-%m-%d %H:%M'), STEP_SIZE=f'{minutes}m',
                  QUANTITIES='4,13', CSV_FORMAT='YES', APPARENT=apparent,
                  EXTRA_PREC='YES', ANG_FORMAT='DEG')
    query = urlencode({'format': 'json', **{k: f"'{v}'" for k, v in params.items()}})
    return 'https://ssd.jpl.nasa.gov/api/horizons.api?' + query


def parse(body, result):
    target, apparent, minutes = BODIES[body]
    header, marker, tail = result.partition('$$SOE')
    table, end, _ = tail.partition('$$EOE')
    if not marker or not end:
        raise ValueError('Missing Horizons table')
    tag = 'a-app' if apparent == 'AIRLESS' else 'r-app'
    if not (f'Target body name: {body.title()} ({target})' in header and
            'Center body name: Earth (399)' in header):
        raise ValueError(f'Unexpected observer or target for {body}')
    columns = next((line for line in header.splitlines() if 'Date__(UT)__HR:MN' in line), '')
    if [name.strip() for name in columns.split(',')[3:6]] != [
            f'Azimuth_({tag})', f'Elevation_({tag})', 'Ang-diam']:
        raise ValueError(f'Unexpected time scale or columns for {body}')
    location = re.search(r'Center geodetic\s*:\s*([^\n{]+)', header)
    if not location or any(abs(float(a)-float(b)) > 1e-6 for a, b in
                           zip(location[1].split(','), SITE.split(','), strict=True)):
        raise ValueError('Unexpected observer position')

    rows = []
    step = timedelta(minutes=minutes)
    for line in csv.reader(table.strip().splitlines(), skipinitialspace=True):
        # Columns 2 and 3 are daylight and lunar event markers, often blank.
        time = START + len(rows)*step
        # The input uses English month names regardless of system locale.
        if line[0].strip() != time.strftime('%Y-Feb-%d %H:%M'):
            raise ValueError(f'Missing or misplaced {body} row at {time}')
        az, el, diameter = map(float, line[3:6])
        if not (0 <= az < 360 and -90 <= el <= 90 and 1000 < diameter < 2500):
            raise ValueError(f'Invalid angular data at {time}')
        sample = [round(az, 5), round(el, 5)]
        if body == 'moon':
            # Horizons quantity 13 is the full angular diameter in arcseconds.
            sample.append(round(diameter / (2*3600), 6))
        rows.append(sample)
    if len(rows) != (STOP-START)//step + 1:
        raise ValueError(f'Incomplete {body} table')
    return rows


def fetch(body):
    with urlopen(url(body), timeout=45) as response:
        data = json.load(response)
    if 'error' in data:
        raise ValueError(data['error'])
    return parse(body, data['result'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Fetch and compare without writing')
    args = parser.parse_args()
    # Send one request at a time. Finish validating both before writing anything.
    samples = {body: fetch(body) for body in BODIES}
    if args.check:
        if json.loads(DESTINATION.read_text(encoding='utf-8')) != samples:
            raise SystemExit('Horizons results differ from february.json')
    else:
        DESTINATION.write_text(json.dumps(samples, separators=(',', ':'))+'\n', encoding='utf-8')
    print('KST 2023-02-05 06:00–21:00', {key: len(rows) for key, rows in samples.items()})
