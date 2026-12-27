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
