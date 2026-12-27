"""Photographic estimates in metres. The field is the vertical datum."""
from pathlib import Path
import json

profile=json.loads((Path(__file__).resolve().parent.parent/'school-profile.json').read_text())
bay=profile['bay']
threshold=profile['threshold']
lift=threshold+profile['firstExtra']
post_x=profile['postX']
post_z=profile['postZ']
post_top=profile['postTop']
crest=profile['crest']
clock_height=11+lift


def elevation(z):
    # Keep the footings fixed. The taller first level carries the upper
    # four floors while the windows and doors keep their original heights.
    if z <= 0:
        return z
    if z < .9:
        return z+threshold*z/.9
    if z < 2.73:
        return z+threshold
    if z < profile['floor']:
        return z+threshold+profile['firstExtra']*(z-2.73)/(profile['floor']-2.73)
    return z+lift
