"""Sample the camera in Window.blend. The browser controls daylight and fabric."""
import bpy
from math import atan, degrees, pi
from pathlib import Path
from json import dumps

scene = bpy.context.scene
camera = scene.camera
assert camera.name == 'Window dolly' and camera.data.sensor_fit == 'VERTICAL'
assert scene.render.fps == 24 and (scene.frame_start, scene.frame_end) == (1, 577)
samples = []
# Evaluate only the animated channels. Do not update 25 desks or the shadow maps.
def channel(owner, path, index):
    return owner.animation_data.action.fcurves.find(path, index=index)

location = [channel(camera,'location',i) for i in range(3)]
pitch, yaw = (channel(camera,'rotation_euler',i) for i in (0,2))
lens = channel(camera.data,'lens',0)
for frame in range(1,578,4):
    x,y,z = (curve.evaluate(frame) for curve in location)
    angle = degrees(2*atan(.5*camera.data.sensor_height/lens.evaluate(frame)))
    sample = [x,-y,z,yaw.evaluate(frame),pitch.evaluate(frame)-pi/2,angle]
    samples.append(dumps([round(n,6) for n in sample]))
out = Path(__file__).resolve().parents[1]/'window-track.json'
out.write_text('[\n  '+',\n  '.join(samples)+'\n]\n')
print('Camera samples',len(samples))
