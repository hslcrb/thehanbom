"""An exterior dolly past the two classroom windows.

HOME=/tmp/dev blender -b tools/Classroom.blend -t 3 --python-exit-code 1 -P tools/school_window.py
The only output is tools/Window.blend. All geometry is in campus metres.
"""
import json
from math import cos, pi, radians, sin, tan
from pathlib import Path
import re

import bpy
from mathutils import Vector

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
scene = bpy.context.scene
bay_profile = json.loads((ROOT/'school-profile.json').read_text())
room = json.loads((ROOT/'classroom-plan.json').read_text())
bay = bay_profile['bay']
floor = bay_profile['floor']
origin = Vector((bay*room['baysEast'], room['halfDepth'],
                 bay_profile['threshold']+bay_profile['firstExtra']+room['levelsUp']*floor))
depth = float(re.search(r'\bglassDepth\s*=\s*([.\d]+)',
                        (ROOT/'window-view.js').read_text()).group(1))
last = 577
stops = [(1,'study-window'),(169,'study-side'),(385,'study-desks')]


def read_camera(slug):
    # Read only the numeric campusView arguments. No JS runtime is needed.
    source = (ROOT/'places.js').read_text(encoding='utf8')
    match = re.search(r"['\"]"+re.escape(slug)+r"['\"]\s*,\s*campusView\(([^)]+)\)"
                      r"\s*,\s*null\s*,\s*([.\d]+)", source)
    if not match:
        raise ValueError('Missing exterior view '+slug)
    a,b,z,yaw,pitch = map(float,match[1].split(','))
    return a,b,z,yaw,pitch,float(match[2])


def prepare():
    if Path(bpy.data.filepath).name != 'Classroom.blend':
        raise ValueError('Start with tools/Classroom.blend')
    bpy.context.preferences.filepaths.save_version = 0
    scene.name = 'Hanbom | Through the windows'
    scene.timeline_markers.clear()
    scene.camera = None
    for ob in list(scene.objects):
        if ob.type=='CAMERA' or ob.name=='School grounds':
            bpy.data.objects.remove(ob,do_unlink=True)
        elif ob.name.startswith('Curtain'):
            ob.animation_data_clear()
    bpy.data.orphans_purge(do_recursive=True)
    # Preserve all of the original seat instances and their local geometry.
    anchor = bpy.data.objects.new('3F classroom | local origin',None)
    for ob in list(scene.objects):
        if ob.parent is None:
            ob.parent = anchor
    scene.collection.objects.link(anchor)
    anchor.location = origin
    anchor.empty_display_size = .27
    scene.unit_settings.system = 'METRIC'
    scene.frame_start, scene.frame_end, scene.render.fps = 1,last,24
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 56
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .038
    scene.render.resolution_x,scene.render.resolution_y = 1440,960
    scene.render.resolution_percentage = 100
    scene.render.filepath = '//window-frames/'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .05
    # The stand-alone file must also F12-render on Linux builds without
    # OpenImageDenoise. A light bilateral pass keeps the mullions sharp.
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    image = tree.nodes.new('CompositorNodeRLayers')
    image.location = (-650,160)
    guide = tree.nodes.new('CompositorNodeBlur')
    guide.label = 'Edge guide only'
    guide.location = (-390,-20)
    guide.filter_type = 'GAUSS'
    guide.size_x = guide.size_y = 2
    bilateral = tree.nodes.new('CompositorNodeBilateralblur')
    bilateral.iterations = 2
    bilateral.sigma_space = 1.55
    bilateral.sigma_color = .16
    bilateral.location = (-120,160)
    result = tree.nodes.new('CompositorNodeComposite')
    result.location = (180,160)
    tree.links.new(image.outputs['Image'],guide.inputs['Image'])
    tree.links.new(guide.outputs[0],bilateral.inputs[1])
    tree.links.new(image.outputs['Image'],bilateral.inputs[0])
    tree.links.new(bilateral.outputs[0],result.inputs['Image'])


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


def pane_shader():
    # A single architectural pane, with an unbent, tinted view through it.
    # Reflection strengthens toward grazing angles. Shadow rays can still
    # reach the classroom without triggering refractive caustics.
    m = bpy.data.materials.new('Clear glazing | 3F')
    m.diffuse_color = (.74,.88,.91,.1)
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    def node(kind,x,y):
        n = tree.nodes.new('ShaderNode'+kind)
        n.location = (x,y)
        return n
    glass = node('BsdfTransparent',-310,0)
    glass.inputs['Color'].default_value = (.68,.806,.837,1)
    sheen = node('BsdfAnisotropic',-310,-155)
    sheen.inputs['Roughness'].default_value = .085
    fresnel = node('Fresnel',-530,195)
    fresnel.inputs['IOR'].default_value = 1.49
    reduce = node('Math',-310,195)
    reduce.operation = 'MULTIPLY'
    reduce.inputs[1].default_value = .88
    mix = node('MixShader',20,130)
    out = node('OutputMaterial',240,130)
    for output,socket in [(fresnel.outputs[0],reduce.inputs[0]),
                          (reduce.outputs[0],mix.inputs[0]),
                          (glass.outputs[0],mix.inputs[1]),
                          (sheen.outputs[0],mix.inputs[2]),
                          (mix.outputs[0],out.inputs['Surface'])]:
        tree.links.new(output,socket)
    return m


def south_wall():
    """Extract only the south-facing school skin, including rollover trims.

    All source UV loops and material slots used by the cut are preserved.
    No 3D boolean operation is performed on the original campus mesh.
    """
    with bpy.data.libraries.load(str(TOOLS/'Hanbom.blend'),link=False) as (catalog,dst):
        dst.meshes = ['Campus']
        # The clock face and pivot are detached from the school mesh.
        dst.objects = [n for n in catalog.objects if n.startswith('Cylinder')
                       or n in ('HourHand','MinuteHand')]
    src = dst.meshes[0]
    uv = src.uv_layers.active.data
    slots = list(src.materials)
    group = collection('Exterior | south elevation')
    verts,faces,mats,coords,windows = [],[],[],[],[]
    used, remap = {}, {}
    cx,_,h = origin
    removed_back = 0
    # The exposed panel skin ends at depth .05. The core behind the entire
    # building has its front at Y=0 and must never be copied into the room.
    keep = {'Rose','Siding','Panel','Metal','Frame','Satin','Stainless',
            'Recess','Glass','Curtain'}
    for p in src.polygons:
        mat = slots[p.material_index]
        name = mat.name.split('.')[0]
        x,y,z = p.center
        # The grazing board shot just catches a corner of the entrance
        # canopy. Include its nearby landing and dial, never the schoolyard.
        wall = name in keep and -.45<y<-.002 and 0<z<19.8 and -4*bay<x<5*bay
        porch = abs(x)<6.83 and -10.3<y<-.002 and 0<z<6.43
        dial = name=='Dark' and -.78<y<-.70 and abs(x)<.61 and 12<z<13.6
        if not (wall or porch or dial):
            continue
        points = [src.vertices[j].co[:] for j in p.vertices]
        if any(q[1]>-.001 or q[1]<-10.55 or not -4*bay-.05<q[0]<5*bay+.05
               for q in points):
            continue
        target = abs(x-cx)<bay and h+.89<z<h+2.76
        if target and name in ('Glass','Curtain'):
            # Exactly one exterior sheet per sash, including the top light.
            if p.normal.y<-.999:
                if any(abs(q[1]+depth)>.0001 for q in points):
                    raise ValueError('Glass depth no longer matches window-view.js')
                windows.append(points)
            continue
        # Remove the opaque backing box only. The dark seals and vent
        # throats in school_sashes.py also use Recess, at greater depths.
        if target and name=='Recess' and y>-.07:
            removed_back += 1
            continue
        indices = []
        for j in p.vertices:
            if j not in remap:
                remap[j] = len(verts)
                verts.append(src.vertices[j].co[:])
            indices.append(remap[j])
        faces.append(indices)
        coords.extend(uv[j].uv[:] for j in p.loop_indices)
        mats.append(used.setdefault(mat,len(used)))
    if len(windows)!=16 or removed_back!=12:
        raise ValueError(f'Unexpected casing geometry: {len(windows)} panes, {removed_back} backing faces')
    mesh = bpy.data.meshes.new('Classroom | original campus frontage')
    mesh.from_pydata(verts,[],faces)
    for mat in used:
        mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index',mats)
    mesh.uv_layers.new(name='Campus UV').data.foreach_set('uv',[x for pair in coords for x in pair])
    mesh.update()
    if mesh.validate(verbose=True):
        raise ValueError('Invalid trimmed facade')
    facade = bpy.data.objects.new('South facade | classroom wing',mesh)
    group.objects.link(facade)
    for ob in dst.objects:
        x,y,z = ob.location
        if abs(x)<.1 and -1<y<-.5 and 12<z<13.6:
            group.objects.link(ob)
    bpy.data.meshes.remove(src)
    bpy.data.orphans_purge(do_recursive=True)

    panes = bpy.data.meshes.new('16 glazing sheets')
    panes.from_pydata([q for pts in windows for q in pts],[],
                      [range(i,i+4) for i in range(0,len(windows)*4,4)])
    panes.materials.append(pane_shader())
    panes.update()
    glazing = bpy.data.objects.new('Exterior glass | two bays',panes)
    # The solid workbench ignores shader transparency. Leave the outlines
    # visible there; the same sheets are fully shaded in Cycles.
    glazing.display_type = 'WIRE'
    group.objects.link(glazing)


def key(item,field,frame,value):
    setattr(item,field,value)
    item.keyframe_insert(data_path=field,frame=frame)


def camera():
    """One rail, three exact presets, and a slow return to the start."""
    data = bpy.data.cameras.new('Window dolly')
    data.sensor_fit = 'VERTICAL'
    data.sensor_height = 24
    data.clip_start, data.clip_end = .035,160
    cam = bpy.data.objects.new('Window dolly',data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    poses = {f:read_camera(slug) for f,slug in stops}
    for f,slug in stops:
        scene.timeline_markers.new(slug,frame=f)
    poses[last] = poses[1]
    # Pull out slightly when moving past the central pier. Keep the optical
    # axis on the eastern or western opening for most of the crossing.
    poses[84] = (16.26,4.9,11.26,.48,-.122,49.5)
    poses[264] = (14.55,3.95,11.34,.393,-.177,54)
    poses[313] = (12.67,2.94,11.26,.084,-.236,59.5)
    poses[496] = (12.42,4.42,11.53,-.111,-.205,52)
    for f,(x,b,z,yaw,pitch,vfov) in sorted(poses.items()):
        key(cam,'location',f,(x,-b,z))
        key(cam,'rotation_euler',f,(pi/2+pitch,0,yaw))
        key(data,'lens',f,12/tan(radians(vfov/2)))
    # Default Bezier tangents can overshoot a preset at extrema. Clamped
    # handles also prevent a lens snap when the camera reverses direction.
    for owner in (cam,data):
        for curve in owner.animation_data.action.fcurves:
            for k in curve.keyframe_points:
                k.interpolation = 'BEZIER'
                k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
            curve.update()


def dress():
    # The pleats hang from the top track. Move the rail hooks along X
    # and flex the fabric toward the room more near the free hem.
    curtains = sorted((o for o in scene.objects if o.name.startswith('Curtain')),
                      key=lambda ob:ob.location.x)
    for i,ob in enumerate(curtains):
        ob.shape_key_add(name='Hanging')
        gust = ob.shape_key_add(name='Hem movement')
        gust.slider_min = -1
        for v in gust.data:
            x,y,z = v.co
            fall = min(1,max(0,-z/1.89))**1.7
            v.co.y += fall*(.012+.003*cos(6*x+2*z))
            v.co.z += fall*.006*sin(8*x+i)
        for k in range(25):
            key(gust,'value',1+k*24,.77*sin(k*pi/3+.7*i)+.17*cos(k*pi/2.4+i))
        wide = [.56,.71,.62,.47][i]
        open_side = [.28,.26,.145,.17][i]
        open_desk = [.14,.17,.23,.22][i]
        for f,value in [(1,wide),(19+i*4,wide),(106+4*i,open_side),(193,open_side),
                        (304+6*i,open_desk),(414,open_desk),(560-4*i,wide),(last,wide)]:
            ob.scale.x = value
            ob.keyframe_insert(data_path='scale',index=0,frame=f)


def lights():
    # A gradual field-to-sky colour change in the pane reflections. No
    # photographic background or second copy of the campus is required.
    tree = scene.world.node_tree
    background = tree.nodes['Background']
    coordinates = tree.nodes.new('ShaderNodeTexCoord')
    coordinates.location = (-890,220)
    separate = tree.nodes.new('ShaderNodeSeparateXYZ')
    separate.location = (-690,220)
    remap = tree.nodes.new('ShaderNodeMapRange')
    remap.location = (-480,220)
    remap.inputs['From Min'].default_value = -.31
    remap.inputs['From Max'].default_value = .55
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    ramp.location = (-250,220)
    stops = ramp.color_ramp.elements
    stops[0].color = (.38,.43,.35,1)
    stops[1].color = (.52,.71,1,1)
    stops.new(.31).color = (.37,.5,.53,1)
    stops.new(.425).color = (.89,.955,1,1)
    ramp.color_ramp.interpolation = 'EASE'
    tree.links.new(coordinates.outputs['Generated'],separate.inputs[0])
    tree.links.new(separate.outputs['Z'],remap.inputs[0])
    tree.links.new(remap.outputs[0],ramp.inputs[0])
    tree.links.new(ramp.outputs[0],background.inputs['Color'])
    # Dimmable existing fixtures. Material emission and the matching
    # rectangular lights follow one track, without a second set of lamps.
    lamps = [o.data for o in scene.objects if o.type=='LIGHT' and o.name.startswith('Diffuser')]
    board = scene.objects['Board wash'].data
    sun = scene.objects['Afternoon'].data
    sun.angle = .094
    emission = [bpy.data.materials[name].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
                for name in ('RoomLight','BoardLight')]
    for f,sunlight,room_light,board_light in [
        (1,2.5,.26,.21),(30,2.5,.26,.21),(73,2.27,1,.85),
        (136,1.93,1,1),(214,1.8,1,1),(379,1.48,1,.78),
        (465,2.01,1,.78),(542,2.5,.26,.21),(last,2.5,.26,.21)]:
        key(sun,'energy',f,sunlight)
        key(board,'energy',f,board_light*32)
        for light in lamps:
            key(light,'energy',f,room_light*29)
        for socket,power in zip(emission,(room_light*3.3,board_light*3.0)):
            key(socket,'default_value',f,power)


def save():
    scene.frame_set(1)
    bpy.context.view_layer.update()
    for ob in list(bpy.context.selected_objects):
        ob.select_set(False)
    bpy.context.view_layer.objects.active = scene.camera
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective = 'CAMERA'
                area.spaces.active.overlay.show_overlays = False
                area.spaces.active.shading.color_type = 'MATERIAL'
    bpy.data.orphans_purge(do_recursive=True)
    for im in bpy.data.images:
        if im.source=='FILE' and not im.packed_file:
            im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(TOOLS/'Window.blend'),compress=True)


prepare()
south_wall()
camera()
dress()
lights()
save()
