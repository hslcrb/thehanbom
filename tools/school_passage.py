"""Build the school walk after classroom.py. Use -- --web for only the hall GLB."""
from pathlib import Path
from math import pi
import json, sys, subprocess
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
bpy.ops.wm.read_factory_settings(use_empty=True)
import school_stairs, school_lobby, school_corridor, school_gallery
from school_profile import profile

scene=bpy.context.scene
scene.name='Hanbom school walk'
scene.unit_settings.system='METRIC'
school_corridor.build()
school_stairs.build()
school_lobby.build()
school_gallery.build()
for o in scene.objects:
    if o.type=='MESH' and o.data.validate():
        raise ValueError('Unexpected mesh repair: '+o.name)
(root/'public').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/passage.glb'),export_image_format='AUTO')

def place(name,data,point):
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=point
    return obj

def lights():
    scene.world=bpy.data.worlds.new('Sky')
    scene.world.use_nodes=True
    shader=scene.world.node_tree.nodes['Background']
    shader.inputs[0].default_value=(.66,.79,1,1)
    shader.inputs[1].default_value=.7
    for x,y,z,energy in [
          (-2.84,.85,3.822,48),(2.62,1.54,3.822,48),(0,3.58,4.778,51),
          (-1.1,3.04,8.24,24),(1.1,3.04,8.24,24),(0,9.26,6.65,30),
          (-1.1,3.04,11.86,24),(1.1,3.04,11.86,24),(0,9.26,12.08,48),
          (3.44,3.04,11.86,24),(3.48,5.76,11.86,25),(3.48,8.98,11.86,25),
          *[(4.63+(i+.5)*3.08666667,9.25,11.86,28) for i in range(6)]]:
        panel=bpy.data.lights.new('Hallway','AREA')
        panel.energy=energy
        panel.shape='RECTANGLE'
        panel.size,panel.size_y=1.12,.25
        panel.color=(.97,.98,1)
        place('Lamp',panel,(x,y,z))

def assemble():
    plan=json.loads((root/'classroom-plan.json').read_text())
    base=place('Classroom position',None,
               (plan['baysEast']*profile['bay'],plan['halfDepth'],
                profile['threshold']+profile['firstExtra']+plan['levelsUp']*profile['floor']))
    with bpy.data.libraries.load(str(root/'tools/Classroom.blend'),link=False) as (src,dst):
        dst.objects=list(src.objects)
    for item in dst.objects:
        if item.type=='CAMERA':continue
        scene.collection.objects.link(item)
        if not item.parent:item.parent=base
        if item.animation_data:item.animation_data_clear()
        if item.name.startswith('Curtain'):item.scale.x=.22
    lights()
    data=bpy.data.cameras.new('School walk')
    data.lens=19.5
    data.clip_start=.023
    cam=scene.camera=place('Visitor',data,(0,0,0))
    left,right=[scene.objects[n] for n in ('ClassDoorWest','ClassDoorEast')]
    frames=json.loads(subprocess.check_output(['node',str(root/'tools/school_route.mjs')]))
    for frame,x,y,z,yaw,pitch,u,v in frames:
        cam.location=(x,y,z)
        cam.rotation_euler=(pi/2+pitch,0,yaw)
        cam.keyframe_insert(data_path='location',frame=frame)
        cam.keyframe_insert(data_path='rotation_euler',frame=frame)
        for door,slide in [(left,u),(right,-v)]:
            door.location.x=slide*1.205
            door.keyframe_insert(data_path='location',index=0,frame=frame)
    for label,i in [('Foyer',1),('First ascent',176),('Gallery',668),('Hallway',836),('Front door',942),('Classroom',1011)]:
        scene.timeline_markers.new(label,frame=i)
    scene.render.fps=24
    scene.frame_end=frames[-1][0]
    scene.render.engine='CYCLES'
    scene.cycles.samples=64
    scene.cycles.use_denoising=False
    scene.render.resolution_x,scene.render.resolution_y=1600,900
    scene.render.resolution_percentage=100
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/Passage.blend'),compress=True)

if '--web' not in sys.argv:
    assemble()
