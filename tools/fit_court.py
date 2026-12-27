"""Estimate three viewpoints around the edges of the school court.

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
from court_layout import layout as c
from court_fence import fence, fence_checks, fence_initial, fence_bounds

# February 2023, two 900 x 506 photos from the same walk. Use the same
# seven floor intersections in both, including the start of the 3-point arc.
x, z = c.x, c.practiceZ
end, y = x+c.side, z-c.practiceEnd
arc = c.practiceX - np.sqrt(c.arc**2-c.practiceCorner**2)
floor = [
    [x+c.edge,c.top,.102], [x-c.edge,c.top,.102],
    [end,y,.13], [x-c.side,y,.13],
    [end,z-c.practiceCorner,.13], [arc,z-c.practiceCorner,.13],
    [end-5.8,z-2.45,.13],
]

def floor_marks(pixels):
    return [list(np.round(point, 4))+list(uv) for point,uv in zip(floor,pixels,strict=True)]


# The near hoop at (158,126) belongs to the frame projecting from the
# fence, not the mobile stand behind it. Use the far board's lower edge
# and its four corners, without fitting a guessed hidden rim.
board = round(c.z-c.rimOffset-.38, 3)
tiles = floor_marks([(172,382),(710,288),(200,365),(673,286),
                     (179,355),(523,301),(416,286)]) + [
    [end-5.8,z+2.45,.13,288,262],
    [end,z-2.45,.13,120,322], [x,c.z-c.cartOffset,.108,207,248],
    [x,board,2.978,169,147],
    [x-.892,board,4.043,198,116], [x+.892,board,4.043,141,110],
    [x-.892,board,2.978,196,149], [x+.892,board,2.978,141,145]
]
tiles_checks = [[0,48.15,5.75,320,124], [c.practiceX,z,3.157,158,126]]

apron = floor_marks([(212,457),(465,291),(217,425),(448,292),
                     (156,418),(393,308),(294,313)])
apron_checks = [[0,48.15,5.75,81,212], [7,35,2.08,261,246]]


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
    calibrate('fence', fence, fence_checks, (1200,676), fence_initial, fence_bounds)
    calibrate('tiles', tiles, tiles_checks, (900,506), [33,8.2,1.85,2.3,-.1,46],
              ([32.55,8.07,1.49,1.5,-.4,36], [33.65,10.85,1.97,3.05,.2,62]))
    calibrate('apron', apron, apron_checks, (900,506), [33.4,11,1.65,1.75,-.02,64],
              ([32.52,10.8,1.45,1.4,-.4,39], [34,12.72,1.97,2.6,.2,69]))
