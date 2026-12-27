"""Camera looking north-east across Hanbom from south-west of the gym.

https://n.news.naver.com/mnews/article/030/0003307640
Electronic Times, 2025-04-28. This is the article date. The photograph
predates the red upper floor of the east wing. There is no capture date
or lens calibration available here. Use only the underside of the original
floor on that wing. A clock is not identifiable at this resolution.

Each row gives east, south and height in campus metres, then u,v on the
700 x 455 published image. Corners are estimates to within a few pixels,
especially behind foliage. Roof outlines and the depth of the canopies
also carry model uncertainty. The residuals measure agreement in this
view and cannot be interpreted as an accuracy survey of the buildings.
"""
import json
from math import hypot
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares

from fit_aerial import project
from school_profile import bay, crest, lift, post_z
from stage_profile import rib

width, height = 700, 455
points = np.array([
    # Main facade. The third mark is the centre of the broad pink step
    # directly below the two central fourth-floor windows.
    [-46, 1, 19.4 + lift, 37, 196.5],
    [-8 * bay, 1, 19.4 + lift, 92, 194.5],
    [0, .316, 3 * 3.64 + .92 + lift, 288, 218],
    [8 * bay, .35, 19.8 + lift, 426, 168],
    [46, -4.49, 19.4 + lift, 443, 167],
    # Near left corners of two headhouses and the forward arch crown.
    [-39.15, -3.325, 21.01 + lift, 84, 177],
    [-4.15, -3.325, 21.01 + lift, 252, 167],
    [0, post_z + .38, crest, 308, 259],
    # South end of the east wing. The western corner is partly hidden.
    [36, 52.5, 3.2, 602, 297],
    [55, 52.5, 3.2, 668, 279],
    # Rotated cap of the gym, parapet and stair head of the mint block.
    [-51.04 - .013 * 20.3, 53.65 + .013 * 9.36, 13.87, 50, 356],
    [-49.1, 40.9, 11.194, 72, 338],
    [-40.7, 40.9, 11.194, 153, 323],
    [-40.59, 54.555, 12.305, 199.5, 343],
    [-46.43, 54.555, 12.305, 131, 358.5],
    [*rib(0, 0), 461, 315],
])


def street_mark(a, offset, u, v):
    # The east side of the T junction, per school-paint.js. Use the same
    # local transverse offset as the paint and a level campus ground datum.
    slope = -.04468
    b = 73.024 + slope * (a + 5.707)
    delta = offset / hypot(1, slope)
    return [a - slope * delta, b + delta, .012, u, v]


# Checks only. The stripe count and lane widths in the earlier photo
# may differ. The school-side stop bar runs into tree shadow.
street = np.array([
    street_mark(3.45, 0, 635, 429),
    street_mark(7.25, (-4.99 - .16) / 2, 657, 401),
])


def uv(pose, data):
    return (project(pose, data) - [320, 213.5]) * (height / 427) + [width / 2, height / 2]


def fit():
    result = least_squares(
        lambda t: (uv(t, points) - points[:, 3:]).ravel(),
        [-50, 100, 29, -.5, -.2, 42],
        bounds=([-110, 65, 20, -1.3, -.6, 20], [-10, 170, 65, 0, 0, 85]),
        loss='soft_l1', f_scale=5,
    )
    if not result.success:
        raise RuntimeError(result.message)
    return np.round(result.x, 7).tolist()


if __name__ == '__main__':
    camera = fit()
    print('Pose and vertical FOV', camera)
    errors = np.linalg.norm(uv(camera, points) - points[:, 3:], axis=1)
    print('Campus residuals (px)', errors.round(2))
    print('Median and maximum (px)', np.round([np.median(errors), errors.max()], 2))
    for label, predicted, observed in zip(('Zebra', 'Stop line'), uv(camera, street), street[:, 3:]):
        print('Held out', label, 'projected', predicted.round(2), 'observed', observed,
              'error (px)', round(np.linalg.norm(predicted - observed), 2))
    if '--save' in sys.argv:
        path = Path(__file__).resolve().parents[1] / 'southwest-camera.json'
        path.write_text(json.dumps({'pose': camera, 'points': points.round(6).tolist(),
                                    'checks': street.round(6).tolist()}, indent=2) + '\n')
