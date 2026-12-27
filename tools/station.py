"""Build Suwon Station at metric scale. Run blender -b -t 4 -P tools/station.py.
Schematic plan derived from © OpenStreetMap contributors, ODbL 1.0.
u is along the Gyeongbu tracks, v is toward the east forecourt, h is up.
"""
from math import pi,sin,cos,sqrt,hypot
from mathutils import Vector
import os
import bpy
import numpy as np
from PIL import Image,ImageDraw,ImageFont

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
V,F,M,UV=[],[],[],[]
materials={}
scales={}
rng=np.random.default_rng(1905)
angle=.456
S,C=sin(angle),cos(angle)


def point(u,v,h):
    return (S*u+C*v,-C*u+S*v,h)


def mat(name,tint,rough=.68,emit=0,metal=0,pattern=None,scale=8):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    color=[*[(v/255)**2.2 for v in bytes.fromhex(tint)],1]
    shader.inputs['Base Color'].default_value=color
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if emit:
        shader.inputs['Emission Color'].default_value=color
        shader.inputs['Emission Strength'].default_value=emit
    if pattern is not None:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        im=bpy.data.images.new(name,pattern.shape[1],len(pattern),alpha=False)
        pixels=np.ones((*pattern.shape[:2],4),dtype=np.float32)
        pixels[:,:,:3]=np.clip(pattern/255,0,1)
        im.pixels.foreach_set(pixels.ravel())
        im.pack()
        tex.image=im
        m.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
        if emit:
            m.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
    materials[name]=m
    scales[name]=scale


for name,color in dict(ink='1f2c38',trim='b8b9b2',stone='898987',dark='383f49',
                        blue='195080',cream='d6cdc2',white='eff2e9',red='a53a31',
                        gold='f5ae2d',paving='a29283',black='172026').items():
    mat(name,color)
mat('steel','a9bdc8',.33,.05,.4)
mat('lit','fff4d8',.43,1.9)
mat('sky','cbebfa',.24,.77)
mat('screen','2462a9',.34,.54)
mat('amber','f1ab41',.35,.85)
mat('sign','164a85',.37,.23)
mat('glass','507e88',.18,.11,.32)
mat('tinted','2b5067',.18,.093,.3)
mat('clear','8ba9ae',.17,.17,.21)
mat('shop','856348',.26,.4,.19)

y,x=np.indices((512,512))
noise=rng.normal(1,.042,(512,512))
for k in (8,32,128):
    noise+=rng.normal(0,.018,(k,k))[y*k//512,x*k//512]
def grid(name,base,nx,ny,scale,strength=.31,glow=0,metal=0):
    values=noise.copy()
    values*=(1-strength*((x%(512//nx)<2)|(y%(512//ny)<2)))
    values+=.044*((x%(512//nx)==2)|(y%(512//ny)==2))
    mat(name,'ffffff',.52,glow,metal,values[:,:,None]*base,scale)

grid('panels',[217,210,198],4,8,10,.48)
grid('sandstone',[198,173,154],8,8,9,.36)
grid('roof',[138,147,151],16,2,6,.32)
grid('platform',[143,134,120],16,16,8,.42)
grid('plaza',[181,167,151],8,8,6,.45)
tiles=noise[:,:,None]*[220,212,198]
tiles[(x%64<2)|(y%64<2)]*=.61
tiles[(x%256<12)|(y%256<12)]*=.83
tiles[(x%128<12)&(y%128<12)]*=.23
mat('marble','ffffff',.27,.24,.07,tiles,7.2)
windows=np.zeros((512,512,3))
windows[:]=[87,145,157]
windows*=np.clip(.57+.55*y/512+.16*np.sin(x/120+y/35),.25,1.3)[:,:,None]
windows[(x%64<4)|(y%128<4)]=[36,48,52]
windows[(x%64==4)|(y%128==4)]=[150,173,175]
windows[y%128>112]*=.68
mat('curtain','ffffff',.19,.15,.36,windows,14.4)
mat('psd','869ba8',.23,.13,.24)
materials['psd'].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.23
materials['psd'].diffuse_color=(.23,.33,.4,.23)
mat('teal','309c98')
mat('seat','a87745')
# Tileable angular ballast with coarse grain and a rim at the joints.
j,i=np.indices((256,256))
nearest=np.full_like(i,1e3,dtype=float)
second=nearest.copy()
aggregate=np.zeros_like(nearest)
centres=rng.uniform(0,8,(32,32,2))
shades=rng.normal(1,.24,(32,32))
for di in (-1,0,1):
    for dj in (-1,0,1):
        a,b=i//8+di,j//8+dj
        q=centres[a%32,b%32]
        ds=(i-8*a-q[:,:,0])**2+(j-8*b-q[:,:,1])**2
        second=np.minimum(second,np.maximum(ds,nearest))
        aggregate=np.where(ds<nearest,shades[a%32,b%32],aggregate)
        nearest=np.minimum(nearest,ds)
aggregate*=np.clip(.48+(second-nearest)*.063,.48,1)*noise[::2,::2]
aggregate+=.13*(np.roll(aggregate,1,axis=0)<aggregate-.24)
mat('track','ffffff',.91,0,0,aggregate[:,:,None]*[110,98,89],2.27)
# Re-typeset the three names and the yellow route bands. The two sides
# are viewed in opposite directions, so never mirror the glyphs.
def nameplate(key,reverse,light):
    ink,base=('#163859','#c3c7cb') if light else ('#f3f4ea','#0d3986')
    pic=Image.new('RGB',(768,256),base)
    pen=ImageDraw.Draw(pic)
    def label(x,y,txt,px,color=ink):
        font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',px)
        pen.text((x,y),txt,fill=color,anchor='mm',font=font)
    for i,(k,e,code) in enumerate([('화서','Hwaseo','P154'),('수원','Suwon','P155'),('세류','Seryu','P156')]):
        x=384+(i-1)*274*(-1 if reverse else 1)
        cy=72 if i==1 else 105
        cx=x-(88 if i==1 else 65)
        r=33 if i==1 else 24
        pen.ellipse((cx-r,cy-r,cx+r,cy+r),fill='#1755b2',outline='#f5f5f5',width=2)
        label(cx,cy,code,21 if i==1 else 16,'white')
        label(x+18,cy,k,67 if i==1 else 38)
        label(x+18,141,e,30 if i==1 else 21)
    band='#154789' if light else '#ffca2c'
    pen.rectangle((0,183,767,194),fill=band)
    if reverse: pen.polygon([(45,183),(0,183),(45,218),(68,218),(39,194)],fill=band)
    else: pen.polygon([(722,183),(767,183),(722,218),(699,218),(728,194)],fill=band)
    label(384,222,'1 호선    ·    Line 1',19)
    mat(key,'ffffff',.47,.18 if light else .58,0,np.asarray(pic)[::-1],1)
nameplate('eastPlate',False,False)
nameplate('westPlate',True,False)
nameplate('doorPlate',True,True)
p,q=np.indices((128,128))
stud=np.hypot(p%32-16,q%32-16)
level=np.where(stud<10,1+.18*np.sin(p/5),np.where(stud<12,.61,.9))
mat('tile','ffffff',.74,0,0,level[:,:,None]*[240,166,44],.285)
ids=list(materials)


def quad(m,points,w=None,h=None,offset=0):
    a,b,c=map(Vector,points[:3])
    w=(b-a).length if w is None else w
    h=(c-b).length if h is None else h
    n=len(V)
    V.extend(point(*p) for p in points)
    F.append(range(n,n+len(points)))
    M.append(ids.index(m))
    UV.extend([((offset+u)/scales[m],v/scales[m]) for u,v in [(0,0),(w,0),(w,h),(0,h)][:len(points)]])


def box(m,u,v,z,w,d,h):
    a,b=u-w/2,u+w/2
    c,e=v-d/2,v+d/2
    top=z+h
    quad(m,[(a,c,top),(b,c,top),(b,e,top),(a,e,top)])
    quad(m,[(a,c,z),(a,e,z),(b,e,z),(b,c,z)])
    for x0 in [a,b]:
        quad(m,[(x0,c,z),(x0,e,z),(x0,e,top),(x0,c,top)])
    for depth in [c,e]:
        quad(m,[(a,depth,z),(b,depth,z),(b,depth,top),(a,depth,top)])


def link(m,a,b,r,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    p=u
    for i in range(1,n+1):
        q=cos(2*i*pi/n)*u+sin(2*i*pi/n)*v
        quad(m,[a+p,a+q,b+q,b+p])
        p=q


def column(m,u,v,z,h,r=.4,n=10):
    link(m,(u,v,z),(u,v,z+h),r,n)


def text(label,u,v,z,size,m='ink',rot=0):
    f=bpy.data.curves.new(label,'FONT')
    f.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',check_existing=True)
    f.body=label
    f.align_x='CENTER'
    f.size=size
    f.extrude=.038
    f.resolution_u=3
    ob=bpy.data.objects.new(label,f)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(materials[m])
    ob.location=point(u,v,z)
    ob.rotation_euler=(pi/2,0,pi/2+angle+rot)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob.select_set(False)


def panel(m,a,b,v,h1,h2):
    quad(m,[(a,v,h1),(b,v,h1),(b,v,h2),(a,v,h2)])


# Gyeongbu alignment and platform widths, fitted to ways 624413018,
# 624413020, 624413022, 624413025 and 1172708469.
box('track',11,-8,.01,454,94,.075)
for v in (-47,-42,-17.5,-.4,17.7,34.4):
    for sign in [-1,1]:
        box('steel',11,v+.72*sign,.1,453,.13,.11)
    for i in range(110):
        u=-208+i*4
        quad('stone',[(u,v-1.4,.095),(u+.34,v-1.4,.095),(u+.34,v+1.4,.095),(u,v+1.4,.095)])
# Northbound Line 1. Local d increases towards Seoul. The through rail
# follows OSM 495578268 and meets the web approach exactly at d=216.
import json
with open(os.path.join(os.path.dirname(__file__),'..','line-one.json')) as stream:
    running=json.load(stream)[0]['points']
def offset(d):
    a,b,c=running[:3]
    lo=(b[1]-a[1])/(b[0]-a[0])
    hi=(c[1]-b[1])/(c[0]-b[0])
    t=d-b[0]
    return b[1]+t*lo+(hi-lo)*(0 if t< -24 else t if t>24 else (t+24)**2/96)

def follow(first):
    for k in range(first,len(V)):
        x,y,z=V[k]
        d=y*C-x*S
        v=offset(d)
        V[k]=(x+v*C,y+v*S,z)

def flush_screen(label,starts):
    # Separate two banks of leaves, all using the same baked axes.
    iv,j=starts
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(V[iv:],[],[[k-iv for k in f] for f in F[j:]])
    for m in materials.values():mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',M[j:])
    mesh.uv_layers.new().data.foreach_set('uv',np.asarray(UV[iv:],dtype=np.float32).ravel())
    bpy.context.collection.objects.link(bpy.data.objects.new(label,mesh))
    del V[iv:],UV[iv:],F[j:],M[j:]

iv=len(V)
for k in range(227):
    for side in (-1,1):
        box('steel',-215+2*k,.754*side,.174,2,.073,.138)
for k in range(732):
    box('stone',-215.6+k*.62,0,.086,.235,2.51,.087)
# At Suwon the northbound passengers board from the right. Keep
# the complete first doorway on the 225 m long platform.
for i in range(45):
    d=-44.5+5*i
    box('platform',-d,5.025,.085,5,6.59,1.364)
    for v in (2.36,7.72):
        box('tile',-d,v,1.45,5,.29,.012)
        box('cream',-d,v+.22,1.45,5,.05,.011)
    if d>121:
        box('roof',-d,5.03,5.36,5,7.49,.32)
    if i%2==0:
        box('trim',-d,4.93,1.4,.46,.53,3.97)
        box('teal',-d,4.93,1.438,.477,.552,1.02)
        for v in (3.18,6.78):
            box('lit',-d,v,5.19,7.32,.15,.064)
            box('dark',-d,v,5.26,10,.24,.084)
        if i%6==0:
            box('seat',-d-1.64,5.07,1.84,2.38,.73,.097)
            for a in (-.89,.89):box('ink',-d-1.64+a,5.07,1.45,.12,.5,.39)
def plate(m,d,v,z,w,h,side):
    a,b=-d-w*.5*side,-d+w*.5*side
    quad(m,[(a,v,z),(b,v,z),(b,v,z+h),(a,v,z+h)],1,1)

for d in (4.9,64.9,124.9,144.9,164.9):
    box('sign',-d,4.32,3.86,3.32,.16,1.13)
    plate('eastPlate',d,4.226,3.88,3.27,1.09,1)
    plate('westPlate',d,4.414,3.88,3.27,1.09,-1)
    for s in (-1,1):column('ink',-d+s*1.34,4.32,4.97,.33,.022)
# Each waiting area has four pairs of doors per car, with a slimmer
# fixed pane in the space between adjacent sets of leaves.
centres=sorted(170-20*car+port for car in range(10) for port in (-6.75,-2.25,2.25,6.75))
start=-20.5
for d in centres+[179.5]:
    width=d-.704-start
    mid=-(start+width/2)
    box('psd',mid,1.86,1.47,width,.03,2.22)
    for h in (1.51,2.39,3.65):
        box('trim',mid,1.86,h,width,.085,.052)
    for z in (1.48,3.6):
        box('ink',mid,1.86,z,width,.087,.079)
    if d<179:
        for s in (-1,1):
            box('ink',-d+s*.728,1.86,1.45,.075,.135,2.26)
        plate('doorPlate',d,1.978,3.732,1.36,.398,-1)
        box('tile',-d,2.78,1.451,1.32,.54,.013)
        for s in (-1,1):
            box('red',-d+s*.8,2.78,1.451,.24,.54,.014)
            box('steel',-d+s*.773,1.927,1.48,.095,.083,2.21)
    start=d+.704
for k in range(40):
    box('trim',18-5*k,1.86,3.68,5,.197,.494)
    box('steel',18-5*k,1.86,4.15,5,.255,.058)
follow(iv)
for s,label in [(1,'SuwonSouth'),(-1,'SuwonNorth')]:
    start=(len(V),len(F))
    for d in centres:
        u=-d+.349*s
        box('psd',u,1.809,1.47,.699,.024,2.17)
        for edge in (-.328,.328):
            box('black',u+edge,1.809,1.453,.04,.061,2.244)
        for z in (1.45,3.54):box('ink',u,1.809,z,.7,.061,.141)
        box('gold',u,1.809,2.38,.7,.061,.027)
        box('red',u,1.81,2.14,.698,.06,.063)
        box('blue',u,1.81,3.17,.68,.059,.126)
    follow(start[0])
    flush_screen(label,start)

for v,a,b in [(-9,-199,198),(6,-199,224),(25,-177,232)]:
    box('platform',(a+b)/2,v,.09,b-a,7.25,1.13)
    for s in (-1,1):
        box('gold',(a+b)/2,v+s*3,1.23,b-a,.25,.025)
    for lo,hi in [(a,-115),(124,b)]:
        if hi<lo:continue
        mid=(lo+hi)/2
        box('roof',mid,v,5.55,hi-lo,8.9,.32)
        for u in range(lo+4,hi,13):
            column('trim',u,v,1,4.61,.21)
            for s in (-1,1):
                link('steel',(u,v,4.23),(u,v+s*3.3,5.5),.11)
                box('lit',u,v+s*2.5,5.45,2.24,.17,.09)
for u in (-192,-153,153,190,224):
    for v in (-48,40):column('steel',u,v,0,9.1,.16)
    box('steel',u,-5.5,8.4,.29,85,.49)


# The main station building bridges the platforms. A large opening runs
# from the eastern doors into the two-storey concourse.
box('stone',3,-2,5.7,249,106,.5)
box('sandstone',-91,0,6.2,60,109,29.9)
box('panels',58,-3,6.21,138,103,29.8)
box('panels',-35,-49,6.2,55,13.5,29.75)
box('roof',3,-2,27,249,107,9.12)
box('curtain',3,-55.82,7.5,246,.32,12)
for u in range(-116,127,16):
    box('stone',u,-54,-.15,.92,1.72,7.65)
    box('steel',u,-56.1,6.2,.36,.43,15)
for v in (-48,44):
    box('steel',3,v,36.1,247,.74,.86)
# Skylight and rooftop service areas.
for u in range(-115,126,24):
    for v in (-42,43):
        box('trim',u,v,36.14,11.3,4.45,1.55)
        for j in range(4):
            box('dark',u+2.52*(j-1.5),v,37.7,2.02,2.5,.05)
for u in (-116,34,75,111):
    box('panels',u,-1,36.13,11.22,18.2,3.73)
for i in range(19):
    u=-60+i*2.83
    box('glass',u,-3,36.13,2.73,47.21,1.43)
    box('steel',u+1.36,-3,37.43,.21,47.21,.28)
for i in range(7):box('steel',-34,-26+i*7.7,37.47,54,.15,.25)

# South end and AK Plaza south wing.
box('sandstone',29,58.72,-.16,69,28.41,36.52)
box('panels',95.45,46,-.11,63.25,17.9,36.52)
box('curtain',30,73.01,30.41,66.5,.17,5.13)
box('curtain',35.56,73.09,.08,16,.26,25.89)
box('curtain',94.41,55.15,29.97,60,.13,5.18)
for z in (7,17,26,30):
    box('steel',29,73.22,z,69,.55,.34)
    box('steel',95.45,55.18,z,63,.48,.34)
box('ink',103.5,55.54,25.56,35,.31,5.56)
text('AK PLAZA',103.5,55.76,26.43,5.12,'white')
box('curtain',-3.68,71.46,0,9.5,4.98,38.14)
box('curtain',127,15,4.8,.18,45.6,11.1)
for j in range(10):
    box('steel',-3.68,74.04,j*3.8,9.6,.29,.21)
# The forecourt facade bows away from the road.
def curve(u):
    return 66.7+5.9*((u+44.6)/37.3)**2


def ribbon(m,a,b,offset,z,h):
    l,r=curve(a)+offset,curve(b)+offset
    quad(m,[(a,l,z),(b,r,z),(b,r,z+h),(a,l,z+h)],offset=a)


for i in range(35):
    a,b=-82+i*2.1,-79.9+i*2.1
    ribbon('panels',a,b,0,13,17.5)
    ribbon('curtain',a,b,0,30.5,5.69)
    for z in (13.07,18.12,24.25,30.34,35.58):
        ribbon('steel',a,b,.13,z,.24)
    for j in range(3):ribbon('dark',a,b,1.21,35.94+j*.32,.21)
    for h in [13,36.24]:
        quad('trim',[(a,47.5,h),(b,47.5,h),(b,curve(b)+1.31,h),(a,curve(a)+1.31,h)])
    if i%4==0:box('trim',a,curve(a)+.12,30.56,.28,.32,5.57)
box('panels',-54,49,6,15,28,30.14)
box('panels',-21,49,6,12,28,30.14)
box('curtain',-77,59,.1,27,17,36.74)
box('curtain',-14,61,.1,11,16,36.74)
box('ink',-36.1,68.38,14.18,18.91,.78,8.61)
box('screen',-36.1,68.87,14.43,18.41,.22,8.08)
text('SUWON',-36,69.04,17.8,5.26,'lit')
text('경기도 수원시',-36,69.04,15.58,1.46,'white')
text('수 원 역',-36,68.26,26.54,5.73,'sign')
text('Suwon Station   水原驛',-36,68.26,24.82,1.71,'sign')
# The distinctive green cylindrical curtain wall next to the facade.
for i in range(48):
    a=i*pi/24
    b=a+pi/24
    def point_at(t,r,z):
        return -91+r*sin(t),68.15+r*cos(t),z
    quad('curtain',[point_at(a,12.32,0),point_at(b,12.32,0),point_at(b,12.32,36.25),point_at(a,12.32,36.25)],offset=i*1.8)
    for j in range(7):
        h=1+j*5.75
        quad('dark',[point_at(a,12.44,h),point_at(b,12.44,h),point_at(b,12.44,h+.39),point_at(a,12.44,h+.39)])
    quad('roof',[point_at(a,12.56,36.26),point_at(b,12.56,36.26),(-91,68.15,36.26)])
box('sandstone',-109,60,0,23.58,22.26,37)
box('curtain',-116,71.35,.05,6,.6,36.75)
box('dark',-108,71.65,30.9,11,.41,3.04)
text('IMAX',-108,71.91,31.63,2.06,'sky')

# AK& extension follows the jog along Deogyeong-daero.
box('panels',-157,34,-.3,74.7,39.85,36.92)
box('curtain',-208,55,-.22,28.25,9,36.55)
for i in range(42):
    a=-202+1.94*i
    b=a+1.94
    def edge(u):
        return 62.31+.155*(u+203)
    d1,d2=edge(a),edge(b)
    h=13+(a+202)*.105
    for m,z,t in [('curtain',0,h),('sandstone',h,4.23),('panels',h+4.23,36.45-h-4.23)]:
        quad(m,[(a,d1,z),(b,d2,z),(b,d2,z+t),(a,d1,z+t)],offset=a)
    box('trim',a,d1+.22,h+4.23,.16,.23,36.45-h-4.23)
    quad('roof',[(a,46,36.5),(b,46,36.5),(b,d2,36.5),(a,d1,36.5)])
text('AK&',-174,67.9,25.69,5.4,'dark',-.155)

# Entrance canopy, support columns and a pair of staircases flanking the
# unobstructed centre. The walker's height follows the centre flight.
box('plaza',-35,77.4,.04,107,13.7,.071)
box('plaza',-37,60,0,79,27,.11)
for u in [-69,-53,-22,-11]:
    column('steel',u,65,0,13.23,.61,16)
    column('stone',u,65,0,1,.89)
    box('trim',u,65,12.19,1.84,1.84,.88)
box('glass',-36,72,11.32,32,13,.23)
for j in range(17):
    box('steel',-52+j*2,72,11.55,.18,13.44,.19)
for u in (-51,-21):
    column('steel',u,75,0,11.36,.38)
    for side in (-1,1):link('steel',(u,75,8.03),(u+side*2.6,75,11.34),.122)
box('ink',-36,60.72,10.21,19.12,.24,1.67)
text('수원역   Suwon Station',-36,60.88,10.62,1.04,'lit')
box('curtain',-36,45,11.87,19.1,12.1,24.23)
box('panels',-36,60.5,13,67,11.41,23.02)
box('dark',-36,45,11.66,19.1,32.34,.36)
for side in (-1,1):
    u=-36+side*9.21
    box('curtain',u,42,6.16,.45,31.2,5.81)
    box('steel',u,52,6,.56,1.2,5.8)
    for i in range(6):
        box('lit',u-side*3.5,33+4*i,11.47,.27,2.8,.16)
for j in range(42):
    box('platform',-36,81-(j+.5)*25/42,.095,18.44,25/42,.15*(j+1))
    box('trim',-36,81-j*25/42,.08+.15*(j+1),18.44,.06,.04)
for u in (-45.1,-39.1,-32.9,-26.9):
    link('steel',(u,81,1.04),(u,56,7.34),.073)
    for j in range(0,43,3):
        column('steel',u,81-j*25/42,.08+j*.15,.99,.045)
for u in (-45.21,-26.79):
    for j in range(42):
        box('stone',u,81-(j+.5)*25/42,0,.44,25/42,.15*(j+1)+.63)
for u in [-57,-16]:
    box('curtain',u,64.33,0,9,1.1,11.56)
    box('ink',u,64.95,4.35,8.62,.13,1.13)
    text('AK PLAZA',u,65.06,4.63,.87,'lit')
for u in (-42,-30):
    box('steel',u,54,6.24,6.13,.2,.25)
    column('steel',u,54,6.25,5.24,.29)

# The oval atrium has a ring balcony, a clerestory and a pair of video
# boards. Its dimensions are estimates based on photographs, not a survey.
box('marble',-36,-3.7,6.2,50.6,77.2,.1)
box('marble',-36,41.31,6.2,18.8,29.9,.1)
box('gold',-36,12,6.307,.49,88,.037)
for side in (-1,1):
    box('gold',-36+side*10,-4,6.31,20,.31,.032)
    box('curtain',-36+side*25,-6,6.21,.39,71,21.08)
    for u in (-56,-16):
        for j in range(7):
            v=-31+8.9*j
            column('steel',u,v,6.26,6.17,.51,12)
            column('lit',u,v,11.43,.12,.54,12)
    for j in range(9):
        v=-34+j*7.24
        u=-36+side*24.17
        box('shop' if j%3 else 'clear',u,v,6.34,.45,7,4.52)
        box('ink',u-side*.2,v,10.47,.21,6.94,.94)
        box('lit',u-side*.33,v,10.74,.1,3.47,.26)
        for k in range(5):
            box('dark',u-side*.29,v-3.3+k*1.65,6.33,.14,.1,4.08)
for u in (-53,-19):
    box('curtain',u,29.1,6.23,14.76,.47,5.67)
box('tinted',-36,-41.62,6.21,48.3,.32,6.71)
box('ink',-36,-40.91,10.38,23.45,.55,1.52)
text('타는 곳  ↑    Tracks     승차권  →',-36,-40.58,10.86,1.14,'lit')
for i in range(12):
    u=-46.42+i*1.91
    box('steel',u,-38.1,6.31,.41,1.4,1.02)
    box('sign',u,-38.1,7.33,.41,1.4,.14)
# Elliptical atrium roof and gallery
def oval(a,r,h):
    return (-36+18.94*r*sin(a),-5+31.74*r*cos(a),h)


for j in range(64):
    a=j*pi/32
    b=(j+1)*pi/32
    def band(m,r,z,h):
        quad(m,[oval(a,r,z),oval(b,r,z),oval(b,r,z+h),oval(a,r,z+h)],offset=j*2.49)
    def ring(m,r1,r2,z):
        quad(m,[oval(a,r1,z),oval(b,r1,z),oval(b,r2,z),oval(a,r2,z)])
    ring('cream',1,1.36,11.78)
    band('trim',1,11.78,1.84)
    ring('marble',1,1.4,13.62)
    band('glass',1.016,13.64,.94)
    band('steel',1.016,14.53,.09)
    band('steel',1.01,13.61,.07)
    link('steel',oval(a,1.01,13.63),oval(a,1.01,14.6),.058,4)
    band('shop' if j%4 else 'tinted',1.24,13.6,3.66)
    band('dark',1.24,17.2,1.06)
    band('lit',1.235,17.59,.19)
    band('white',1,18.15,2.95)
    ring('cream',1,1.4,18.15)
    band('sky',1,21,4)
    band('dark',1,25,1)
    link('steel',oval(a,.999,21.01),oval(a,.999,25.03),.116,4)
    if j%2==0:
        for z in (12.2,19.3):
            u,v,h=oval(a,.974,z)
            box('lit',u,v,h,.27,.27,.19)
    ring('cream',.94,1,25.99)

for i in range(-9,10):
    v=i*3.28-5
    w=19*sqrt(1-(i*3.28/31.74)**2)
    box('steel',-36,v,25.81,w*2,.36,.78)
box('white',-36,-5,26.49,41,65,.56)
for side in [-1,1]:
    v=-5+side*30.7
    box('ink',-36,v,11.34,11.89,.81,4.84)
    box('screen',-36,v-side*.53,11.62,11.32,.31,4.29)
    text('수원역   SUWON',-36,v-side*.73,13.09,1.41,'lit',pi if side>0 else 0)
    # Information kiosk
    u=-36+side*13.8
    box('steel',u,-8,6.3,3.95,6.5,1.32)
    box('shop',u,-8,7.63,3.2,5.83,1.98)
    box('lit',u,-8,9.6,4.16,6.66,.24)
    for q in (-1,1):
        for w in (-1,1):column('dark',u+1.8*q,-8+3*w,7.62,2.12,.07)

# Suwon Station Transfer Centre: twin ribbons over a capsule-shaped island
# from OSM way 556954296. Each side curls toward the crossing roof seam.
def canopy(a,t):
    u=-53.2+47.2*a
    half=sqrt(max(.01,25.4**2-max(0,abs(u+53.2)-21.8)**2))
    v=-106.47+t*half
    h=8.23+1.6*(1-t*t)+3.29*sin(pi*a)*t
    return u,v,h


for j in range(48):
    a=j/24-1
    b=a+1/24
    for k in range(18):
        c=k/9-1
        d=c+1/9
        pts=[canopy(r,t) for r,t in [(a,c),(b,c),(b,d),(a,d)]]
        quad('roof',pts)
        quad('cream',[(u,v,h-.53) for u,v,h in pts])
    for s in (-1,1):
        p,q=canopy(a,s),canopy(b,s)
        quad('trim',[p,q,(*q[:2],q[2]-.53),(*p[:2],p[2]-.53)])
        for i in range(5):
            c=s*i/9
            d=c+s/9
            ridge=2.55*max(0,s*sin(a*pi))
            quad('roof',[(x,y,z+ridge*(1-abs(t)*1.8)+.02)
                         for t,r in [(c,a),(c,b),(d,b),(d,a)] for x,y,z in [canopy(r,t)]])
        if j%4==0:
            link('trim',canopy(a,0),canopy(a,s),.081)
box('platform',-53,-106,.04,82,33,.32)
for j in range(7):
    u=-86+j*11
    for s in (-1,1):
        v=-106.4+s*9.4
        column('steel',u,v,.34,6.64,.24)
        for v0 in (v-3.3,v+3.3):
            a=(u+53.2)/47.2
            t=(v0+106.47)/25.4
            z=canopy(a,t)[2]
            link('trim',(u,v,4),(u,v0,z-.4),.17)
        box('red',u,v+s*1.14,.35,.47,2,2.7)
        box('tinted',u+.11,v+s*1.14,.37,.41,2,2.3)
for i in range(12):
    box('white',-53+(i-5.5)*.94,-72,.15,.53,18,.02)

# Entrance hall glazing, tactile strip, commercial display windows and
# mezzanine lighting. The displays use generic vector compositions.
for i in range(10):
    u=-45+i*2
    if i not in (4,5): box('trim',u,55.63,6.26,.11,.23,5.1)
    if i not in (3,4,5,6):
        box('glass',u,55.51,6.28,1.95,.09,4.77)
        box('lit',u,55.58,7.53,1.94,.07,.044)
for z in (9.87,11.26):
    box('dark',-36,55.47,z,19,.24,.18)
box('sky',-36,55.42,10.1,18.7,.21,1.13)
box('marble',-36,55.65,6.11,18.55,.89,.19)
for i in range(9):
    u=-55+i*4.8
    box('ink',u,-41.28,6.29,4.39,.27,3.91)
    box('glass',u,-41.11,6.34,4.14,.14,3.51)
    box('lit',u,-41,9.43,3.95,.04,.11)
    box('steel',u,-40.93,6.31,.14,.17,3.56)
for side in [-1,1]:
    # Oversized hanging displays and ring lights.
    v=-5+side*30.7
    for j in range(20):
        u=-41.48+j*.576
        h=.24+.27*(1+sin(j*1.87))
        box('sky' if j%3 else 'amber',u,v-side*.69,11.78,.55,.08,h)
    for i in range(8):
        v=-29.4+i*7.1
        for j in range(4):
            box('amber' if j%2 else 'lit',-36+side*23.83,v+j*1.27-2,7+j*.42,.15,.81,.46)
    # Bookstall cases, small boxes and metal shelves flanking the concourse
    for level in range(3):
        u=-36+side*13.8
        box('ink',u,-4.99,7.68+.58*level,3.53,.36,.08)
        for j in range(7):
            box(['amber','lit','red','blue'][(j+level)%4],u-1.49+.49*j,-4.92,7.77+.58*level,.33,.25,.33)
for j in range(38):
    a=j*pi/19
    u,v,h=oval(a,1.142,14)
    link('steel',(u,v,h),(u,v,18),.11)
    u,v,h=oval(a,.996,19.31)
    link('white',(u,v,h),oval(a+.16,.996,19.31),.095)
    u,v,h=oval(a,1.176,17.52)
    link('amber' if j%3 else 'white',(u,v,h),oval(a+.07,1.176,17.52),.14)

# Perimeter curtain walls at street level and blue station signage.
box('tinted',-112,64.72,0,5.78,16.03,37.26)
box('curtain',-122,62.83,0,4,23.46,36.41)
box('stone',-140,61,0,40,16.1,5.56)
for u in (-52,-65,-15):
    box('tinted',u,61.86,.04,10.92,7.75,6.36)
    box('glass',u,66.08,7.15,8.41,.47,4.62)
    for j in range(6):
        box('steel',u+1.76*(j-2.5),65.76,.05,.16,.21,6.36)
    box('white',u,66,6.31,9.39,.74,.13)
    box('lit',u,66.15,5.2,8.39,.42,.14)
for u in [-89,-78,-67,-56,-15,-4,7,18,29,40]:
    box('steel',u,83.8,.12,.22,.22,6.4)
    box('dark',u,84.42,6.51,.49,1.56,.25)
    box('lit',u,84.6,6.44,.29,1,.11)
for i in range(8):
    box('trim',-36+(i-3.5)*2,78.32,11.24,.86,.24,.34)
    box('lit',-36+(i-3.5)*2,78.32,11.21,.65,.28,.12)
for j in range(9):
    box('trim',-36+j*3.4-13.6,71.88,11.15,.23,13.54,.2)
for i in range(6):
    box('steel',-36,66.81+i*2,11.06,33,.22,.22)
for i in range(15):
    box('sky' if i%2 else 'amber',-44.37+i*1.18,69.07,14.79,1.02,.08,.36+.67*(1+sin(i*2.7)))
for j in range(9):
    if j%4==0:column('white',36.26,85.05+j*3.36,.06,5.89,.37)
    box('white',36.26,85.05+j*3.36,5.9,3.73,3.34,.24)
for u in [34.57,37.95]:
    box('steel',u,98.48,7.1,.17,29.4,.14)
    for j in range(19):
        box('steel',u,84.75+j*1.52,6.05,.094,.115,1.1)
for i in range(29):
    box('stone',21.77+i*.5,85,0,.5,3.48,.2*(i+1))
for v in (83.29,86.71):
    link('trim',(21.77,v,1),(36,v,6.98),.095)
# A narrow curb and pavement keep the mall's ground floor grounded.
box('plaza',-57,78.13,.04,295,12.61,.053)
box('stone',-57,84.44,.02,295,.17,.25)
box('plaza',96,59.5,.03,61,8.91,.07)
box('trim',-143,49.42,36.41,50,5.7,.7)

# Interior wayfinding, recessed ceiling light panels and protective rails
for sign in (-1,1):
    for i in range(7):
        v=31+i*3.85
        box('lit',-36+sign*3.3,v,11.59,1.76,1.12,.074)
        box('steel',-36+sign*8.3,v,6.29,.51,.48,5.31)
    for i in range(5):
        v=-26+10*i
        box('white',-36+sign*22,v,6.32,.78,4.44,.58)
        box('shop',-36+sign*22.33,v,6.87,.15,4.48,.47)
        for q in (-1,1):
            box('ink',-36+sign*22,v+q*2.04,6.34,.86,.16,.66)
    u=-36+sign*11.9
    box('ink',u,-40.96,9.29,5.83,.36,1.05)
    text('KTX' if sign<0 else '기차표',u,-40.65,9.55,.85,'amber')
for i in range(4):
    v=31.6+i*6.43
    box('ink',-36,v,10.12,7.12,.15,1.12)
    text('수원역  ↑   타는 곳',-36,v+.13,10.42,.86,'lit')
    text('나가는 곳   ↑',-36,v-.13,10.42,.86,'lit',pi)
for k in range(23):
    u=-45+k*.82
    box('white',u,55.36,10.16,.054,.26,1.14)
# South bridge landing, west facade and transfer centre pedestrian link.
for i in range(28):
    box('stone',36+i*.5,112.3,0,.5,3.26,5.95-i*.21)
for v in (110.73,113.87):
    link('trim',(36,v,7.04),(49.5,v,1.4),.09)
box('steel',-52,-70,5.48,9,32,.67)
box('tinted',-52,-70,11.2,10,32,.28)
for i in range(8):
    v=-81+i*3.7
    for side in (-1,1):
        box('steel',-52+4.35*side,v,6.13,.23,.23,5.12)
        box('glass',-52+4.35*side,v,6.13,.12,3.62,1.19)
    box('trim',-52,v,11.27,10.2,.12,.32)
box('ink',-53,-56.1,14,26,.31,3.8)
text('수원역    Suwon Station',-53,-56.35,15.1,2.21,'white',pi)

mesh=bpy.data.meshes.new('Suwon Station')
mesh.from_pydata(V,[],F)
for m in materials.values():
    mesh.materials.append(m)
mesh.polygons.foreach_set('material_index',M)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(UV,dtype=np.float32).ravel())
bpy.context.collection.objects.link(bpy.data.objects.new('Suwon Station',mesh))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Station.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/station.glb'),export_image_format='JPEG',export_jpeg_quality=86)
