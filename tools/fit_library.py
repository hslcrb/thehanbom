"""Recover the gallery camera from 18 marks. Recheck five lights separately."""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares


def residual(camera, points):
    x, z, height, yaw, pitch, degrees = camera
    px, pz, py, u, v = points.T
    right = (px-x)*np.cos(yaw)-(pz-z)*np.sin(yaw)
    ahead = -(px-x)*np.sin(yaw)-(pz-z)*np.cos(yaw)
    up = (py-height)*np.cos(pitch)-ahead*np.sin(pitch)
    depth = ahead*np.cos(pitch)+(py-height)*np.sin(pitch)
    scale = 278.5/np.tan(np.radians(degrees/2))/depth
    return np.stack([371.5+right*scale-u, 278.5-up*scale-v], axis=1)


def pose(params):
    # Eye 1.61 m above the 6F floor. Rail centre at 11.21 m.
    return np.insert(params, 2, 2*5.6+1.61)


def report(label, camera, points):
    dist = np.linalg.norm(residual(camera, points), axis=1)
    print(f'{label} ({len(dist)}): median {np.median(dist):.2f} px, max {dist.max():.2f} px')


if __name__ == '__main__':
    data = json.loads((Path(__file__).resolve().parents[1]/'library-camera.json').read_text())
    marks = np.array(data['points'])
    solve = least_squares(lambda x: residual(pose(x), marks).ravel(),
                          [0, 13, 0, -.2, 58], ftol=1e-13, xtol=1e-13,
                          bounds=([-1, 11.47, -.5, -.7, 30], [1, 16.3, .5, .1, 100]))
    camera = pose(solve.x)
    assert solve.success
    np.testing.assert_allclose(camera, data['pose'], atol=1e-5, rtol=0)
    print('6F camera', camera)
    report('Steps', camera, marks[:6])
    report('Shelves', camera, marks[6:])
    report('All fit marks', camera, marks)
    report('Held-out reading lamps', camera, np.array(data['checks']))
