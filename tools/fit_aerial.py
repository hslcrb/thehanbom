"""Estimate the #aerial camera against the 640 × 427 preview linked in photos.js.

Columns are metres in the campus frame (east, south, height) then image (u,v).
The landmarks are approximate. Do not interpret the fit as a ground survey.
"""
import numpy as np
from scipy.optimize import least_squares
data=np.array([
 [-46,1,19.4,54,175],[-40,1,19.4,100,174],[46,1,19.4,402,157],
 [0,.18,9.45,270,203],[-46,1,0,58,286],[40,1,0,389,243],
 [38,9,12.53,385,194],[38,53,12.53,556,212],[52,53,12.53,610,207],
 [38,53,0,552,293],[-42.4,55,13.8,110,291],[-38,55,12.14,228,302],
 [-42.4,15,13.8,48,229],
])
def project(params):
 x,z,h,yaw,tilt=params
 f=213.5/np.tan(np.radians(29))
 a,b,c=data[:,:3].T
 dx=a-x; dz=b-z;dy=c-h
 u=dx*np.cos(yaw)-dz*np.sin(yaw)
 q=-dx*np.sin(yaw)-dz*np.cos(yaw)
 d=q*np.cos(tilt)+dy*np.sin(tilt)
 v=-q*np.sin(tilt)+dy*np.cos(tilt)
 return np.stack([320+f*u/d,213.5-f*v/d],axis=1)
sol=least_squares(lambda t:(project(t)-data[:,3:]).ravel(),
                  [-46,87,24,-.6,-.15],loss='soft_l1',f_scale=10)
error=np.linalg.norm(project(sol.x)-data[:,3:],axis=1)
print('campusView',sol.x)
print('median, maximum pixel residuals:',np.median(error),np.max(error))
