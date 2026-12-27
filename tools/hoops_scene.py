"""Blender 4.3.2. Run from the repository root, after generating Hanbom.blend.
blender -b -t 4 --python-exit-code 1 -P tools/hoops_scene.py
Only the resulting Hoops.blend is needed for playback and rendering.
"""
import math
from math import sin, cos, pi, radians
import os, json, subprocess
from pathlib import Path
import struct, tempfile, zlib

import bpy
import bmesh
import numpy as np
from mathutils import Quaternion, Vector

tools=Path(__file__).resolve().parent
motion=json.loads(subprocess.check_output([os.environ.get('NODE','node'),str(tools/'hoops_motion.mjs')]))
radius=motion['radius']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='Hanbom · Three shots'
scene.frame_start=1
scene.frame_end=motion['shots'][-1]['cuts'][-1][0]
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.max_bounces=4
scene.cycles.transparent_max_bounces=8
scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.fps=motion['fps']
scene.render.use_motion_blur=True
scene.render.motion_blur_shutter=.235
# Take the shutter interval on the current side of a hard edit.
scene.render.motion_blur_position='START'
scene.render.image_settings.file_format='PNG'
scene.render.filepath='//frames/hoops-'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.31

def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

school=collection('01 · Hanbom High School')
play=collection('02 · Ball and nets')
lenses=collection('03 · Camera coverage')
lights=collection('04 · Late afternoon')

def obj(group,name,data):
    o=bpy.data.objects.new(name,data)
    group.objects.link(o)
    return o

# Append the original school, including its packed maps. No external library.
with bpy.data.libraries.load(str(tools/'Hanbom.blend'),link=False) as (src,dest):
    dest.objects=list(src.objects)
for o in dest.objects:
    if o.type=='MESH':school.objects.link(o)
    elif o.type=='LIGHT' and o.data.type=='AREA':lights.objects.link(o)
    else:bpy.data.objects.remove(o,do_unlink=True)

# The game represents each net with 72 straight cords. Remove just those
# triangles from the appended copy to avoid double nets during the shots.
court=school.objects['Hanbom']
mesh=court.data
slot=mesh.materials.find('CourtLine')
bm=bmesh.new()
bm.from_mesh(mesh)
for shot in motion['shots']:
    x,y,z=shot['hoop']
    def cord(point):
        a,b,h=point
        return z-.43<h<z+.012 and (a-x)**2+(b-y)**2<.231**2
    faces=[f for f in bm.faces if f.material_index==slot and all(cord(v.co) for v in f.verts)]
    if len(faces)!=216:raise ValueError(f'Unexpected net topology at {shot["name"]}: {len(faces)}')
    bmesh.ops.delete(bm,geom=faces,context='FACES')
bm.to_mesh(mesh)
bm.free()
mesh.update()

# Neutral sky and a soft-edged warm sun from the open end of the pitch.
scene.world=bpy.data.worlds.new('Afternoon sky')
scene.world.use_nodes=True
world=scene.world.node_tree
sky=world.nodes.new('ShaderNodeTexSky')
sky.sky_type='NISHITA'
sky.sun_disc=False
sky.sun_elevation=radians(32)
sky.sun_rotation=radians(228)
sky.air_density=1.02
sky.dust_density=1.3
sky.altitude=40
background=world.nodes['Background']
background.inputs['Strength'].default_value=.36
world.links.new(sky.outputs[0],background.inputs['Color'])
sun=obj(lights,'Sun across the pitch',bpy.data.lights.new('Soft sun','SUN'))
sun.data.energy=4.15
sun.data.angle=radians(1.18)
sun.data.color=(1,.859,.71)
sun.location=(-86,-62,76)
sun.rotation_euler=(Vector((24,-27,0))-sun.location).to_track_quat('-Z','Y').to_euler()

# Eight leather panels. Two intersecting great circles and a pair of bowed
# channels. Approximate distance to either curved groove using its tangent
# gradient on the sphere. All distances here are in metres.
def channels(x,y,z):
    height=np.abs(z)-.419-.548*x*x
    deriv=np.sqrt(np.maximum(.01,1+1.096**2*x*x-(np.abs(z)-1.096*x*x)**2))
    curved=np.abs(height)/deriv
    return np.minimum(np.minimum(np.abs(x),np.abs(z)),curved)*radius

def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)

def chunk(name,data):
    return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))

def surface_map():
    # Build a cylindrical data map with equal physical spacing along each
    # latitude. Offsetting adjacent rows yields rounded, close-packed pebbles.
    # The channels carry panel coverage, grain relief and dye variation.
    w,h=2048,1024
    rng=np.random.default_rng(9517)
    rows=171
    step=pi/rows
    dx=step*radius*2/math.sqrt(3)
    lat=(np.arange(rows)+.5)*step-pi/2
    counts=np.maximum(1,np.round(2*pi*radius*np.cos(lat)/dx)).astype(int)
    shift=rng.uniform(0,.15,rows)+.5*(np.arange(rows)%2)
    grain=rng.normal(.5,.105,(rows,counts.max()))
    u=(np.arange(w)+.5)/w
    # Blender's generated UV sphere starts at a pole-dependent meridian.
    # Geometry below uses the very same parametrisation as this texture.
    longitude=2*pi*u
    data=bytearray()
    valve=np.array([.415,-.877,.24])
    valve=valve/np.linalg.norm(valve)
    for j in range(h):
        latitude=pi/2-pi*(j+.5)/h
        row=rows-1-int((j+.5)/h*rows)
        d2=np.full(w,4.)
        dye=np.zeros(w)
        for k in range(max(0,row-1),min(row+2,rows)):
            a=u*counts[k]+shift[k]
            i=np.rint(a).astype(int)
            d=(a-i)**2+((latitude-lat[k])*radius/dx)**2
            dye=np.where(d<d2,grain[k,i%counts[k]],dye)
            d2=np.minimum(d,d2)
        x,y,z=np.cos(longitude)*cos(latitude),np.sin(longitude)*cos(latitude),sin(latitude)
        gap=channels(x,y,z)
        inlet=np.sqrt((x-valve[0])**2+(y-valve[1])**2+(z-valve[2])**2)*radius
        panel=smooth((gap-.0025)/.0008)*smooth((inlet-.004)/.00048)
        pebbles=smooth((.538-np.sqrt(d2))/.36)
        height=panel*(.28+.71*pebbles)+(.18+.055*pebbles)*(1-panel)
        height=np.where(inlet<.0037,.39*smooth((inlet-.0005)/.0007),height)
        color=.31+.2*pebbles+.41*dye
        color*=.94+.06*smooth((gap-.003)/.0018)
        data.extend(b'\0')
        data.extend(np.clip(np.stack((panel,height,color),axis=-1)*255,0,255).astype('uint8').tobytes())
    header=struct.pack('>IIBBBBB',w,h,8,2,0,0,0)
    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory)/'Orange hide.png'
        path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)+chunk(b'IDAT',zlib.compress(data,8))+chunk(b'IEND',b''))
        img=bpy.data.images.load(str(path))
        img.name='Basketball | seams · pebble height · dye'
        img.colorspace_settings.name='Non-Color'
        img.pack()
    return img

def ball_material():
    mat=bpy.data.materials.new('Embossed orange hide and recessed rubber')
    mat.diffuse_color=(.63,.128,.022,1)
    mat.use_nodes=True
    tree=mat.node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.location=(660,140)
    tree.nodes.get('Material Output').location=(960,140)
    shader.inputs['Roughness'].default_value=.465
    shader.inputs['Coat Weight'].default_value=.105
    shader.inputs['Coat Roughness'].default_value=.42
    def node(typ,x,y,name):
        n=tree.nodes.new(typ)
        n.location=(x,y)
        n.label=name
        return n
    source=node('ShaderNodeTexImage',-1100,150,'Panel mask · grain · dye')
    source.image=surface_map()
    source.interpolation='Linear'
    data=node('ShaderNodeSeparateXYZ',-754,118,'Surface data')
    tree.links.new(source.outputs['Color'],data.inputs[0])
    palette=node('ShaderNodeMixRGB',-482,363,'Burnt orange leather')
    palette.inputs[1].default_value=(.195,.028,.006,1)
    palette.inputs[2].default_value=(.85,.198,.039,1)
    tree.links.new(data.outputs['Z'],palette.inputs[0])
    dye=node('ShaderNodeTexNoise',-510,66,'Mottling')
    dye.inputs['Scale'].default_value=7.5
    dye.inputs['Detail'].default_value=5
    stain=node('ShaderNodeMixRGB',-182,363,'Wear')
    stain.blend_type='MULTIPLY'
    stain.inputs[0].default_value=.33
    tree.links.new(palette.outputs[0],stain.inputs[1])
    tree.links.new(dye.outputs['Fac'],stain.inputs[2])
    seam=node('ShaderNodeMixRGB',139,292,'Rubber channels')
    seam.inputs[1].default_value=(.009,.006,.004,1)
    tree.links.new(data.outputs[0],seam.inputs[0])
    tree.links.new(stain.outputs[0],seam.inputs[2])
    tree.links.new(seam.outputs[0],shader.inputs['Base Color'])
    relief=node('ShaderNodeBump',171,-146,'Embossed pebbles')
    relief.inputs['Strength'].default_value=.89
    relief.inputs['Distance'].default_value=.00056
    tree.links.new(data.outputs['Y'],relief.inputs['Height'])
    tree.links.new(relief.outputs[0],shader.inputs['Normal'])
    return mat

def make_ball():
    # A real groove profile catches grazing light and breaks the silhouette.
    n,m=352,176
    v,u=np.meshgrid(np.arange(1,m)/m,np.arange(n)/n,indexing='ij')
    lat=pi*(v-.5)
    lon=2*pi*u
    x,y,z=np.cos(lon)*np.cos(lat),np.sin(lon)*np.cos(lat),np.sin(lat)
    r=radius-.00157*(1-smooth((channels(x,y,z)-.0018)/.003))
    vertices=np.vstack((np.column_stack([(a*r).ravel() for a in [x,y,z]]),[(0,0,-radius+.00157),(0,0,radius-.00157)]))
    faces=[]
    uv=[]
    pole=(m-1)*n
    for j in range(m):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            s=i/n;t=(i+1)/n
            if j==0:
                faces.append((pole,b,a))
                uv.extend([((s+t)*.5,0),(t,1/m),(s,1/m)])
            elif j==m-1:
                faces.append((a-n,b-n,pole+1))
                uv.extend([(s,j/m),(t,j/m),((s+t)*.5,1)])
            else:
                faces.append((a-n,b-n,b,a))
                uv.extend([(s,j/m),(t,j/m),(t,(j+1)/m),(s,(j+1)/m)])
    mesh=bpy.data.meshes.new('Eight panels · 240 mm')
    mesh.from_pydata(vertices.tolist(),[],faces)
    mesh.uv_layers.new().data.foreach_set('uv',np.array(uv,dtype=np.float32).ravel())
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=np.bool_))
    mesh.update()
    leather=ball_material()
    mesh.materials.append(leather)
    # Also show the channel design when inspecting the .blend in solid
    # mode. Both slots share the same packed maps for seamless F12 output.
    rubber=leather.copy()
    rubber.name='Recessed rubber · channel faces'
    rubber.diffuse_color=(.008,.005,.004,1)
    mesh.materials.append(rubber)
    centres=np.empty((len(faces),3),dtype=np.float32)
    mesh.polygons.foreach_get('center',centres.ravel())
    gaps=channels(*(centres/np.linalg.norm(centres,axis=1)[:,None]).T)
    mesh.polygons.foreach_set('material_index',(gaps<.00286).astype('int32'))
    mesh.update()
    ball=obj(play,'Basketball',mesh)
    ball.rotation_mode='QUATERNION'
    return ball

ball=make_ball()

def frame_of(shot,tick):
    for (f,a),(g,b) in zip(shot['cuts'],shot['cuts'][1:]):
        if tick<=b:return f+(g-f)*(tick-a)/(b-a)
    return shot['cuts'][-1][0]

def tick_of(shot,frame):
    for (a,u),(b,v) in zip(shot['cuts'],shot['cuts'][1:]):
        if frame<=b:return u+(v-u)*(frame-a)/(b-a)
    return len(shot['samples'])-1

def at(shot,frame):
    t=max(0,tick_of(shot,frame))
    i=min(len(shot['samples'])-2,int(t))
    return Vector(shot['samples'][i][:3]).lerp(Vector(shot['samples'][i+1][:3]),t-i)

def bake_transforms(target,poses,breaks):
    target.animation_data_create()
    act=bpy.data.actions.new(target.name+' · baked')
    target.animation_data.action=act
    target.rotation_mode='QUATERNION'
    for path,n,start in [('location',3,1),('rotation_quaternion',4,4)]:
        for k in range(n):
            channel=act.fcurves.new(path,index=k)
            channel.keyframe_points.add(len(poses))
            channel.keyframe_points.foreach_set('co',np.float32([(p[0],p[start+k]) for p in poses]).ravel())
            for key in channel.keyframe_points:
                key.interpolation='CONSTANT' if key.co[0] in breaks else 'LINEAR'
            channel.update()

# The time warp only changes playback. Keep the positional and rotational
# samples at 480 Hz, with a discontinuity between independent attempts.
poses=[]
for n,shot in enumerate(motion['shots']):
    q=Quaternion(Vector((.21,.64,.47)).normalized(),.61+n*.275)
    for i,sample in enumerate(shot['samples']):
        if i:
            w=Vector(shot['samples'][i-1][3:])
            if w.length>1e-8:q=Quaternion(w.normalized(),w.length/motion['hz'])@q
            q.normalize()
        poses.append((frame_of(shot,i),*sample[:3],*q))
    for name,tick in shot['events'].items():
        scene.timeline_markers.new(shot['name']+' · '+name,frame=round(frame_of(shot,tick)))
bake_transforms(ball,poses,{s['cuts'][-1][0] for s in motion['shots']})
ball['radius_m']=radius
ball['simulation_hz']=motion['hz']
ball['shot_stations']=[s['index'] for s in motion['shots']]

# Offsets from each rim in Blender space, metres east, north and up.
# The camera, moving target and net all follow the same hoop from the game.
# A None focus keeps the opening macro centred on the ball.
cuts=[
 # label · start offset · end offset · focus offset · follow · lens · f-stop
 ('01 Leather', (0.4, -5.15, -0.847), (0.96, -4.99, 0.153), None, 1, 48, 5.6),
 ('02 Rise', (-3.7, -7.14, -0.587), (-4.34, -6.1, 0.003), (0, -1.42, -0.077), 0.37, 36, 6.3),
 ('03 North rim', (2.1, -1.25, 0.123), (2.36, -0.78, -0.027), (0, -0.05, -0.042), 0.54, 41, 8),
 ('04 Rebound', (-2.77, -1.75, -2.667), (-2.22, -2.44, -2.547), (0, -0.93, -2.197), 0.5, 32, 6),
 ('05 South key', (5.02, 4.1, 6.523), (4.34, 1.32, 5.803), (0, 1.71, -0.897), 0.47, 27, 8),
 ('06 Off the glass', (-2.27, 0.9, 1.113), (-2.53, 0.78, 0.493), (0, 0.0, 0.123), 0.64, 42, 8),
 ('07 Baseline', (2.4, -0.91, -2.567), (2.68, -1.78, -2.537), (0, -0.74, -2.027), 0.56, 31, 7.1),
 ('08 Practice apron', (-9.07, -9.78, 4.203), (-5.92, -8.6, 3.433), (-2.78, 0.64, -0.327), 0.26, 30, 8),
 ('09 East rim', (-1.51, -2.76, -0.587), (-0.69, -2.82, -1.087), (-0.21, 0.04, 0.153), 0.61, 39, 6.3),
 ('10 Return', (-3.32, -1.48, -2.517), (-2.39, -1.16, -1.267), (-0.48, 0.23, -1.797), 0.72, 35, 6.3),
]

def camera(number,shot,first,last):
    name,start,end,focus,weight,mm,f=cuts[number]
    rim=Vector(shot['hoop'])
    start=rim+Vector(start)
    end=rim+Vector(end)
    if focus is not None:focus=rim+Vector(focus)
    cam=obj(lenses,name,bpy.data.cameras.new(name))
    cam.data.lens=mm
    cam.data.clip_start=.025
    cam.data.clip_end=500
    cam.data.dof.use_dof=True
    cam.data.dof.aperture_blades=9
    cam.data.dof.aperture_fstop=f
    cam.data.dof.focus_object=ball
    frames=[]
    lastq=None
    for frame in range(first,last+1):
        u=(frame-first)/(last-first)
        pos=start.lerp(end,u)
        p=at(shot,frame)
        if focus is not None:target=focus.lerp(p,weight)
        else:target=p+Vector((.024,.02,.028))
        q=(target-pos).to_track_quat('-Z','Y')
        if lastq and q.dot(lastq)<0:q.negate()
        lastq=q
        frames.append((frame,*pos,*q))
    bake_transforms(cam,frames,set())
    scene.timeline_markers.new(name,frame=first).camera=cam
    if not number:scene.camera=cam

number=0
for shot in motion['shots']:
    for k,((f,_),(g,_)) in enumerate(zip(shot['cuts'],shot['cuts'][1:])):
        camera(number,shot,f,g if k==len(shot['cuts'])-2 else g-1)
        number+=1

# Four staggered rings of knots, matching basketball.py. Upper knots are
# pinned. Length constraints carry impulses from one cord into the next.
def cloth(shot):
    center=Vector(shot['hoop'])
    rest=[]
    links=[]
    for row,r in enumerate([.222,.158,.139,.143]):
        for i in range(12):
            a=(i+row*.5)*pi/6
            rest.append(Vector((r*cos(a),-r*sin(a),-row*.14)))
            if row:
                for j in (i,(i+1)%12):links.append(((row-1)*12+j,row*12+i))
    edges=[(i,j,(rest[i]-rest[j]).length) for i,j in links]
    settling=[(i,i//12*12+(i+1)%12) for i in range(12,48)]
    braces=[(i,j,(rest[i]-rest[j]).length) for i,j in settling]

    # Each thread is a closed six-sided sweep. A stable radial reference
    # keeps its orientation continuous through the scoring animation.
    faces=[]
    def geometry(nodes,create=False):
        points=[]
        for i,j in links:
            p,q=nodes[i],nodes[j]
            axis=(q-p).normalized()
            radial=Vector((rest[i].x,rest[i].y,0))
            across=axis.cross(radial).normalized()
            pole=axis.cross(across)
            base=len(points)
            for k in range(6):
                offset=(cos(k*pi/3)*across+sin(k*pi/3)*pole)*.0047
                points.extend((p+offset,q+offset))
                if create:
                    a=base+2*k;b=base+2*((k+1)%6)
                    faces.append((a,b,b+1,a+1))
        for p in nodes:
            base=len(points)
            for delta in [(0,0,.008),(0,0,-.008),(.007,0,0),(0,.007,0),(-.007,0,0),(0,-.007,0)]:
                points.append(p+Vector(delta))
            if create:
                for k in range(4):
                    x=base+2+k;y=base+2+(k+1)%4
                    faces.extend(((base,x,y),(base+1,y,x)))
        return points

    name=shot['name']+' net'
    data=bpy.data.meshes.new(name)
    data.from_pydata(geometry(rest,True),[],faces)
    data.materials.append(bpy.data.materials['CourtLine'])
    data.update()
    net=obj(play,name,data)
    net.location=center
    net.shape_key_add(name='Tied')
    nodes=[p.copy() for p in rest]
    previous=nodes.copy()
    peak=shot['events']['basket']
    start=int(frame_of(shot,peak-60))
    end=shot['cuts'][-1][0]
    tick0=int(tick_of(shot,start))
    for frame in range(start,end+1):
        until=round(tick_of(shot,frame))
        for tick in range(tick0+1,until+1):
            sphere=Vector(shot['samples'][tick][:3])-center
            for i in range(12,48):
                p=nodes[i]
                delta=(p-previous[i])*.985+(rest[i]-p)*.00032
                previous[i]=p.copy()
                nodes[i]=p+delta
            for _ in range(3):
                for group,stiffness in [(edges,.79),(braces,.14)]:
                    for i,j,d in group:
                        delta=nodes[i]-nodes[j]
                        h=delta.length
                        if h<1e-7:continue
                        delta*=stiffness*(1-d/h)
                        if i>=12:
                            delta*=.5
                            nodes[i]-=delta
                        nodes[j]+=delta
                if -.63<sphere.z<.14:
                    for i in range(12,48):
                        delta=nodes[i]-sphere
                        if delta.length_squared<.129**2:
                            nodes[i]=sphere+delta.normalized()*.129
                    # A straight segment between two valid knots can still
                    # cut the ball. Resolve its own closest point as well.
                    for i,j,_length in edges:
                        v=nodes[j]-nodes[i]
                        a=nodes[i]-sphere
                        t=-a.dot(v)/max(1e-10,v.length_squared)
                        if t<=0 or t>=1:continue
                        delta=a+v*t
                        dist=delta.length
                        if 1e-7<dist<.125:
                            w=1-t if i>=12 else 0
                            move=delta*((.125-dist)/(dist*max(.1,w*w+t*t)))
                            nodes[i]+=w*move
                            nodes[j]+=t*move
        tick0=until
        if max((a-b).length for a,b in zip(nodes,rest))<.0002:continue
        key=net.shape_key_add(name='Contact %03d'%frame,from_mix=False)
        key.data.foreach_set('co',np.float32(geometry(nodes)).ravel())
        for j,value in [(-1,0),(0,1),(1,0)]:
            key.value=value
            key.keyframe_insert('value',frame=frame+j)
    action=data.shape_keys.animation_data.action
    for channel in action.fcurves:
        for key in channel.keyframe_points:key.interpolation='LINEAR'
    print(name,len(data.shape_keys.key_blocks),'shapes')

for shot in motion['shots']:cloth(shot)

scene.frame_set(1)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_end=500
            space.clip_start=.025
            space.camera=scene.camera
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
            space.shading.cavity_type='BOTH'
            space.shading.show_object_outline=False
            space.shading.show_shadows=True
for image in bpy.data.images:
    if image.source=='FILE' and image.filepath and not image.packed_file:image.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(tools/'Hoops.blend'),compress=True)
