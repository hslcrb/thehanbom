"""Check baked keyframes and both cameras against the game trajectory.
blender -b tools/Commuter.blend --python-exit-code 1 -P tools/verify_departure.py
"""
from pathlib import Path
import json
import os
import subprocess
import bpy
from mathutils import Vector

script=Path(__file__).with_name('departure.mjs')
steps=json.loads(subprocess.check_output([os.getenv('NODE','node'),str(script)]))
scene=bpy.context.scene
assert scene.name=='01 · Suwon departure'
assert scene.frame_end==313 and scene.render.fps==steps['fps']==24
for source in bpy.data.scenes:
    assert source.camera and source.camera.type=='CAMERA'
    assert any(o.type=='LIGHT' and not o.hide_render for o in source.objects)
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE' and i.filepath)
cars=[scene.objects['Coach %02d'%(k+1)] for k in range(10)]
assert sum(o.name.startswith('Pantograph') for o in scene.objects)==4
for key in steps['frames']:
    scene.frame_set(key['frame'])
    for index,(car,(x,y,z,r)) in enumerate(zip(cars,key['cars'])):
        assert (car.location-Vector((x,y,z))).length<.0001
        assert abs(car.rotation_euler.z-r-(3.14159265 if index==9 else 0))<.00001
        leaves=[leaf for leaf in car.children if leaf.type=='MESH' and ('Left' in leaf.name or 'Right' in leaf.name)]
        assert len(leaves)==4
        for leaf in leaves:
            served=('Left' if index==9 else 'Right') in leaf.name
            amount=key['opening']*(.65 if 'Fore' in leaf.name else -.65)
            assert abs(leaf.location.y-(amount if served else 0))<.00001
    for name in ['SuwonSouth','SuwonNorth']:
        assert abs(scene.objects[name].location.length-.69*key['opening'])<.00015
print('Departure verified',len(steps['frames']),'keyframes on 10 cars, 40 leaf groups, two platform banks')
