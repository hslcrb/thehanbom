"""Estimate the #aerial camera against the 640 × 427 preview linked in photos.js.

Columns are metres in the campus frame (east, south, height) then image (u,v).
The landmarks are approximate. Do not interpret the fit as a ground survey.
"""
# Roof corners, clock centre and the top of the east undercroft are
# visible in the reference even where tree crowns obscure the footings.
from pathlib import Path
import json
import sys
import numpy as np
from scipy.optimize import least_squares
from school_profile import bay, lift
data=np.array([
 [-46,1,19.4,52,175],[-40,1,19.4,100,174],[46,1,19.4,403,159],
 [0,.72,11,272,204],[-39,-3.3,21,88,160],[40,1,19.4,389,160],
 [36,3,11.44,386,193],[36,52.5,11.35,558,216],[55,52.5,11.35,613,207],
 [36,52.5,3.15,558,270],[-51.4,53.43,13.87,103,304],[-40.6,54.55,12.31,232,296],
 [-50.8,12.93,13.87,35,231],
])
prior=data.copy()
data[:6,2]+=lift
data[1,0],data[5,0]=-8*bay,8*bay
# The east end wall steps back, leaving the covered way to the webtoon lab.
# Retain all original photo picks, including the now less certain end corner.
data[2,1]=-4.49
data[5,1]=.31

def project(params,xyz):
 x,z,h,yaw,tilt,angle=params
 f=213.5/np.tan(np.radians(angle/2))
 a,b,c=xyz[:,:3].T
 dx=a-x; dz=b-z;dy=c-h
 u=dx*np.cos(yaw)-dz*np.sin(yaw)
 q=-dx*np.sin(yaw)-dz*np.cos(yaw)
 d=q*np.cos(tilt)+dy*np.sin(tilt)
 v=-q*np.sin(tilt)+dy*np.cos(tilt)
 return np.stack([320+f*u/d,213.5-f*v/d],axis=1)
def fit(points):
 sol=least_squares(lambda t:(project(t,points)-points[:,3:]).ravel(),
                   [-52,87,24,-.6,-.15,55],loss='soft_l1',f_scale=10)
 residual=project(sol.x,points)-points[:,3:]
 error=np.linalg.norm(residual,axis=1)
 print('campusView',sol.x)
 print('median, maximum pixel residuals:',np.median(error),np.max(error))
 print("Per-point errors (pixels)",np.round(error,2))
 return sol.x
if __name__=='__main__':
 print('Before adjusting the main block')
 fit(prior)
 print('Current main block, east wing, hall and stair')
 pose=fit(data)
 if '--save' in sys.argv:
  path=Path(__file__).resolve().parent.parent / 'school-camera.json'
  path.write_text(json.dumps({'pose':np.round(pose,7).tolist(),'points':data.tolist()},indent=2)+'\n')
 print('Previous east wing, same reference points and fitting procedure')
 old=data.copy()
 old[6:10,:3]=[[38,9,12.53],[38,53,12.44],[52,53,12.44],[38,53,3.4]]
 fit(old)

 # Independent pose from the nine landmarks outside the east wing.
 other=np.r_[0:6,10:13]
 print('Camera using only the main building and west hall')
 camera=fit(data[other])
 for label,ref in [('Previous',old),('Current',data)]:
  held=ref[6:10]
  error=np.linalg.norm(project(camera,held)-held[:,3:],axis=1)
  print(label,'east wing mean error with that camera:',np.mean(error))
