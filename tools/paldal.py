"""Run from project root with blender -b -t 4 -P tools/paldal.py."""
import bpy
import numpy as np
import os
from math import cos, sin, pi, sqrt

bpy.ops.wm.read_factory_settings(use_empty=True)
import sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
from gate_style import (material, materials, masonry, palette, verts, faces, ids, uv,
                        face, box, beam, roof, portal, parapet, roundel, panel, hall)


portal(0,32,12.4,7.6,2.65,2.85,'granite')
box('trim',0,0,7.6,32.5,12.75,.17)
box('granite',0,0,7.74,31.8,12.16,.04)
for s in (-1,1):
    # Full-height flank, stepped approach from the north.
    box('granite',s*21.25,-3.46,-.48,10.5,5.48,8.08)
    box('trim',s*21.25,-3.46,7.6,10.66,5.68,.17)
    for i in range(30):
        x=s*(16+.35*(i+.5))
        box('granite',x,2.76,-.4,.35,7,8.17-.254*(i+1))
    beam('trim',(s*16,6.23,7.89),(s*26.5,6.23,.25),.24,4)
    parapet(0,s*6.03,7.76,53 if s<0 else 32,34 if s<0 else 21)
    for x in (-9,-6,6,9):
        box('trim',x,s*6.35,6.56,.46,.68,.4)
    for j in range(6):
        x=s*(15+j*2)
        beam('wood',(x,-5.8,8.1),(x,-5.8,11.05),.043)
        face('red',[(x,-5.8,10.89),(x+.22,-5.76,10.3),(x+.25,-5.75,9.3),(x,-5.8,9.56)])


# The rotary island is centred south of the inner gate. Its stone walk follows
# the outside of the barbican, and radial lights face the walls.
material('walk','ffffff',masonry('Paving',(159,152,133),15,22,.043,.57))
grass=bpy.data.images.load(os.path.abspath('public/grass_path_2.jpg'))
grass.pack()
material('lawn','ffffff',grass)
palette[:] = materials


def flat(m,points):
    face(m,points)
    uv[-len(points):]=[(x/9,y/9) for x,y,z in points]


def disk(x,y,r,h,m):
    for i in range(96):
        a=i*pi/48
        flat(m,[(x+r*cos(a),y+r*sin(a),h),(x+r*cos(a+pi/48),y+r*sin(a+pi/48),h),(x,y,h)])


disk(0,-5,29.6,.06,'lawn')
disk(0,-7.42,15.97,.094,'walk')
for i in range(96):
    a,b=i*pi/48,(i+1)*pi/48
    def point(t,r,h):
        return r*cos(t),-5+r*sin(t),h
    face('veil',[point(a,29.7,-.45),point(b,29.7,-.45),point(b,29.7,.092),point(a,29.7,.092)])
    flat('walk',[point(a,29.7,.092),point(b,29.7,.092),point(b,28,.092),point(a,28,.092)])
    if i%4==0 and abs(cos(a))>.15:
        x,y,z=point(a,27,.088)
        box('dark',x,y,z,.4,.35,.26)
        box('trim',x,y,z+.26,.37,.32,.038)
    if sin(a)<0:
        flat('walk',[(r*cos(t),-7.42+r*sin(t),.09) for t,r in [(a,22),(b,22),(b,19.3),(a,19.3)]])

flat('walk',[(-3.1,-34.25,.11),(3.1,-34.25,.11),(3.1,24.3,.11),(-3.1,24.3,.11)])
flat('walk',[(-23.9,6,.083),(23.9,6,.083),(22.6,9,.083),(-22.6,9,.083)])
for s in (-1,1):
    # The upper wall returns along the landing of each stair.
    box('bricks',s*21.2,-1,7.73,10.45,.53,1.06)
    box('veil',s*21.2,-1,8.79,10.52,.61,.1)
    box('bricks',s*26.26,-3.5,7.73,.5,5.22,1.06)
    box('veil',s*26.26,-3.5,8.79,.61,5.61,.1)
    box('bricks',s*15.7,2.61,7.73,.53,7.18,1.06)
    box('veil',s*15.7,2.61,8.79,.61,7.18,.10)
    for j in range(6):
        x=s*(17+j*1.59)
        panel('black',x,-.724,8.18,.25,.31)
    # Open hinged wooden doors, with iron fittings on the inside faces.
    box('red',s*2.55,.23,.12,.23,2.57,4.22)
    for j in range(7):
        box('black',s*2.425,.23,.43+j*.57,.048,2.56,.093)
        for k in range(5):
            box('gold',s*2.396,-.8+k*.5,.453+j*.57,.046,.052,.046)
    box('wood',s*2.43,0,.12,.22,.32,4.94)
    # Contrasting lintel over the opening.
    box('emerald',0,s*2.1,4.53,4.18,.3,.58)
    for j in range(7):
        roundel((j-3)*.56,s*2.26,4.815,.242,s)
    # Under the vault, repeated outlines suggest painted wood bands.
    for j in range(22):
        a,b=pi*j/22,pi*(j+1)/22
        face(['emerald','indigo','red','turquoise','gold'][j%5],
             [(2.6*cos(t),s*y,2.85+2.6*sin(t)) for t,y in [(a,4.3),(b,4.3),(b,4.6),(a,4.6)]])


# Stylized lotus and cloud motifs over the passage. The historical dragon
# mural is not copied. A dark ceiling board spans the two painted lintels.
box('emerald',0,0,5,3.17,4.22,.11)
for s in (-1,1):
    box('red',1.55*s,0,4.93,.1,4.22,.13)
    box('gold',1.42*s,0,4.981,.06,4.22,.03)
    for i in range(5):
        x,y=1.14*s,.76*(i-2)
        for j in range(4):
            a=j*pi/2
            face('turquoise',[(x+.16*cos(a+t),y+.16*sin(a+t),4.977) for t in [0,pi/2]]+
                 [(x+.36*cos(a+pi/4),y+.36*sin(a+pi/4),4.977)])
for tier in range(5):
    r0,r1=1.08-.18*tier,.91-.18*tier
    for i in range(16):
        a=i*pi/8
        def petal(t,r):
            return r*cos(t),1.65*r*sin(t),4.965-.004*tier
        face(['gold','indigo','turquoise','red','ivory'][tier],
             [petal(a,r1-.072),petal(a+.19,r0),petal(a+.39,r1-.072),petal(a+.19,r1-.19)])
for s in (-1,1):
    # Outer double doors are held open to allow free navigation.
    box('plum',s*2.31,-26.17,.1,.14,2.45,4.17)
    for i in range(8):
        box('red',s*2.22,-27.23+i*.30,.1,.04,.29,4.12)
    for j in range(6):
        box('dark',s*2.19,-26.17,.46+j*.65,.035,2.35,.096)
        for i in range(5):
            box('gold',s*2.16,-27.12+i*.47,.483+j*.65,.052,.058,.052)


# A projecting semicircular barbican and a smaller gatehouse.
portal(-26.35,10,5.4,6.58,2.42,2.82,'bricks')
parapet(0,-28.7,6.58,10,7)
for s in (-1,1):
    for i in range(64):
        a,b=i*1.328/64,(i+1)*1.328/64
        def at(t,r,h):
            return s*r*cos(t),-7.42-r*sin(t),h
        for r in (16,20):
            def course(m,z,h,rad=r):
                face(m,[at(a,rad,z),at(b,rad,z),at(b,rad,h),at(a,rad,h)],r*a,z)
            course('bricks',-.22,6.08)
            course('granite',-.25,.64,r+(.055 if r>18 else -.055))
        face('bricks',[at(a,16,6.08),at(b,16,6.08),at(b,20,6.08),at(a,20,6.08)])
        if i%4!=0:
            for r in (19.32,20):
                course('bricks',6.08,6.98,r)
                course('veil',6.96,7.05,r+.035)
            face('veil',[at(a,19.3,7.05),at(b,19.3,7.05),at(b,20,7.05),at(a,20,7.05)])
        if i%10==3:
            face('dark',[at(a,20.02,2.6),at(a+.011,20.02,2.6),at(a+.011,20.02,5.43),at(a,20.02,5.43)])
        if i%4==2:
            face('dark',[at(a,20.02,6.26),at(a+.011,20.02,6.26),at(a+.011,20.02,6.61),at(a,20.02,6.61)])
        if i%12==1:
            bottom=at(a,19.04,6.03)
            top=at(a,19.04,9.21)
            beam('wood',bottom,top,.046)
            x,y,z=top
            face('red',[(x,y,z),(x+.39,y+.35,z-.62),(x+.12,y+.18,z-1.51),(x,y,z-1.18)])
    box('bricks',s*18,-6.9,0,4,1.1,6.12)
    box('bricks',s*5.35,-25.19,0,1.28,3.12,6.11)


hall(0,7.74,10.85,4.39,3.7,5,False)
roof(0,11.47,13.65,6.32,7.42,2.93,.98)
hall(0,12.39,9.68,3.38,3.72,5,True)
roof(0,16.12,12.76,5.74,7.20,3.36,1.09)
hall(-26.35,6.57,3.81,1.44,2.61,3,False)
roof(-26.35,9.35,5.18,3,2.39,1.57,.51)

# Paldalmun reads right to left.
for s in (-1,1):
    box('gold',0,s*4.63,14.16,4.57,.2,1.39)
    box('black',0,s*4.67,14.21,4.44,.23,1.29)
    font=bpy.data.curves.new('Inscription','FONT')
    font.body='門 達 八'
    font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
    font.align_x='CENTER'
    font.size=1.43
    font.extrude=.012
    obj=bpy.data.objects.new('Plaque',font)
    bpy.context.collection.objects.link(obj)
    obj.location=(0,s*4.81,14.48)
    obj.rotation_euler=(pi/2,0,0 if s<0 else pi)
    obj.data.materials.append(materials['ivory'])
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)

mesh=bpy.data.meshes.new('Paldalmun')
mesh.from_pydata(verts,[],faces)
for mat in materials.values():
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',ids)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Paldalmun',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Paldalmun.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/paldal.glb'),export_image_format='JPEG',export_jpeg_quality=86)
