"""Bake local diffuse sky visibility from campus.glb after the Blender export.

Requires NumPy, scipy, trimesh, embreex and Pillow. This is independent of the
clock and sun. Coordinates are GLB metres, +X east and +Z south on campus.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
import trimesh
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

root=Path(__file__).resolve().parent.parent/'public'
mesh=trimesh.load_scene(root/'campus.glb',process=False).to_mesh()
scene=EmbreeScene()
tri=TriangleMesh(scene,mesh.vertices.astype('f'),mesh.faces.astype('i'))


def distance(points,rays):
    return scene.run(np.ascontiguousarray(points,dtype='f'),
                     np.ascontiguousarray(rays,dtype='f'),query='DISTANCE')


def visibility(layer,h,metres,base,axis,sign,limit):
    # First find the visible surface below or above a standing pedestrian.
    v,u=np.indices((h,1536),dtype='f')
    origins=np.empty((h,1536,3),'f')
    origins[:,:,0]=base[0]+(u+.5)*metres/1536
    origins[:,:,axis]=base[1]
    origins[:,:,3-axis]=base[2]+(v+.5)*metres/1536
    origins=origins.reshape(-1,3)
    pole=np.zeros_like(origins)
    pole[:,axis]=sign
    depths=distance(origins,-pole)
    valid=(depths>0)&(depths<limit)
    origins=origins[valid]-pole[valid]*(depths[valid,None]-.024)
    print(layer,len(origins),'probes',flush=True)

    # Cosine-weighted, stratified samples. Rotate per probe to suppress bands.
    count=64
    rng=np.random.default_rng(981)
    result=np.ones((h*1536,),'f')
    samples=np.zeros(len(origins),'f')
    for first in range(0,len(origins),8192):
        ps=origins[first:first+8192]
        n=len(ps)
        k=np.arange(count,dtype='f')[None,:]
        r=(k+rng.random((n,1),dtype='f'))/count
        t=k*2.39996323+rng.random((n,1),dtype='f')*np.pi*2
        rays=np.empty((n,count,3),'f')
        rays[:,:,axis]=sign*np.sqrt(1-r)
        rays[:,:,0]=np.cos(t)*np.sqrt(r)
        rays[:,:,3-axis]=np.sin(t)*np.sqrt(r)
        ds=distance(np.repeat(ps,count,axis=0),rays.reshape(-1,3)).reshape(n,count)
        # Full attenuation at a joint. Far geometry is left to the sky model.
        samples[first:first+n]=1-np.mean(np.exp(-np.minimum(ds,100)/6.),axis=1)
    result[valid]=samples
    return gaussian_filter(result.reshape(h,1536),.78)


# Sample the floor, soffits and the school facade from the outside. Matching
# UVs are defined in occlusion.js. Mask other geometry in the renderer.
floor=visibility('floor',960,128,(-66,1.38,-8),1,1,1.54)
soffit=visibility('soffit',768,128,(-66,1.52,-4),1,-1,6.0)
front=visibility('south',320,96,(-48,1.24,0),2,1,1.52)
for tile in (floor,soffit,front):
    print('sky fraction',np.percentile(tile,[0,10,50,90,100]),flush=True)
packed=np.clip(np.rint(np.vstack((floor,soffit,front))*255),0,255).astype('uint8')
Image.fromarray(packed).save(root/'campus-light.webp',quality=91,method=6)
