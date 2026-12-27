"""Estimate two viewpoints on opposite sides of the school court.

See docs/court.md. Input rows contain campus metres east, south and up
and an observed pixel pair. A street-level eye must stay on the path,
outside the parking barrier, steps and the east annex.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy.optimize import least_squares
from fit_aerial import project
from school_profile import clock_height

# 27 May 2023. Downsampled from 4000 x 2252. Tops and feet of seven
# green posts. The nearest end post is cropped out of the photograph.
fence = []
for i, (u, top, foot) in enumerate([
    (581,103,561), (707,206,505), (767,255,480), (802,286,466),
    (828,307,455), (843,322,447), (857,334,439)
]):
    z = 48.5-4*i
    fence.extend([[33,z,4.62,u,top],[33,z,.054,u,foot]])
fence_checks = [[24,21.58,3.157,648,373], [0,.72,clock_height,481,259],
                [24,46.42,3.157,266,301], [31.36,48,.13,461,555]]

# February 2023, 900 x 506. The narrow key runs across the school
# courtyard. A second board is visible through the cantilever frame.
tiles = [
    [31.8,10.9,.102,172,382], [16.2,10.9,.102,710,288],
    [31.36,11.34,.13,200,365], [16.64,11.34,.13,673,286],
    [31.36,11.98,.13,179,355], [23.8,11.98,.13,523,301],
    [25.56,12.5,.13,416,286], [25.56,17.4,.13,288,262],
    [31.36,12.5,.13,120,322], [24,19.52,.1,207,248],
    [24,21.58,3.157,166,127],
    [23.108,21.2,4.043,198,116], [24.892,21.2,4.043,148,110],
    [23.108,21.2,2.978,198,149], [24.892,21.2,2.978,141,145]
]
tiles_checks = [[0,48.15,5.75,320,124], [29.78,14.95,3.157,110,131]]


def calibrate(name, points, checks, size, initial, bounds):
    def error(camera, rows):
        marks = np.array(rows)
        uv = (project(camera,marks)-[320,213.5])*(size[1]/427)+np.array(size)/2
        return uv-marks[:,3:]
    sol = least_squares(lambda t: error(t,points).ravel(), initial,
                        bounds=bounds, loss='soft_l1', f_scale=5)
    if not sol.success:
        raise RuntimeError(sol.message)
    pose = sol.x.round(7).tolist()
    print(name, pose)
    for label, rows in [('fit',points), ('check',checks)]:
        dist = np.linalg.norm(error(pose,rows),axis=1)
        print(label, dist.round(2), 'median, maximum', np.median(dist), dist.max())
    if '--save' in sys.argv:
        dst = Path(__file__).resolve().parents[1]/f'{name}-camera.json'
        dst.write_text(json.dumps(dict(pose=pose,points=points,checks=checks),indent=2)+'\n')


if __name__=='__main__':
    calibrate('fence', fence, fence_checks, (1200,676), [35,53,1.7,.37,.12,49],
              ([33.6,52.85,1.45,0,-1,39], [36.6,55.5,2,.8,1,63]))
    calibrate('tiles', tiles, tiles_checks, (900,506), [33.3,7,1.9,2.3,-.1,50],
              ([29,5,1.49,1.5,-.4,36], [33.62,10.85,2.5,3.05,.2,62]))
