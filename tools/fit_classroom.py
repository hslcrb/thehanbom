"""Fit the forward-looking classroom view to an 895 x 512 image.

Source: https://blog.naver.com/jangggu_/224391018176 (26 August 2026).
Points are classroom-local metres (X, Z, eye height), then image pixels
from the top left. Coordinates describe a reconstruction, not a survey.
"""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares

from fit_aerial import project

WIDTH, HEIGHT = 895, 512
marks = np.array([
    # Three visible corners of the outer track. The TV hides the fourth.
    [-4.477, 2.934, .977, 115, 340],
    [-4.477, -2.934, 2.363, 626, 225],
    [-4.477, -2.934, .977, 629, 331],
    # Exterior edges of the writable plane, starting in the upper left.
    [-4.563, 1.54, 2.29, 260, 220],
    [-4.563, -1.54, 2.29, 525, 227],
    [-4.563, -1.54, 1.05, 527, 327],
    [-4.563, 1.54, 1.05, 255, 332],
    # Three placards, from the windows towards the corridor.
    [-4.605, 1.49, 2.577, 261, 193],
    [-4.605, 0, 2.577, 401, 194],
    [-4.605, -1.49, 2.577, 517, 204],
    # Underside of the three-section light. Mean of the two lips at each joint.
    [-4.02, 1.951, 2.7835, 230, 157],
    [-4.02, .687, 2.7835, 361, 164],
    [-4.02, -.587, 2.7835, 483, 172],
    [-4.02, -1.851, 2.7835, 585, 178],
])

# Not used by the optimizer. Includes two movable pieces of equipment.
checks = np.array([
    [-4.37716, 2.28933, 1.70863, 152, 259],
    [-4.27915, 2.22569, 2.44643, 168, 185],
    [-2.842, -.54, 1.027, 495, 338],
    [-2.925, .428, .001, 408, 458],
    [-4.528, -2.943, 2.48, 630, 214],
])


def pixels(pose, points):
    # fit_aerial.project uses a 640 x 427 viewport and a vertical field of view.
    return (project(pose, points) - [320, 213.5]) * (HEIGHT/427) + [WIDTH/2, HEIGHT/2]


def fit():
    def residual(t):
        return (pixels(t, marks) - marks[:, 3:]).ravel()

    answer = least_squares(
        residual, [2.1, 1.92, 1.4, 1.28, .07, 47],
        bounds=([.75, -3.5, .8, .85, -.25, 22], [4, 3.5, 1.97, 2.25, .25, 69]),
        loss='soft_l1', f_scale=5, ftol=1e-12, xtol=1e-12,
    )
    if not answer.success:
        raise RuntimeError(answer.message)
    return np.round(answer.x, 7).tolist()


if __name__ == '__main__':
    pose = fit()
    print('Camera', pose)
    for title, points in [('Fitted', marks), ('Held out', checks)]:
        diff = pixels(pose, points) - points[:, 3:]
        error = np.linalg.norm(diff, axis=1)
        print(title, 'pixel offsets', diff.round(2))
        print('Median, maximum', np.median(error), error.max())
    if '--save' in sys.argv:
        file = Path(__file__).resolve().parents[1] / 'classroom-camera.json'
        result = {'pose': pose, 'points': marks.tolist(), 'checks': checks.tolist()}
        file.write_text(json.dumps(result, indent=2) + '\n')
