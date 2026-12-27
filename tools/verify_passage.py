"""Open a packed Passage.blend and compare the camera and both doors to the web walk."""
from math import cos, sin
from pathlib import Path
import bpy, json, subprocess

s=bpy.context.scene
assert s.render.fps==24 and s.frame_start==1 and s.frame_end==1033
assert s.camera.name=='Visitor'
assert s.objects['School grounds'].type=='MESH'
assert len([o for o in s.objects if o.type=='EMPTY' and o.name.startswith('Seat ')])==25
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE' and i.filepath)
assert len([i for i in bpy.data.images if i.packed_file])>25
path=Path(__file__).with_name('school_route.mjs')
frames=json.loads(subprocess.check_output(['node',str(path)]))
assert len(frames)==517
for f,x,y,z,yaw,pitch,u,v in frames:
    s.frame_set(f)
    cam=s.camera
    assert max(abs(val-ref) for val,ref in zip(cam.location,(x,y,z)))<1e-5
    forward=cam.matrix_world.to_3x3().col[2]*-1
    want=(-sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch))
    assert max(abs(val-ref) for val,ref in zip(forward,want))<1e-5
    assert abs(s.objects['ClassDoorWest'].location.x-1.205*u)<1e-5
    assert abs(s.objects['ClassDoorEast'].location.x+1.205*v)<1e-5
assert max(row[-2] for row in frames)==1 and all(row[-1]==0 for row in frames)
print('School walk verified',len(frames),'keyframes,',len(bpy.data.images),'images')
