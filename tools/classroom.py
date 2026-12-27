"""Build the classroom. Launch Blender with --python-exit-code 1 -P tools/classroom.py."""
from pathlib import Path
import sys
from math import pi
import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
bpy.ops.wm.read_factory_settings(use_empty=True)
import class_shell
import class_board
import class_rear
import pupil_desk
from school_profile import profile

plan = class_shell.plan
scene = bpy.context.scene
scene.name = 'Hanbom classroom study'
scene.unit_settings.system = 'METRIC'
class_shell.build()
class_board.build()
class_rear.build()
desk = pupil_desk.build()
# WebGL instances this single prototype at the positions in classroom-plan.json.
(root/'public').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/classroom.glb'),export_image_format='AUTO')

def copy_tree(obj):
    dup = obj.copy()
    scene.collection.objects.link(dup)
    for child in obj.children:
        copy_tree(child).parent = dup
    return dup

for i,(x,y) in enumerate((x,y) for x in plan['rows'] for y in plan['columns']):
    item = desk if i==0 else copy_tree(desk)
    item.name = 'Seat %02d'%(i+1)
    item.location = (x,y,0)

# In the authoring scene include the schoolyard outside the windows. Remove
# only the north slice of a private copy, preserving the original campus.
campus = root/'tools/Hanbom.blend'
if campus.exists():
    with bpy.data.libraries.load(str(campus),link=False) as (src,dst):
        dst.meshes = ['Campus']
    mesh = dst.meshes[0]
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
                           plane_co=(0,-.44,0),plane_no=(0,1,0),clear_outer=True)
    bm.to_mesh(mesh)
    bm.free()
    yard = bpy.data.objects.new('School grounds',mesh)
    yard.location = (-profile['bay']*plan['baysEast'],-plan['halfDepth'],
                     -(profile['threshold']+profile['firstExtra']+profile['floor']*plan['levelsUp']))
    scene.collection.objects.link(yard)

def place(name,data,point,at):
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location = point
    obj.rotation_euler = (Vector(at)-Vector(point)).to_track_quat('-Z','Y').to_euler()
    return obj

scene.world = bpy.data.worlds.new('Daylight')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.61,.78,1,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .68
sun = bpy.data.lights.new('Afternoon','SUN')
sun.energy = 3.3
sun.angle = .023
sun.color = (1,.88,.69)
place('Afternoon',sun,(-3,-4,5),(0,0,0))
for x in class_shell.lamp_rows:
    for y in class_shell.lamp_columns:
        panel = bpy.data.lights.new('Diffuser','AREA')
        panel.energy = 28
        panel.shape = 'RECTANGLE'
        panel.size, panel.size_y = 1.47,.26
        panel.color = (.925,.96,1)
        place('Diffuser',panel,(x,y,2.896),(x,y,0))
wash = bpy.data.lights.new('Board wash','AREA')
wash.shape = 'RECTANGLE'
wash.energy,wash.size,wash.size_y = 27,.14,3.68
place('Board wash',wash,(-4.02,0,2.732),(-4.56,0,1.55))

# Camera cuts avoid ever interpolating through a desk or the lectern.
for frame,label,eye,target,lens in [
 (1,'Rear aisle',(3.63,2.08,1.55),(-3.8,-1,1.11),22),
 (73,'Centre seat',(.753,0,1.19),(-4.56,0,1.22),23),
 (145,'South window',(1.88,-3.33,1.68),(4.22,-15,-.29),21),
 (217,'Lectern',(-3.92,-.25,1.62),(3.9,-.19,.86),23)]:
    camera = bpy.data.cameras.new(label)
    camera.lens = lens
    camera.clip_start = .03
    view = place(label,camera,eye,target)
    scene.timeline_markers.new(label,frame=frame).camera = view
    if frame==1: scene.camera = view

for obj in list(scene.objects):
    if obj.name.startswith('Curtain'):
        for frame,value in [(19,.22),(68,.99),(88,.99),(136,.22)]:
            obj.scale.x = value
            obj.keyframe_insert(data_path='scale',index=0,frame=frame)
scene.frame_end = 288
scene.render.fps = 24
scene.render.engine = 'CYCLES'
scene.cycles.samples = 40
scene.cycles.use_denoising = False
scene.render.resolution_x,scene.render.resolution_y = 1600,900
scene.render.resolution_percentage = 100
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/Classroom.blend'),compress=True)
