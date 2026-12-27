"""blender -b --python-exit-code 1 -P tools/assemble_fortress.py
Read the local project or sibling unpacked downloads, write Hwaseong.blend
in the working directory. Keep source assets and existing outputs intact.
"""
import json
from math import cos, sin
from pathlib import Path

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
folder = here.parent.parent
out = Path.cwd()/'Hwaseong.blend'
if out.exists():
    raise FileExistsError('Choose an empty output directory. File exists: '+str(out))

bpy.ops.wm.open_mainfile(filepath=str(here/'Ramparts.blend'))
scene = bpy.context.scene
anchors = [o for o in scene.objects if o.get('Source scene')]
assert len(anchors) == 5
for anchor in anchors:
    name = anchor['Source scene']
    paths = [here/name, folder/'fortress-east-blender'/'tools'/name,
             folder/'hanbom-blender'/'tools'/name]
    src = next((p for p in paths if p.is_file()), None)
    if src is None:
        raise FileNotFoundError('Missing '+name+'. Extract the three archives side by side.')
    with bpy.data.libraries.load(str(src), link=False) as (objects, selected):
        selected.objects = objects.objects
    imported = bpy.data.collections.new(anchor.name+' · '+src.stem)
    scene.collection.children.link(imported)
    for obj in selected.objects:
        if not obj or obj.type!='MESH' or obj.name.startswith('Study ground'):
            continue
        imported.objects.link(obj)
        obj.parent = anchor
    assert len(imported.objects)
    anchor.show_name = False
    anchor.hide_set(True)
    print(anchor.name, len(imported.objects), 'mesh objects')

data = json.loads((here/'fortress-flight.json').read_text())
camera = bpy.data.objects.new('성곽 자동 조망',bpy.data.cameras.new('한 바퀴'))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.sensor_fit = 'VERTICAL'
camera.data.sensor_height = 24
camera.data.lens = 21.65
camera.data.clip_end = 14000
camera.rotation_mode = 'QUATERNION'
scene.render.fps = 24
scene.render.fps_base = 1
scene.frame_start = 1
scene.frame_end = 4*(len(data['keys'])-1)
previous = None
for i,(x,y,z,yaw,pitch) in enumerate(data['keys']):
    direction = Vector((-sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch)))
    rotation = direction.to_track_quat('-Z','Y')
    if previous and rotation.dot(previous)<0:
        rotation.negate()
    previous = rotation.copy()
    camera.location = (x,y,z)
    camera.rotation_quaternion = rotation
    for key in ('location','rotation_quaternion'):
        camera.keyframe_insert(data_path=key,frame=i*4+1)
for curve in camera.animation_data.action.fcurves:
    for key in curve.keyframe_points:
        key.interpolation = 'LINEAR'
for name,frame in data['chapters']:
    scene.timeline_markers.new(name, frame=frame)
scene.frame_set(1)
scene.render.filepath = '//Hwaseong-'
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
print('Saved',out,scene.frame_end,'frames')
