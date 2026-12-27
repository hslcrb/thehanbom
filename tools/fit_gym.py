"""Fit the Hanbom gym stage camera from the 1170 x 878 installation photograph.

Dongbang Data Technology, 한봄고등학교 체육관 주 전광판, installation year 2026.
http://www.dbdt.co.kr/bbs/board.php?bo_table=product&wr_id=151
http://www.dbdt.co.kr/data/file/product/thumb-984949811027d5c3d353da646bc63125_s1RBWibG_2906af8395efd8073289d8cf4cd0b7e8c30bb6c1_1170x878.jpg

The manufacturer lists the enclosure at 10700 x 4700 mm, the active panel at
10500 x 4500 mm and its resolution at 2688 x 1152. The banner mentions
2026-01-07, not necessarily the day the photograph was taken.

The court centre is the local origin. Each row is [X, Z, height] in Three.js
metres, then image [u, v] in pixels from the top left. The stage is towards
negative Z (positive Blender Y). Pose is [X, Z, height, yaw, pitch, vfov].
Use camera.position.set(X, height, Z) and rotation.set(pitch,yaw,0,'YXZ').
Yaw and pitch are radians, vertical field of view is in degrees.

Only the main panel size is dimensioned. Depth, stage lip, suspended sign
and fittings are photo-informed model estimates. Camera and depth trade off
in a single view. We assume a centred pinhole lens, square pixels, no roll
or distortion correction. Residuals quantify image alignment, not survey
accuracy. Run python tools/fit_gym.py --save to regenerate gym-camera.json.
"""
from pathlib import Path
import json
import sys

import numpy as np
from scipy.optimize import least_squares

from fit_aerial import project

width, height = 1170, 878
points = np.array([
    # Active pixels of the large lower display, starting at bottom left.
    # The curtain and the dark picture make its left edge less certain.
    [-5.25, -17.96, 1.17, 348, 542],
    [ 5.25, -17.96, 1.17, 798, 546],
    [ 5.25, -17.96, 5.67, 781, 343],
    [-5.25, -17.96, 5.67, 365, 368],
    # Ends of the oak lip. Baskets obscure the foot of the riser.
    [-6.8, -15.74, 1, 216, 565],
    [ 6.8, -15.74, 1, 956, 581],
    # Active face of the separate overhead welcome sign.
    [-5.8, -15.50, 5.66, 267, 338],
    [ 5.8, -15.50, 5.66, 860, 293],
    [ 5.8, -15.50, 6.56, 856, 243],
    [-5.8, -15.50, 6.56, 272, 297],
])

# Excluded from camera fitting. Their model locations were also estimated
# from this photograph, so these are alignment checks, not independent data.
checks = np.array([
    [0, -14.32, 10.4, 508, 36],       # centre of embroidered shield
    [-6.07, -14.345, 4.3, 196, 388],  # bottom centre of left speaker face
    [ 6.07, -14.345, 4.3, 930, 347],  # bottom centre of right speaker face
])


# Second 1170 x 878 installation frame, taken from closer to the net.
# Keep the stage geometry fixed. Include the high crest and side speakers
# to constrain pitch and distance. Do not use either floor corner to fit.
wide = np.vstack([points, checks])
wide[:, 3:] = [
    [427, 499], [712, 492], [707, 364], [430, 380],
    [314, 513], [813, 502],
    [370, 368], [745, 346], [744, 315], [370, 338],
    [536, 190], [339, 405], [769, 384]
]
endline = np.array([[-4.5, -9, 0, 141, 614], [4.5, -9, 0, 805, 614]])


def uv(pose, rows):
    # project() uses a 427-pixel image height and its own principal point.
    return (project(pose, rows) - [320, 213.5]) * (height / 427) + [width / 2, height / 2]


def at_depth(pose, rows):
    # Intersect image rays with the model's parallel display planes. The
    # resulting extents depend on those assumed depths and the fitted pose.
    x, z, h, yaw, pitch, vfov = pose
    focal = (height / 2) / np.tan(np.radians(vfov / 2))
    u = (rows[:, 3] - width / 2) / focal
    v = (height / 2 - rows[:, 4]) / focal
    forward = np.cos(pitch) - v * np.sin(pitch)
    scale = (z - rows[:, 1]) / (forward * np.cos(yaw) + u * np.sin(yaw))
    return np.column_stack([x + scale * (u * np.cos(yaw) - forward * np.sin(yaw)),
                            h + scale * (v * np.cos(pitch) + np.sin(pitch))])


def fit(rows=points):
    result = least_squares(
        lambda pose: (uv(pose, rows) - rows[:, 3:]).ravel(),
        [2, -8, 1.8, .16, .15, 88],
        bounds=([-6, -14, .7, -.8, -.1, 45], [6, -2, 4, .8, .7, 120]),
        loss='soft_l1', f_scale=4,
    )
    if not result.success:
        raise RuntimeError(result.message)
    return result.x.round(7).tolist()


if __name__ == '__main__':
    camera = fit()
    print('Pose and vertical FOV', camera)
    errors = np.linalg.norm(uv(camera, points) - points[:, 3:], axis=1)
    print('Display, lip and upper sign residuals (px)', errors.round(2))
    print('Median and maximum (px)', np.round([np.median(errors), errors.max()], 2))
    for label, p, q in zip(('Crest', 'Left speaker', 'Right speaker'), uv(camera, checks), checks[:, 3:]):
        print(label, 'projected', p.round(2), 'observed', q, 'error (px)', round(np.linalg.norm(p - q), 2))
    # Refit without each control point to quantify sensitivity to the picks.
    held = []
    for i, row in enumerate(points):
        pose = fit(np.delete(points, i, axis=0))
        held.append(np.linalg.norm(uv(pose, row[None, :])[0] - row[3:]))
    print('Leave-one-out reprojection errors (px)', np.round(held, 2))
    # Rounding is deliberate. Only the lower panel has a published size.
    for label, corners in [('Main panel', points[:4]), ('Welcome sign', points[6:])]:
        xy = at_depth(camera, corners)
        w = xy[[1, 2], 0].mean() - xy[[0, 3], 0].mean()
        h = xy[2:, 1].mean() - xy[:2, 1].mean()
        print(label, 'back-projected width and height (m)', np.round([w, h], 2))
    lip = at_depth(camera, points[4:6])
    print('Lip span and mean elevation (m)', np.round([lip[1, 0] - lip[0, 0], lip[:, 1].mean()], 2))
    second = fit(wide)
    print('Court view', second)
    for label, rows in [('Stage', wide), ('End line, held out', endline)]:
        offsets = np.linalg.norm(uv(second, rows) - rows[:, 3:], axis=1)
        print(label, 'residuals (px)', offsets.round(2), 'median', np.median(offsets).round(2))
    # A near-planar fit is ill-conditioned here. Report the sensitivity
    # rather than presenting a single small pixel error as depth accuracy.
    planar = fit(wide[:10])
    print('End line without crest or speakers (px)',
          np.linalg.norm(uv(planar, endline) - endline[:, 3:], axis=1).round(2))
    if '--save' in sys.argv:
        path = Path(__file__).resolve().parents[1] / 'gym-camera.json'
        path.write_text(json.dumps({'pose': camera, 'points': points.tolist(),
                                    'checks': checks.tolist(),
                                    'court': {'pose': second, 'points': wide.tolist(),
                                              'checks': endline.tolist()}}, indent=2) + '\n')
