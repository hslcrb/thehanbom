"""Sun directions in KST for the Sentinel-2 acquisition date. Astral 3.2."""
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
import json
from astral import Observer
from astral.sun import azimuth, elevation

location = Observer(37.26, 126.97)
samples = []
for minute in range(360,1261,10):
    local_time = datetime(2026,5,31,*divmod(minute,60),tzinfo=ZoneInfo('Asia/Seoul'))
    samples.append([round(azimuth(location,local_time),5),
                    round(elevation(location,local_time,with_refraction=False),5)])
Path('daylight.json').write_text(json.dumps(samples,separators=(',',':'))+'\n')

# Apparent topocentric Moon position at the same location. PyEphem uses UTC.
import ephem  # 4.2
from math import degrees
from datetime import timezone
site = ephem.Observer()
site.lat, site.lon = '37.26', '126.97'
site.elevation = 40
moon = []
for minute in range(1170,1261,5):
    local_time = datetime(2026,5,31,*divmod(minute,60),tzinfo=ZoneInfo('Asia/Seoul'))
    site.date = local_time.astimezone(timezone.utc).replace(tzinfo=None)
    m = ephem.Moon(site)
    moon.append([round(degrees(m.az),5),round(degrees(m.alt),5),
                 round(degrees(m.radius),6),round(m.phase,3)])
Path('moon.json').write_text(json.dumps(moon,separators=(',',':'))+'\n')
