"""Compose the station departure AFTER exporting the two vehicle prototypes.
Run on the freshly constructed vehicles from commuter.py, before saving.
"""
import json
import os
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector
import subprocess
import bpy

root=Path(__file__).resolve().parents[1]
station=root/'tools/Station.blend'
motion=json.loads(subprocess.check_output([os.getenv('NODE','node'),str(root/'tools/departure.mjs')]))
parts=bpy.context.scene
parts.name='02 · Vehicle studies'
ride=bpy.data.scenes.new('01 · Suwon departure')

def link(scene,obj):
    scene.collection.objects.link(obj)
    return obj

def camera(scene,name,eye,aim,lens,parent=None):
    obj=link(scene,bpy.data.objects.new(name,bpy.data.cameras.new(name)))
    obj.data.lens=lens
    obj.data.clip_end=3000
    obj.data.clip_start=.035
    obj.parent=parent
    obj.location=eye
    obj.rotation_euler=(Vector(aim)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    return obj

def setup(scene):
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.cycles.samples=48
    scene.cycles.max_bounces=5
    scene.cycles.transparent_max_bounces=10
    scene.cycles.use_denoising=False
    scene.render.resolution_percentage=100
    scene.render.resolution_x=1600
    scene.render.resolution_y=900
    scene.render.fps=motion['fps']
    scene.render.filepath='//frames/'+('departure-' if scene==ride else 'coach-')
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Pale afternoon')
    scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value=(.56,.68,.82,1)
    sky.inputs[1].default_value=1.18
    sun=bpy.data.lights.new('Late spring','SUN')
    sun.energy=3.1
    sun.color=(1,.87,.72)
    sun.angle=.037
    obj=link(scene,bpy.data.objects.new('Late spring',sun))
    obj.location=(-13,8,15)
    obj.rotation_euler=(Vector((0,0,0))-obj.location).to_track_quat('-Z','Y').to_euler()

setup(parts)
parts.camera=camera(parts,'Two coaches',(-15,21,6.6),(0,2,2.1),34)
camera(parts,'Saloon study',(0,-26.5,2.62),(0,-19,2.1),16)
setup(ride)
with bpy.data.libraries.load(str(station),link=False) as (source,dest):
    dest.objects=list(source.objects)
for obj in dest.objects:
    if obj.type=='MESH':link(ride,obj)

# Thin continuous contact wire over the collectors at station level.
curve=bpy.data.curves.new('Contact wire','CURVE')
curve.dimensions='3D'
curve.bevel_depth=.012
span=curve.splines.new('POLY')
span.points.add(len(motion['wire'])-1)
for point,xyz in zip(span.points,motion['wire']):point.co=(*xyz,1)
curve.materials.append(bpy.data.materials['Steel'])
link(ride,bpy.data.objects.new('Station contact',curve))

# Cloned transforms, shared meshes and materials. Each car pivots about
# the point midway between its two bogies, with the rear cab reversed.
cars=[]
leaves=[]
for i in range(10):
    name='Front' if i in (0,9) else 'Trailer'
    src=parts.objects[name]
    car=link(ride,src.copy())
    car.name='Coach %02d'%(i+1)
    cars.append(car)
    for child in src.children:
        if child.name=='Pantograph' and i not in (1,3,6,8):continue
        if child.name==('NorthID' if i==9 else 'SouthID'):continue
        node=link(ride,child.copy())
        node.parent=car
        if child.name=='SouthID':node.scale=(1,1,1)
        if ('Left' if i==9 else 'Right') in child.name:
            leaves.append((node,.65 if child.name.endswith('Fore') else -.65))
    if i==9:
        for index,slot in enumerate(car.material_slots):
            if slot.name not in ('Headlamp','Taillamp'):continue
            m=slot.material.copy()
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.6 if slot.name=='Taillamp' else 0
            slot.link='OBJECT'
            slot.material=m

s,c=sin(.456),cos(.456)
for step in motion['frames']:
    f=step['frame']
    for i,(x,y,z,yaw) in enumerate(step['cars']):
        car=cars[i]
        car.location=(x,y,z)
        car.rotation_euler.z=yaw+(pi if i==9 else 0)
        car.keyframe_insert('location',frame=f)
        car.keyframe_insert('rotation_euler',index=2,frame=f)
    if f>103:continue
    for door,scale in leaves:
        door.location.y=scale*step['opening']
        door.keyframe_insert('location',index=1,frame=f)
    for label,sign in [('SuwonSouth',1),('SuwonNorth',-1)]:
        panel=ride.objects[label]
        u=sign*.69*step['opening']
        v=-.0193*u
        panel.location=(s*u+c*v,-c*u+s*v,0)
        panel.keyframe_insert('location',frame=f)
for action in bpy.data.actions:
    for channel in action.fcurves:
        for key in channel.keyframe_points:key.interpolation='LINEAR'
ride.frame_end=motion['frames'][-1]['frame']
ride.timeline_markers.new('Boarding',frame=1)
ride.timeline_markers.new('Doors closing',frame=66)
ride.timeline_markers.new('Departure',frame=102)
ride.camera=camera(ride,'Front three-quarter',(-4.35,17.8,2.42),(0,7,1.95),34,cars[0])
camera(ride,'Drivers cab',(.30,8.48,2.74),(.30,11.9,2.155),16,cars[0])
camera(ride,'Coach 2',(.21,-6.71,2.67),(0,-1,2),16,cars[1])
camera(ride,'Right doorway',(.4,2.25,2.54),(2.0,2.35,2.44),17,cars[1])
def point(d,v,h):
    return (-s*d+c*v,c*d+s*v,h)
camera(ride,'P155 island platform',point(141.4,-25.94,3.19),point(145.4,-24.74,3.79),19)
bpy.context.window.scene=ride
ride.frame_set(1)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_end=3000
            space.camera=ride.camera
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='TEXTURE'
