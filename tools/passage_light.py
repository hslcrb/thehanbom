"""Sparse probe bake in campus metres. Same dependencies as class_light.py."""
from pathlib import Path
from PIL import Image
import trimesh
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import numpy as np
from scipy.ndimage import gaussian_filter

root=Path(__file__).resolve().parents[1]/'public'
model=trimesh.load_scene(root/'passage.glb',process=False).to_mesh()
scene=EmbreeScene()
mesh=TriangleMesh(scene,model.vertices.astype('f'),model.faces.astype('i'))
print(len(model.faces),'triangles',flush=True)
# Store 160 horizontal slices. Skip the unoccupied wing volume below level 3.
nx,ny,nz=360,160,160
z,x=np.indices((nz,nx),dtype='f')
points=np.stack(((x+.5)*.08-5.12,x*0,(z+.5)*.08-11.60),axis=-1).reshape(-1,3)
field=np.zeros((ny,nz,nx),'f')
count=32
k=np.arange(count,dtype='f')
a=k*2.39996323
v=(k+.5)*2/count-1
r=np.sqrt(1-v*v)
directions=np.stack((np.cos(a)*r,v,np.sin(a)*r),axis=1)
samples=0
for j in range(ny):
    h=.32+(j+.5)*.08
    points[:,1]=h
    east=points[:,0]>4.96
    keep=~east|((points[:,2]<-7.22)&(h>=8.84))
    ps=points[keep]
    values=np.zeros(len(ps),'f')
    for d in directions:
        hit=scene.run(ps,np.broadcast_to(d,ps.shape).copy(),query='DISTANCE')
        values+=1/(1+hit*2.5)
    samples+=len(ps)
    field[j].ravel()[keep]=values/count
    if j%32==0:print(j,samples,flush=True)
blur=gaussian_filter(field,.55)
pixels=np.clip((blur-.08)*290,0,255).astype('uint8')
atlas=pixels.reshape(16,10,nz,nx).transpose(0,2,1,3).reshape(16*nz,10*nx)
Image.fromarray(atlas).save(root/'passage-light.webp',quality=97,method=5)
print(samples,'probes')
