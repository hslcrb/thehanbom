"""Verify the saved scene. No network, linked files, render or JS required.

blender -b tools/Window.blend -t 3 --python-exit-code 1 -P tools/verify_window.py
"""
from math import atan, cos, degrees, sin
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

# Independent copy of the three outdoor camera controls in places.js.
# The public bundle can be opened and tested away from the web repository.
views = [
    (1,'study-window',(14.02,-6.72,11.47),.025,-.097,46),
    (169,'study-side',(17.79,-2.54,10.98),.80,-.094,55),
    (385,'study-desks',(11.62,-1.58,11.32),-.107,-.35,65),
]
s = bpy.context.scene
cam = s.camera
pane = s.objects['Exterior glass | two bays']
wall = s.objects['South facade | classroom wing']
cloth = sorted((o for o in s.objects if o.name.startswith('Curtain')),key=lambda o:o.location.x)


def near(a,b,tol=.0001):
    assert abs(a-b)<tol,(a,b)


def ray(origin,direction,length):
    ok,point,_,index,ob,_ = s.ray_cast(bpy.context.evaluated_depsgraph_get(),
                                         origin,direction,distance=length)
    if not ok:
        return None
    return point,ob,ob.data.materials[ob.data.polygons[index].material_index].name


def through(target,material):
    """The first intersection must be our glazing, the next a room surface."""
    eye = cam.matrix_world.translation
    target = Vector(target)
    p = world_to_camera_view(s,cam,target)
    assert 0<p.x<1 and 0<p.y<1 and p.z>0,(s.frame_current,target,p)
    d = (target-eye).normalized()
    first = ray(eye,d,(target-eye).length)
    assert first and first[1]==pane,(s.frame_current,target,first)
    start = first[0]+d*.001
    second = ray(start,d,(target-start).length+.025)
    assert second and second[2]==material,(s.frame_current,target,second)
    assert (second[0]-target).length<.025,(s.frame_current,target,second[0])


assert Path(bpy.data.filepath).stat().st_size<22*1024*1024
assert not bpy.data.libraries
assert 'School grounds' not in s.objects and 'Campus' not in bpy.data.meshes
assert sum(o.type=='CAMERA' for o in s.objects)==1
assert cam.name=='Window dolly' and cam.data.sensor_fit=='VERTICAL'
assert s.unit_settings.system=='METRIC' and s.unit_settings.scale_length==1
assert (s.frame_start,s.frame_end,s.render.fps)==(1,577,24)
assert not wall.hide_render and not pane.hide_render
assert {m.name for m in wall.data.materials}>={'Frame','Satin','Siding','Rose','Panel','Recess'}
assert len(wall.data.polygons)>1500 and wall.dimensions.y<11
images = [i for i in bpy.data.images if i.source=='FILE']
assert len(images)>=18
for image in images:
    assert image.packed_file and image.packed_file.size>0 and min(image.size)>0,image.name
for name in ['Hanbom Silver','Hanbom Long','RoomFabric','RoomTerrazzo']:
    assert name in bpy.data.images,name
root = s.objects['3F classroom | local origin']
assert (root.location-Vector((13.89,3.76,9.08))).length<.0001
seats = [o for o in s.objects if o.name.startswith('Seat ') and o.type=='EMPTY']
assert len(seats)==25 and all(o.parent==root for o in seats)
assert len(cloth)==4 and all(o.data.shape_keys is not None for o in cloth)
assert len(pane.data.polygons)==16
shader = pane.data.materials[0].node_tree
assert {'BSDF_TRANSPARENT','FRESNEL','MIX_SHADER'}<={n.type for n in shader.nodes}
assert all(abs(v.co.y+.1075)<.00001 for v in pane.data.vertices)
assert [(m.frame,m.name) for m in sorted(s.timeline_markers,key=lambda m:m.frame)]==[
    (f,label) for f,label,*_ in views]

# A physical test at the centres of the original eight panes and eight
# transoms, including the space formerly occupied by the dark Recess box.
s.frame_set(169)
north = Vector((0,1,0))
for face in pane.data.polygons:
    p = face.center
    first = ray(p-.5*north,north,.6)
    assert first and first[1]==pane,(p,first)
    assert ray(p+.001*north,north,.145) is None, p
for x in (11.575,16.205):
    for h in (10.02,10.89,11.43):
        trim = ray(Vector((x,-.49,h)),north,.44)
        assert trim and trim[1]==wall,(x,h,trim)
    other_floor = ray(Vector((x+.48,-.49,14.51)),north,.5)
    assert other_floor and other_floor[2] in ('Glass','Curtain'),other_floor
column = ray(Vector((13.97,-.49,10.63)),north,.49)
assert column and column[2]=='Siding',column

for f,name,eye,yaw,pitch,fov in views:
    s.frame_set(f)
    assert s.camera==cam and (cam.location-Vector(eye)).length<.0001
    forward = -cam.matrix_world.to_3x3().col[2]
    expected = Vector((-sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch)))
    assert (forward-expected).length<.00001,(name,forward)
    near(degrees(2*atan(cam.data.sensor_height/(2*cam.data.lens))),fov)
    # Different openings present these two fixed objects as the eye moves.
    through((9.327,4.8,10.74),'BoardChalk')
    through((16.41,3.76,9.81),'DeskTop')
    if name=='study-desks':
        through((11.93,1.04,9.81),'DeskTop')

# Detect lost keyframes, a fly-through of the wall, a static lamp or an
# accidental jump due to an old classroom cut marker.
prev = None
samples = []
for f in range(1,578):
    s.frame_set(f)
    eye = cam.matrix_world.translation.copy()
    aim = -cam.matrix_world.to_3x3().col[2]
    assert eye.y< -1.5 and 10.9<eye.z<11.6
    # Catch a cut-off facade or a gap below the oblique view. This also
    # guards the intermediate positions, not just the three still frames.
    if (f-1)%8==0:
        for corner in cam.data.view_frame(scene=s):
            d = (cam.matrix_world.to_3x3()@corner).normalized()
            assert ray(eye,d,60) is not None,('empty corner',f,d)
    if prev:
        assert (eye-prev[0]).length<.09 and (aim-prev[1]).length<.024,f
    prev = (eye,aim)
    samples.append([*(o.scale.x for o in cloth),
                    *(o.data.shape_keys.key_blocks['Hem movement'].value for o in cloth),
                    s.objects['Board wash'].data.energy,s.objects['Diffuser'].data.energy,
                    s.objects['Afternoon'].data.energy])
for i,values in enumerate(zip(*samples)):
    assert max(values)-min(values)>.18,i
    near(values[0],values[-1])
print('Window.blend verified:',len(seats),'seats,',len(images),'packed images,',
      len(pane.data.polygons),'clear panes,',len(samples),'camera poses')
