"""Two-channel indoor light transport. Shallow occlusion and roof visibility.
Only the central atrium needs the fine probe lattice. RGB atlas in web axes.
"""
from pathlib import Path
import trimesh
import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import gaussian_filter
from PIL import Image

root=Path(__file__).resolve().parents[1]/'public'
world=trimesh.load_scene(root/'library.glb',process=False)
# The top diffuser and glass railings transmit the light. The actual crossbeams cast shadows.
for k,g in list(world.geometry.items()):
    name=g.visual.material.name
    if 'Glass' in name or name=='AtriumSky':world.delete_geometry(k)
model=world.to_mesh()
scene=EmbreeScene()
obj=TriangleMesh(scene,model.vertices.astype('f'),model.faces.astype('i'))
print(len(model.faces),'triangles')
# X = -15..15, Y = -.25..23.75, Z = -18..18. Pitch 12.5 cm, tiles 16 x 12.
nx,ny,nz=240,192,288
z,x=np.indices((nz,nx),dtype='f')
points=np.stack(((x+.5)/8-15,x*0,(z+.5)/8-18),axis=-1).reshape(-1,3)
field=np.zeros((ny,nz,nx,2),'f')
count=24
k=np.arange(count,dtype='f')
a=k*2.39996323
v=(k+.5)*2/count-1
r=np.sqrt(1-v*v)
dirs=np.stack((np.cos(a)*r,v,np.sin(a)*r),axis=1)
samples=0
for j in range(ny):
    h=(j+.5)/8-.25
    points[:,1]=h
    # No geometry above the staircase in the centre of the void apart from globes.
    keep=~((abs(points[:,0])<5.7)&(abs(points[:,2])<7.5)&(h>6.6)&(h<10.3))
    ps=points[keep]
    ao=np.zeros(len(ps),'f')
    sky=np.zeros(len(ps),'f')
    for d in dirs:
        hit=scene.run(ps,np.broadcast_to(d,ps.shape).copy(),query='DISTANCE')
        ao+=1/(1+hit*1.88)
        if d[1]>0:sky+=(hit>=(22.7-h)/d[1])*d[1]
    field[j].reshape(-1,2)[keep]=np.stack((ao/count,sky/(count*.25)),axis=1)
    samples+=len(ps)
    if j%24==0:print(j,samples)
pixels=np.empty((ny,nz,nx,3),'uint8')
pixels[:,:,:,0]=np.clip((gaussian_filter(field[...,0],.58)-.07)*314,0,255)
pixels[:,:,:,1]=np.clip(gaussian_filter(field[...,1],2.1)*255,0,255)
pixels[:,:,:,2]=pixels[:,:,:,1]
atlas=pixels.reshape(12,16,nz,nx,3).transpose(0,2,1,3,4).reshape(12*nz,16*nx,3)
Image.fromarray(atlas).save(root/'library-light.webp',quality=97,method=4)
print(samples,'probes')
