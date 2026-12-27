"""Fit #portal to the final 800 × 580 street view in
https://blog.naver.com/morning_ginger/223145465371.

Columns are campus east, south and height (m), then photo u, v (px).
The gate dimensions and the image picks are estimates, not survey data.
"""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares

from fit_aerial import project

points = np.array([
    # Plaque centres, west then east.
    [51, 63.98, 1.74, 51.5, 460.5], [60, 63.98, 1.74, 329.5, 459],
    # Front faces under the caps, top and bottom corners.
    [50.25, 63.95, 2.90, 37, 423.5], [51.75, 63.95, 2.90, 73, 423.5],
    [50.25, 63.95, 0, 28, 516.5], [51.75, 63.95, 0, 64.5, 515],
    [59.25, 63.95, 2.90, 306, 421.5], [60.75, 63.95, 2.90, 354, 421.5],
    [59.25, 63.95, 0, 304, 514], [60.75, 63.95, 0, 351.5, 511.5],
    # Centres of the highest and lowest rungs on the two banner supports.
    [51, 63.2, 5.02, 77, 358], [60, 63.2, 5.02, 334.5, 355],
    [51, 63.2, 3.52, 72.5, 404.5], [60, 63.2, 3.52, 334, 402],
])
# Held out of the fit. The shop foot is partially obscured by street furniture.
shop = np.array([[62.4, 57, 0, 406, 489]])


def residual(pose, marks):
    uv = (project(pose, marks) - [320, 213.5]) * (290 / 213.5) + [400, 290]
    return uv - marks[:, 3:]


def fit():
    def pose(t):
        return [*t[:2], 1.73, *t[2:]]

    result = least_squares(
        lambda t: residual(pose(t), points).ravel(), [60, 81, 0, .3, 51],
        bounds=([40, 69, -.9, .05, 25], [76, 107, 1, .8, 88]),
        loss='soft_l1', f_scale=6,
    )
    if not result.success:
        raise RuntimeError(result.message)
    return np.round(pose(result.x), 7).tolist()


if __name__ == '__main__':
    camera = fit()
    error = np.linalg.norm(residual(camera, points), axis=1)
    offset = residual(camera, shop)[0]
    print('Position', camera)
    print('Gate errors (px)', np.round(error, 2))
    print('Median, mean, max (px)', np.round([np.median(error), error.mean(), error.max()], 2))
    print('Held-out shop corner (px): projected', np.round(shop[0, 3:] + offset, 2),
          'error', round(np.linalg.norm(offset), 2))
    if '--save' in sys.argv:
        path = Path(__file__).resolve().parents[1] / 'gate-camera.json'
        path.write_text(json.dumps({'pose': camera, 'points': points.tolist()}, indent=2) + '\n')
