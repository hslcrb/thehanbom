"""Static, local visibility field for the web room, from its actual triangle mesh.
Requires numpy, scipy, trimesh, embreex, Pillow. No photographs or baked sunlight.
"""
import json
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
import trimesh
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'classroom-plan.json').read_text())
model=trimesh.load_scene(root/'public/classroom.glb',process=False)
parts=[]
for node in model.graph.nodes_geometry:
    matrix,key=model.graph[node]
    part=model.geometry[key].copy().apply_transform(matrix)
    material=part.visual.material.name
    if material.startswith('Desk'):
        for x in plan['rows']:
            for y in plan['columns']:
                parts.append(part.copy().apply_translation([x,0,-y]))
    elif not node.startswith('Curtain'):
        parts.append(part)
scene=EmbreeScene()
triangles=[TriangleMesh(scene,p.vertices.astype('f'),p.faces.astype('i')) for p in parts]
print(len(parts),'parts,',sum(len(p.faces) for p in parts),'triangles',flush=True)

# 80 horizontal slices split into ten columns of eight rows.
nx,ny,nz=240,80,192
z,x=np.indices((nz,nx),dtype='f')
points=np.stack(((x+.5)*.04-4.8,x*0,(z+.5)*.04-3.84),axis=-1).reshape(-1,3)
field=np.empty((ny,nz,nx),'f')
count=40
k=np.arange(count,dtype='f')
a=k*2.39996323
v=(k+.5)*2/count-1
r=np.sqrt(1-v*v)
directions=np.stack((np.cos(a)*r,v,np.sin(a)*r),axis=1)
for j in range(ny):
    points[:,1]=(j+.5)*.04-.1
    cells=field[j].ravel()
    cells[:]=0
    # A distance-weighted full sphere, sampled with a normal offset in the
    # fragment shader. Short-range shielding is independent of lights on/off.
    for d in directions:
        ray=np.broadcast_to(d,points.shape).copy()
        hit=scene.run(points,ray,query='DISTANCE')
        cells+=1/(1+hit*3.6)
    cells/=count
    if j%10==0:print(j,field[j].min(),field[j].max(),flush=True)
blur=gaussian_filter(field,.62)
out=np.clip((blur-.08)*290,0,255).astype('uint8')
pixels=out.reshape(8,10,nz,nx).transpose(0,2,1,3).reshape(8*nz,10*nx)
Image.fromarray(pixels).save(root/'public/class-light.webp',quality=96,method=5)
