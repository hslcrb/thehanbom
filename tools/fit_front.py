"""Check the 800 × 450 school frontage from the exercise field.

Coordinates refer to the embedded photo at the foot of the ainnet article
linked in docs/portico.md. The clock, six ends of the stepped pink cladding,
two masts, two post feet and the roof edge are approximate visual picks.
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from fit_aerial import project

previous=np.array([
    [0,.72,11,383,159],
    [-5,.31,11.83,304,155],[5,.31,11.83,473,132],
    [-10,.31,8.19,230,223],[10,.31,8.19,569,192],
    [-15,.31,4.55,158,292],[15,.31,4.55,690,266],
    [-4.55,10.9,7.31,230,225],[4.55,10.9,7.31,385,214],
    [-4.55,10.9,.8,217,397],[4.55,10.9,.8,378,403],
    [0,11.03,5.5,301,252],
])
points=previous.copy()
points[7:11,0]=[-3.75,3.75]*2
points[7:11,1]=10.15
points[7:9,2]=6.81
points[11,:3]=[0,10.53,5.205]


def fit(marks,subset):
    def pose(t):
        return [*t[:2],1.73,*t[2:]]

    def distance(t):
        uv=(project(pose(t),marks)-[320,213.5])*(225/213.5)+[400,225]
        return uv-marks[:,3:]
    # Maintain a pedestrian eye height and a level horizon in both versions.
    sol=least_squares(lambda t:distance(t)[subset].ravel(),[15,38,.37,.135,34],
                      bounds=([0,19,0,.05,16],[22,46,.8,.75,70]),loss='soft_l1',f_scale=6)
    residual=np.linalg.norm(distance(sol.x),axis=1)
    print('Position',np.round(pose(sol.x),5))
    print('Median and max in pixels',np.median(residual),residual.max())
    print('Five canopy errors',residual[7:],'mean',residual[7:].mean())
    return np.round(pose(sol.x),7).tolist()


if __name__=='__main__':
    for label,marks in [('Previous',previous),('Current',points)]:
        print(label,'using the seven wall marks only')
        fit(marks,slice(7))
        print(label,'using all twelve marks')
        camera=fit(marks,slice(None))
    if '--save' in sys.argv:
        out=Path(__file__).resolve().parent.parent/'front-camera.json'
        out.write_text(json.dumps({'pose':camera,'points':points.tolist()},indent=2)+'\n')
