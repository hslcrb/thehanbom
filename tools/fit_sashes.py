"""Set the viewing angle of the south facade from alternate columns only."""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from bays import OBLIQUE
from school_profile import bay, lift, profile

# Measured in the original 800 x 600 frame. Column 1 is at the west stairs.
# No point on the first floor, canopy or lettering enters the fit.
def columns():
    for i, row in enumerate(OBLIQUE):
        h = (4-i)*profile['floor']+lift+2.73
        for j,(x,y) in enumerate(row):
            left = (3+j-8+.08)*bay
            yield j%2, f'{5-i}층 {j+4}번째 창', [round(left,5),.31,round(h,5),x/2.5,100+y/2.5]


def error(pose, points):
    x,z,h,yaw,pitch,fov = pose
    a,b,c,u,v = np.asarray(points).T
    right = (a-x)*np.cos(yaw)-(b-z)*np.sin(yaw)
    ahead = -(a-x)*np.sin(yaw)-(b-z)*np.cos(yaw)
    up = (c-h)*np.cos(pitch)-ahead*np.sin(pitch)
    focal = 300/np.tan(np.radians(fov/2))
    s = focal/(ahead*np.cos(pitch)+(c-h)*np.sin(pitch))
    return np.column_stack((400+right*s-u,300-up*s-v))


def fit():
    # Fix eye height to the game walker. Optimise the other five parameters.
    data = list(columns())
    points = [p for check,_,p in data if not check]
    checks = [p for check,_,p in data if check]
    def pose(x):
        return np.insert(x,2,1.73)
    solution = least_squares(lambda x:error(pose(x),points).ravel(),
                             [-31,46,-.67,.15,50],ftol=1e-12,xtol=1e-12)
    assert solution.success
    return dict(pose=pose(solution.x).round(9).tolist(),points=points,checks=checks,
                labels=[name for check,name,_ in data if not check],
                verify=[name for check,name,_ in data if check])


if __name__=='__main__':
    doc = fit()
    stored = json.loads((Path(__file__).resolve().parents[1]/'sashes-camera.json').read_text())
    for k in stored:
        if k=='pose':
            np.testing.assert_allclose(stored[k],doc[k],rtol=0,atol=.001)
        else:
            assert stored[k]==doc[k]
    for key in ('points','checks'):
        delta = np.linalg.norm(error(stored["pose"],stored[key]),axis=1)
        print(f'{key}, n={len(delta)}, median {np.median(delta):.2f} px, max {np.max(delta):.2f} px')
