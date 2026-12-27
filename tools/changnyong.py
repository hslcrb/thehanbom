"""Build Changnyongmun, Suwon. Blender x is north, -y is east. See docs/changnyong.md."""
import json
import os
import sys
from math import pi, cos, sin
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
from gate_style import (materials, material, masonry, palette, verts, faces, ids, uv,
                        face, beam, box, portal, parapet, roundel, roof)

material('pavers','ffffff',masonry('Stone path',(153,143,125),18,15,.115,.47))
material('grey','ffffff',masonry('Ash grey',(135,136,132),23,27,.14,1.37))
material('blue','224894')
palette[:]=materials
portal(0,16.8,11.04,5.58,2.07,2.26,'granite')
box('trim',0,0,5.58,17,11.3,.15)
box('pavers',0,0,5.73,16.82,11,.08)
box('pavers',0,.4,.018,5.6,24.9,.064)
box('pavers',3.21,-9.15,.023,10.9,5.6,.05)
box('pavers',13,-7.62,.03,9.94,3.9,.051)
parapet(0,-5.23,5.8,16.8,10)
for s in [-1,1]:
    # Interior stairs run down from the platform on either side of the arch.
    for i in range(27):
        h=5.8*(27-i)/27
        x=s*(8.4+(i+.5)*.32)
        box('granite',x,4.22,-.17,.32,2.54,h+.17)
        box('trim',x,4.22,h-.032,.34,2.63,.043)
    beam('trim',(s*8.45,5.58,5.84),(s*17,5.58,.29),.23,4)
    box('grey',0,s*3.65,5.81,14.29,.53,.97)
    box('tile',0,s*3.65,6.78,14.48,.65,.083)
    box('grey',s*6.98,0,5.81,.47,7.28,.97)
    box('tile',s*6.98,0,6.78,.64,7.29,.083)
    # Through opening and folded doors with ironwork.
    box('plum',s*1.97,1.45,.08,.18,2.09,3.48)
    for k in range(8):
        box('red',s*1.855,.52+.265*k,.08,.05,.24,3.47)
    for j in range(6):
        box('dark',s*1.81,1.45,.27+.58*j,.04,2.09,.084)
        for k in range(6):
            box('gold',s*1.775,.58+.34*k,.293+.58*j,.048,.045,.045)
    box('emerald',0,s*1.38,3.63,3.16,.22,.45)
    for i in range(-3,4):
        roundel(i*.451,s*1.51,3.86,.187,s)
    for x in [-3.1,3.1]:
        box('veil',x,s*5.62,4.94,.47,.52,.29)
    # An open three-bay wooden upper storey. Decorative brackets project
    # from the beam grid out to the lower ends of the rafters.
    for x in (-6.59,-2.21,2.21,6.59):
        box('trim',x,s*3.42,5.8,.61,.59,.43)
        beam('red',(x,s*3.42,6.2),(x,s*3.42,8.36),.208,12)
        box('wood',x,0,8.22,.33,7.5,.4)
    for j in range(-6,7):
        x=j*1.1
        for i,m in enumerate(['turquoise','emerald','red','indigo','emerald']):
            box(m,x,s*(3.46+i*.083),7.86+.156*i,.36+.073*i,.55+.24*i,.145)
        roundel(x,s*4.64,8.47,.208,s)
    for i,m in enumerate(['plum','emerald','turquoise','wood']):
        box(m,0,s*3.47,8.32+.15*i,14.28,.47,.15)
    for i in range(4):
        box('slate',0,s*3.42,6.79+i*.13,13.5,.34,.076)
roof(0,8.98,8.4,5.55,4.46,2.38,.78)

# Orient the outline from the south wall joint to the northern open end.
with open('east-barbican.json') as data:
    ring=np.array(json.load(data))*[1,-1]
def fit(path):
    dist=np.r_[0,np.linalg.norm(np.diff(path,axis=0),axis=1).cumsum()]
    return np.stack([np.interp(np.linspace(0,dist[-1],61),dist,col) for col in path.T],axis=1)
inner,outer=fit(ring[:10]),fit(ring[:9:-1])
arc=0
for i in range(60):
    span=np.linalg.norm(outer[i+1]-outer[i])
    def point(t,f,h):
        return (*((1-f)*inner[i+t]+f*outer[i+t]),h)
    def strip(m,f,g,h,k):
        face(m,[point(0,f,h),point(1,f,h),point(1,g,k),point(0,g,k)],arc,h)
    def cap(t,f,g,h,k):
        face('bricks',[point(t,f,h),point(t,g,h),point(t,g,k),point(t,f,k)])
    for f in [0,1]:
        strip('bricks',f,f,-.23,4.03)
        strip('granite',f,1.026 if f else -.015,-.25,.46)
        strip('veil',f,1.035 if f else -.02,3.88,4.05)
    strip('pavers',0,1,4.03,4.03)
    for f in [0,.79]:
        strip('grey',f,f+.21,4.04,4.04)
        if i%6==5:continue
        for v in [f,f+.21]:
            strip('grey',v,v,4.,5.02)
        strip('trim',f-.02,f+.23,5.11,5.11)
        for v in [f-.02,f+.23]:
            strip('veil',v,v,5.01,5.11)
        if i%6 in (0,4):cap(int(i%6==4),f,f+.21,4,5.08)
    if i in (0,59):cap(int(i==59),0,1,-.2,4.03)
    if i%6==2:
        for y,w,h in [(1.34,.12,2.13),(4.32,.31,.28)]:
            a,b=point(0,1.007,y),point(1,1.007,y)
            c,d=np.array(a),np.array(b)
            e=(d-c)/span*w/2
            v=(c+d)/2
            face('dark',[v-e,v+e,v+e+[0,0,h],v-e+[0,0,h]])
    arc+=span

def flag(x,y,h):
    beam('plum',(x,y,h),(x,y,h+3.91),.048)
    def corner(i,j):
        return (x+.93*i,y+.17*sin(7*i+1.5*j),h+3.75-.88*j-.12*i+.07*sin(i*8+j))
    for i in range(8):
        for j in range(5):
            face('red' if j in (0,4) or i==7 else 'blue',
                 [corner(a/8,b/5) for a,b in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
for i in (5,29,52):
    flag(*((inner[i]+outer[i])*.5),4.04)
for s in [-1,1]:
    for i in (9.76,12.31,15.29):
        flag(s*i,-4,5.55)

# A new blue dragon motif on painted planks. The source is a serpentine
# centreline with layered scales, antlers and two rows of curling clouds.
for i in range(14):
    box('emerald' if i%2 else 'turquoise',0,(i-6.5)*.184,3.952,2.57,.182,.04)
def dot(m,x,y,z,r):
    for i in range(10):
        face(m,[(x,y,z)]+[(x+r*cos(a*pi/5),y+r*sin(a*pi/5),z) for a in [i,i+1]])
for i in range(7):
    for y in (-1,1):
        x=(i-3)*.35
        dot('indigo',x,y*(1.04+.07*cos(i)),3.947,.179)
        dot('turquoise',x,y*(1.04+.07*cos(i)),3.944,.156)
        dot('red' if i%2 else 'ivory',x,y*(1.04+.07*cos(i)),3.942,.084)
for i in range(69):
    t=i/68
    x,y,z=-.93+1.81*t,.63*sin(t*2.77*pi),3.939-t*.033
    for r,m in [(.15,'gold'),(.13,'indigo'),(.082,'blue'),(.041,'turquoise')]:
        dot(m,x,y,z-r**-1*.000019,r*(.51+.49*t))
    if i%2==0:dot('red',x,y-.13,z-.002,.026)
for s in [-1,1]:
    for i in range(5):
        beam('gold',(.8+s*.109,.38+i*.111,3.883),
             (.8+s*(.18+i*.035),.47+i*.113,3.88),.023)
dot('gold',.8,.33,3.88,.24)
dot('blue',.8,.33,3.876,.216)
for s in [-1,1]:
    dot('ivory',.8+s*.103,.31,3.87,.078)
    dot('dark',.8+s*.1,.298,3.866,.04)
dot('red',.8,.117,3.86,.14)
dot('gold',.8,-.19,3.86,.121)

box('gold',0,-4.73,7.61,3.48,.19,.98)
box('black',0,-4.79,7.65,3.38,.16,.9)
font=bpy.data.curves.new('East tablet','FONT')
font.body='門 龍 蒼'
font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
font.align_x='CENTER'
font.size=1.02
font.extrude=.012
obj=bpy.data.objects.new('Changnyong inscription',font)
bpy.context.collection.objects.link(obj)
obj.location=(0,-4.89,7.845)
obj.rotation_euler=(pi/2,0,0)
obj.data.materials.append(materials['ivory'])
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.convert(target='MESH')
obj.select_set(False)

mesh=bpy.data.meshes.new('Changnyongmun')
mesh.from_pydata(verts,[],faces)
for mat in materials.values():
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',ids)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Changnyongmun',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Changnyong.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/changnyong.glb'),export_image_format='JPEG',export_jpeg_quality=87)
