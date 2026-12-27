"""Camera at the school entrance, looking south across the field.

https://blog.naver.com/jsw4122/222535989024
2021-09-13 outdoor shot. Image coordinates were read on the 4032 x 2268
original. Distribute the calibration at 1344 x 756 for easy comparison.
"""
import json
from math import pi, radians, tan
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares

from fit_aerial import project
from stage_profile import deck, rib

width, front, rear, level = deck
marks = np.array([
    # West is on the right when looking south.
    [*rib(0,pi/2),1688,1156], [*rib(0,-pi/2),2522,1156],
    [*rib(0,0),2105,757], [*rib(0,0,True),2105,802],
    [*rib(1,0),2104,853], [*rib(2,0),2103,970],
    [*rib(2,pi/2),1720,1144], [*rib(2,-pi/2),2484,1145],
    [width,front,level,1775,1125], [-width,front,level,2438,1127],
    [width,front,.078,1775,1159], [-width,front,.078,2438,1160],
    [width,rear,level,1808,1114], [-width,rear,level,2401,1116],
])
# The two public buildings do not participate in fitting this camera.
prior = np.array([
    [63.7,154.08,31.71,843,201],[9.1,154.08,31.71,1912,217],
    [-14.04,140.28,21.25,2428,420],[-52.54,140.1,21.25,3286,417],
])


# Retain the map footprint, change the roof heights using this photograph.
# These four vertical residuals therefore measure fit, not external accuracy.
distant = np.array([
    [63.67,154.08,41.96,843,201],[9.13,154.08,40.94,1912,217],
    [-14.04,140.28,28.05,2428,420],[-52.545,140.11,28.05,3286,417],
])


def project_full(pose,points):
    return (project(pose,points)-[320,213.5])*(1134/213.5)+[2016,1134]


def fit():
    def pose(t):
        return [t[0],t[1],2.53,*t[2:]]

    def residual(t):
        uv=project_full(pose(t),marks)
        # Soft checks on the visible stone lip and the 26 mm equivalent lens.
        edge=project_full(pose(t),np.array([[0,11.55,.81]]))[0,1]
        focal=1134/tan(radians(t[-1]/2))
        return np.r_[(uv-marks[:,3:]).ravel(),(edge-2090)*.35,(focal-2912)*.067]

    answer=least_squares(residual,[.25,7.09,pi+.025,-.05,42.65],
                         bounds=([-1.25,5,pi-.08,-.14,38],[1.25,9.5,pi+.14,0,47]),
                         loss='soft_l1',f_scale=5)
    if not answer.success:
        raise RuntimeError(answer.message)
    return np.round(pose(answer.x),7).tolist()


if __name__=='__main__':
    camera=fit()
    sample=marks.copy()
    sample[:,3:]/=3
    print('Camera',camera)
    for title,pts in [('Stage',marks),('Previous roofs',prior),('Adjusted roofs',distant)]:
        diff=(project_full(camera,pts)-pts[:,3:])/3
        error=np.linalg.norm(diff,axis=1)
        print(title,'offsets (px)',diff.round(2))
        print('Median, maximum',np.median(error),error.max())
    if '--save' in sys.argv:
        f=Path(__file__).resolve().parents[1]/'stage-camera.json'
        f.write_text(json.dumps({'pose':camera,'points':sample.round(6).tolist()},indent=2)+'\n')
