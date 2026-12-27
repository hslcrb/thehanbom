"""Prepare a portable, sunlit Blender scene from the current source model.

Run in Blender after model generation, e.g.
blender -b tools/Hanbom.blend -t 4 --python-exit-code 1 -P tools/render_scene.py
The web runtime places its own sun and cameras. This never modifies GLBs.
"""
import json
from pathlib import Path
from math import cos, radians, sin, tan
import bpy
from mathutils import Vector

poses = {
    'Hanbom': ((-26,-114,31),(0,-12,8),37),
    'Stadium': ((188,-279,245),(0,0,14),28),
    'CityHall': ((-84,-110,45),(-3,10,14),34.6),
    'Gwonseon': ((-7,-191,54),(15,-42,10),32),
    'Bus88': ((10.2,11.6,4.2),(0,.6,1.49),37),
    'Hwaseo': ((-225,-315,94),(0,0,60),31),
    'Tapdong': ((-17,13,74),(-21,-134,9),27),
    'Station': ((277,322,182),(-15,15,10),31),
    'Palace': ((260,-108,172),(-8,13,4),26),
    'Paldalmun': ((23,-94,29),(0,-5,7),40),
    'Changnyong': ((23,-40,19),(0,-4,5.1),44),
}
scene = bpy.context.scene
src = bpy.data.filepath
eye, target, lens = poses[Path(src).stem]
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=48
scene.cycles.use_denoising=False
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.render.filepath='//'+Path(src).stem+'.png'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.6

if scene.world is None:
    scene.world=bpy.data.worlds.new('Suwon')
world=scene.world
world.use_nodes=True
nodes=world.node_tree.nodes
sky=nodes.get('Suwon sky') or nodes.new('ShaderNodeTexSky')
sky.name='Suwon sky'
sky.sky_type='NISHITA'
sky.sun_disc=False
sky.sun_elevation=radians(36)
sky.sun_rotation=radians(60)
sky.air_density=1.0
sky.dust_density=1.6
background=next(n for n in nodes if n.type=='BACKGROUND')
# A neutral photographic backdrop keeps the empty space below the horizon
# from turning black. The sky still illuminates the original asset.
light=nodes.get('Camera ray') or nodes.new('ShaderNodeLightPath')
light.name='Camera ray'
mix=nodes.get('Backdrop') or nodes.new('ShaderNodeMixRGB')
mix.name='Backdrop'
mix.inputs[2].default_value=(.52,.665,.84,1)
world.node_tree.links.new(light.outputs['Is Camera Ray'],mix.inputs[0])
world.node_tree.links.new(sky.outputs[0],mix.inputs[1])
world.node_tree.links.new(mix.outputs[0],background.inputs['Color'])
background.inputs['Strength'].default_value=.32

def place(name,data,pos,aim):
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=pos
    obj.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return obj

if not scene.camera:
    scene.camera=place('Overview',bpy.data.cameras.new('Overview'),eye,target)
scene.camera.location=eye
scene.camera.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
scene.camera.data.lens=lens
scene.camera.data.clip_end=5000
if Path(src).stem=='Hanbom':
    import runpy
    helper=Path(__file__).with_name('frontage_export.py')
    if helper.is_file():
        runpy.run_path(str(helper))['build']()
    if 'Street panorama' not in scene.objects:
        place('Street panorama',bpy.data.cameras.new('Street panorama'),(18,-122,42),(17,-66,0)).data.lens=24
    if 'Bicycle shelter' not in scene.objects:
        place('Bicycle shelter',bpy.data.cameras.new('Bicycle shelter'),(38.8,-73.7,1.73),(44,-64.18,2.8)).data.lens=23
    if 'South entrance' not in scene.objects:
        place('South entrance',bpy.data.cameras.new('South entrance'),(3.6,-26.7,1.73),(0,0,9.39)).data.lens=20.76
    if 'Basketball court' not in scene.objects:
        place('Basketball court',bpy.data.cameras.new('Basketball court'),(34.74,-51,1.73),(24.74,-34,2.53)).data.lens=18.2
    if 'Webtoon entrance' not in scene.objects:
        place('Webtoon entrance',bpy.data.cameras.new('Webtoon entrance'),(48.22,.74,1.62),(40,.74,1.35)).data.lens=26
    if 'South deck' not in scene.objects:
        place('South deck',bpy.data.cameras.new('South deck'),(-2.3,-53,2.29),(0,0,8.8)).data.lens=17
    if 'East parking' not in scene.objects:
        place('East parking',bpy.data.cameras.new('East parking'),(46.21,-50.5,1.73),(42.43,-39.54,1.61)).data.lens=19
    # Broad ceiling fill for the covered parking camera. Keep the same sun
    # as the overview. The number of real fixtures is unknown.
    for j in range(3):
        name='Parking fill '+str(j+1)
        if name not in scene.objects:
            source=bpy.data.lights.new(name,'AREA')
            source.energy=105
            source.shape='RECTANGLE'
            source.size=10
            source.size_y=11.5
            source.color=(.89,.95,1)
            y=-20.5-j*12.7
            place(name,source,(45,y,3.05),(45,y,0))
    # Match the vertical FOV and pose in places.js, using Blender +Y for north.
    for ref_name,path in [('Aerial reference','school-camera.json'),
                          ('Field reference','front-camera.json'),
                          ('Assembly reference','assembly-camera.json'),
                          ('Gate reference','gate-camera.json'),
                          ('South reference','stage-camera.json'),
                          ('Southwest reference','southwest-camera.json'),
                          ('Court fence reference','fence-camera.json'),
                          ('Practice key reference','tiles-camera.json'),
                          ('West sideline reference','apron-camera.json')]:
        camera=scene.objects.get(ref_name)
        if not camera:
            camera=place(ref_name,bpy.data.cameras.new(ref_name),eye,target)
        settings=Path(__file__).resolve().parent.parent / path
        x,z,h,yaw,pitch,vertical=json.loads(settings.read_text())['pose']
        camera.location=(x,-z,h)
        camera.rotation_euler=Vector((-sin(yaw),cos(yaw),tan(pitch))).to_track_quat('-Z','Y').to_euler()
        camera.data.sensor_fit='VERTICAL'
        camera.data.sensor_height=24
        camera.data.lens=12/tan(radians(vertical/2))
if Path(src).stem in ('Tapdong','Hwaseo','Bus88') and 'Forecourts' not in scene.objects:
    # The embedded city uses terrain. Supply a ground plane for F12 renders
    # in the standalone file, below the parking stripes.
    bpy.ops.mesh.primitive_plane_add(size=2,location=(-22,-135,0))
    slab=bpy.context.object
    slab.name='Forecourts'
    slab.scale=(97,56,1)
    if Path(src).stem=='Hwaseo':
        slab.scale=(230,230,1)
        slab.location=(0,0,0)
    if Path(src).stem=='Bus88':
        slab.scale=(32,32,1)
        slab.location=(0,0,-.002)
    paving=bpy.data.materials.new('Paving')
    paving.use_nodes=True
    tree=paving.node_tree
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=600
    ramp=tree.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color=(.033,.035,.039,1)
    ramp.color_ramp.elements[1].color=(.155,.148,.14,1)
    tree.links.new(noise.outputs['Fac'],ramp.inputs['Fac'])
    tree.links.new(ramp.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
    slab.data.materials.append(paving)
if 'Afternoon' not in scene.objects:
    sun=bpy.data.lights.new('Afternoon','SUN')
    sun.energy=3.25
    sun.color=(1,.865,.74)
    sun.angle=radians(1.45)
    place('Afternoon',sun,(-108,-150,173),(0,0,0))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_end=5000
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='TEXTURE'
for image in bpy.data.images:
    if image.source=='FILE' and image.filepath and not image.packed_file:
        image.pack()
bpy.ops.wm.save_as_mainfile(filepath=src,compress=True)
