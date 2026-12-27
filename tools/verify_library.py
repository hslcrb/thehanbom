"""Verify the packed library without rendering, network access, or writes.

blender -b tools/Library.blend -t 2 --python-exit-code 1 -P tools/verify_library.py
"""
import json
from math import cos, degrees, hypot, sin
from pathlib import Path
from statistics import median

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def read(name):
    root = Path(__file__).resolve().parent
    for folder in (root.parent, root):
        if (folder/name).is_file():
            return json.loads((folder/name).read_text(encoding='utf8'))
    raise FileNotFoundError(name)


def near(a, b, epsilon=.001):
    assert abs(a-b) < epsilon, (a, b)


def hit(start, direction, limit):
    """First solid surface, skipping the thin transparent guard glazing."""
    origin = start.copy()
    direction = direction.normalized()
    for _ in range(12):
        remaining = limit - (origin-start).length
        if remaining <= 0:
            break
        ok, p, _, index, ob, _ = scene.ray_cast(graph, origin, direction, distance=remaining)
        if not ok:
            return None
        mat = ob.data.materials[ob.data.polygons[index].material_index].name
        if 'Glass' not in mat:
            return p, mat
        origin = p + .0005*direction
    return None


def surface(x, y, height, expected):
    result = hit(Vector((x,y,height+.45)), Vector((0,0,-1)), .51)
    assert result and result[1] == expected, (x, y, height, expected, result)
    near(result[0].z, height, .002)


scene = bpy.context.scene
plan = read('library-reading.json')
reference = read('library-camera.json')
assert scene.unit_settings.system == 'METRIC'
near(scene.unit_settings.scale_length, 1)
assert (scene.frame_start, scene.frame_end, scene.render.fps) == (1, 480, 24)
assert scene.render.resolution_x*557 == scene.render.resolution_y*743
assert not bpy.data.libraries
images = [im for im in bpy.data.images if im.source == 'FILE']
assert len(images) >= 19
for im in images:
    assert im.packed_file and im.packed_file.size > 0 and min(im.size) > 0, im.name
for name in ('ShelfTitles.jpg', 'ShelfLetter.jpg', 'ReadingParquet.jpg', 'AtriumMarble.jpg'):
    assert bpy.data.images[name] in images
assert len([o for o in scene.objects if o.type == 'LIGHT' and o.data.energy > 0]) >= 3
assert len([o for o in scene.objects if o.name.startswith('Suspended globe ')]) == 14
stack = next(o for o in scene.objects if o.name.startswith('Shelf |'))
assert stack.type == 'MESH' and not stack.hide_render
near(stack.dimensions.z, 21.893)
assert 19 < stack.dimensions.x < 20 and 22 < stack.dimensions.y < 23
assert 0 < len(stack.data.loop_triangles) < 100000

# Compare by data name. The skylight mesh and the camera share a base name.
markers = sorted(scene.timeline_markers, key=lambda m: m.frame)
names = ('Gallery', 'Atrium', 'Skylight', 'Landing', 'Mezzanine')
assert len(markers) == len(names) == sum(o.type == 'CAMERA' for o in scene.objects)
for i, (marker, name) in enumerate(zip(markers, names)):
    cam = marker.camera
    assert marker.frame == 1+96*i and marker.name == name
    assert cam and cam.type == 'CAMERA' and cam.data.name == name and not cam.hide_render
    for frame in (marker.frame, marker.frame+95):
        scene.frame_set(frame)
        assert scene.camera == cam, (frame, name, scene.camera.name)
    graph = bpy.context.evaluated_depsgraph_get()
    near(cam.location.z, (12.81, 1.61, 1.61, 7.21, 18.41)[i])
    ahead = -cam.matrix_world.to_3x3().col[2]
    centre = hit(cam.location, ahead, cam.data.clip_end)
    assert centre and (centre[0]-cam.location).length > max(.25,cam.data.clip_start), name
scene.frame_set(1)
graph = bpy.context.evaluated_depsgraph_get()

# Read the geometry actually stored in the blend, including the six seats.
stairs = plan['stairs']
near(stairs['top'], 5.6)
near(stairs['run'], 11.2)
near(stairs['halfWidth'], 5.4)
surface(3.9, -.11, 0, 'ReadingParquet')
surface(3.9, sum(stairs['landing'])/2, stairs['top']/2, 'ReadingTile')
surface(3.9, stairs['run']+.4, stairs['top'], 'AtriumStone')
for floor in range(1, 4):
    surface(9.6, -13, floor*stairs['top'], 'AtriumStone')
    if floor >= 2:
        surface(1.04, 10, floor*stairs['top'], 'ShelfElm')
assert len(plan['seats']) == 6
for x,y,z,_ in plan['seats']:
    surface(x,y,z,'ReadingLeather')

# Photo registration uses web (east, south, height) metres. Validate the
# actual Blender camera rather than reusing the original fitting equations.
cam = scene.camera
x,south,z,yaw,pitch,fov = reference['pose']
assert (cam.location-Vector((x,-south,z))).length < .0001
want = Vector((-sin(yaw)*cos(pitch), cos(yaw)*cos(pitch), sin(pitch)))
assert (cam.matrix_world.to_3x3().col[2]+want).length < .0001
near(degrees(cam.data.angle_y), fov)
assert len(reference['points']) == len(reference['labels']) == 18
# The nominal corners sit on rail and timber centrelines. Verify that
# each mark also has physical geometry within the width of the trim.
geometry = [(ob.matrix_world.inverted(), BVHTree.FromObject(ob, graph))
            for ob in (scene.objects['Reading'],stack)]
errors, hidden = [], []
for label,(x,south,z,u,v) in zip(reference['labels'], reference['points']):
    target = Vector((x,-south,z))
    assert any(tree.find_nearest(inv @ target, .1)[0] is not None for inv,tree in geometry), label
    projected = world_to_camera_view(scene, cam, target)
    assert 0 <= projected.x <= 1 and 0 <= projected.y <= 1 and projected.z > 0, label
    errors.append(hypot(projected.x*743-u, (1-projected.y)*557-v))
    delta = target-cam.location
    front = hit(cam.location, delta, delta.length-.10)
    if front:
        hidden.append((label,front[1]))
assert median(errors) < 20 and max(errors) < 42, errors
print('Gallery projection at 743 x 557, median %.2f px, max %.2f px' % (median(errors),max(errors)))
print('Unobstructed marks', len(errors)-len(hidden), '/', len(errors), 'occlusions', hidden)
assert not hidden, hidden

# The five independent lamp marks are at the centres of the shades. A ray
# must meet the illuminated skin roughly one globe radius before the centre.
checks = reference['checks']
assert len(checks) == len(reference['verify']) == 5
lamp_errors = []
for label, (x,south,z,u,v) in zip(reference['verify'],checks):
    target = Vector((x,-south,z))
    projected = world_to_camera_view(scene, cam, target)
    assert 0 <= projected.x <= 1 and 0 <= projected.y <= 1 and projected.z > 0, label
    delta = target - cam.location
    front = hit(cam.location, delta, delta.length)
    assert front and front[1] == 'ReadingLight', (label, front)
    near((target-front[0]).length, .163, .011)
    lamp_errors.append(hypot(projected.x*743-u, (1-projected.y)*557-v))
print('Five lamp checks, median %.2f px, max %.2f px' % (median(lamp_errors),max(lamp_errors)))
print('Library verified:', len(markers), 'camera cuts,', scene.frame_end, 'frames,',
      len(images), 'packed images,', len(plan['seats']), 'seats')
